/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { requireClayEffect, type ClayEffect } from '@config/clients/travel-experience/effects';
import {
  reduceTravelScreen,
  type TravelScreen,
} from '@config/clients/travel-experience/travelFlow';
import { getCopy } from '@config';
import type { CameraRotationDeg } from '@/core/media/cameraRotation';
import { parseUserMediaError } from '@/shared/lib/camera';
import type { CreateStreamRequest } from '@/services/vidu/protocol';
import { imageSrcToDataUrl } from '@/services/vidu/image';
import { destroyEngine, joinEditingRoom, startLocalPreview, type RtcHandle } from '@/services/vidu/rtc';
import { createBrowserSession, openControl, type LiveControl } from '@/services/vidu/session';
import type AliRtcEngine from 'aliyun-rtc-sdk';

export type BrickStatus = 'idle' | 'connecting' | 'live' | 'switching' | 'error';

const REMOTE_WATCHDOG_MS = 90_000;

export interface BrickVideoRefs {
  local: RefObject<HTMLVideoElement | null>;
  remote: RefObject<HTMLVideoElement | null>;
}

function friendlyLiveError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('falta la clave')) {
    return 'Falta configurar el servicio en vivo en el servidor.';
  }
  if (lower.includes('demasiadas sesiones') || lower.includes('429')) {
    return 'Hay demasiadas sesiones en curso. Espera un momento y pulsa Reintentar.';
  }
  if (lower.includes('submit is illegal') || lower.includes('auditsubmitillegal')) {
    return 'La revisión de contenido rechazó este vestuario. Prueba otro look.';
  }
  return message;
}

async function lookEdit(effect: ClayEffect): Promise<CreateStreamRequest> {
  if (!effect.garmentImagePath) {
    throw new Error('Este vestuario no tiene placa de referencia');
  }
  return {
    prompt: effect.prompt,
    images: [await imageSrcToDataUrl(effect.garmentImagePath)],
    enhance: false,
    resolution: '1080p',
  };
}

export function useBrickSession(videos: BrickVideoRefs) {
  const copy = getCopy().brickStudio;
  const [screen, setScreen] = useState<TravelScreen>({ name: 'landing' });
  const [status, setStatus] = useState<BrickStatus>('idle');
  const [liveReady, setLiveReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOpeningCamera, setIsOpeningCamera] = useState(false);

  const screenRef = useRef(screen);
  const runRef = useRef(0);
  const watchdogRef = useRef<number | null>(null);
  const errorRef = useRef<string | null>(null);
  const openingRef = useRef(false);
  const pendingLookRef = useRef<{ effect: ClayEffect; destinationId: string } | null>(null);
  const engineRef = useRef<AliRtcEngine | null>(null);
  const rtcRef = useRef<RtcHandle | null>(null);
  const controlRef = useRef<LiveControl | null>(null);
  const videosRef = useRef(videos);
  videosRef.current = videos;

  const setTravelScreen = useCallback((next: TravelScreen) => {
    screenRef.current = next;
    setScreen(next);
  }, []);

  const reportError = useCallback((message: string) => {
    const next = friendlyLiveError(message);
    errorRef.current = next;
    setError(next);
    setStatus('error');
  }, []);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current != null) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const leaveRoom = useCallback(async () => {
    const control = controlRef.current;
    const rtc = rtcRef.current;
    controlRef.current = null;
    rtcRef.current = null;
    try {
      await control?.hangup();
    } catch {
      // Hangup must not block kiosk recovery.
    }
    try {
      await rtc?.leave();
    } catch {
      // Leave must not block kiosk recovery.
    }
  }, []);

  const hangupLive = useCallback(async () => {
    const engine = engineRef.current;
    engineRef.current = null;
    await leaveRoom();
    try {
      await destroyEngine(engine);
    } catch {
      // Destroy must not block kiosk recovery.
    }
  }, [leaveRoom]);

  const stopLive = useCallback(() => {
    runRef.current += 1;
    openingRef.current = false;
    pendingLookRef.current = null;
    clearWatchdog();
    void hangupLive();
    setLiveReady(false);
    errorRef.current = null;
    setError(null);
    setStatus('idle');
    setIsOpeningCamera(false);
  }, [clearWatchdog, hangupLive]);

  const returnToCountries = useCallback(() => {
    stopLive();
    setTravelScreen(reduceTravelScreen(screenRef.current, { type: 'back-to-countries' }));
  }, [setTravelScreen, stopLive]);

  const returnToLanding = useCallback(() => {
    stopLive();
    setTravelScreen(reduceTravelScreen(screenRef.current, { type: 'back-to-landing' }));
  }, [setTravelScreen, stopLive]);

  const openCountryHome = useCallback(() => {
    setTravelScreen(reduceTravelScreen(screenRef.current, { type: 'begin' }));
  }, [setTravelScreen]);

  const chooseDestination = useCallback((destinationId: string) => {
    errorRef.current = null;
    setError(null);
    setTravelScreen(reduceTravelScreen(screenRef.current, { type: 'choose-country', destinationId }));
  }, [setTravelScreen]);

  useEffect(() => {
    return () => {
      runRef.current += 1;
      clearWatchdog();
      void hangupLive();
    };
  }, [clearWatchdog, hangupLive]);

  const startLook = useCallback(async (
    effect: ClayEffect,
    _cameraRotationDeg: CameraRotationDeg,
    destinationId: string,
  ) => {
    if (openingRef.current) return;
    const local = videosRef.current.local.current;
    const remote = videosRef.current.remote.current;
    if (!local || !remote) return;

    const run = ++runRef.current;
    openingRef.current = true;
    pendingLookRef.current = { effect, destinationId };
    errorRef.current = null;
    setError(null);
    setLiveReady(false);
    setStatus('connecting');
    setIsOpeningCamera(false);
    setTravelScreen({ name: 'live', destinationId, effectId: effect.id });
    await leaveRoom();

    const failBeforeLive = (message: string) => {
      if (run !== runRef.current) return;
      openingRef.current = false;
      pendingLookRef.current = null;
      setIsOpeningCamera(false);
      reportError(message);
      setTravelScreen({ name: 'live', destinationId, effectId: effect.id });
    };

    try {
      clearWatchdog();
      watchdogRef.current = window.setTimeout(() => {
        if (run !== runRef.current || errorRef.current) return;
        reportError(copy?.sessionError ?? 'No pudimos abrir el efecto en vivo.');
      }, REMOTE_WATCHDOG_MS);

      const liveEdit = await lookEdit(effect);
      if (run !== runRef.current) return;

      const engine = await startLocalPreview(local);
      if (run !== runRef.current) return;
      engineRef.current = engine;

      const session = await createBrowserSession(liveEdit);
      if (run !== runRef.current) return;

      const control = await openControl(session, (reason) => {
        if (run !== runRef.current) return;
        reportError(reason);
        void rtcRef.current?.leave();
        rtcRef.current = null;
        controlRef.current = null;
      });
      if (run !== runRef.current) {
        await control.hangup();
        return;
      }
      controlRef.current = control;

      const rtc = await joinEditingRoom(
        engine,
        session,
        remote,
        () => {
          if (run !== runRef.current) return;
          clearWatchdog();
          errorRef.current = null;
          setLiveReady(true);
          setError(null);
          setStatus('live');
        },
        () => {
          if (run !== runRef.current) return;
          reportError('La sala RTC se cerró');
          void control.hangup();
          controlRef.current = null;
          rtcRef.current = null;
        },
      );
      if (run !== runRef.current) {
        await rtc.leave();
        await control.hangup();
        return;
      }
      rtcRef.current = rtc;
      openingRef.current = false;
      pendingLookRef.current = null;
    } catch (err) {
      if (run !== runRef.current) return;
      clearWatchdog();
      const parsed = parseUserMediaError(err);
      const message =
        err instanceof Error
          ? friendlyLiveError(err.message)
          : parsed.message || copy?.sessionError;
      failBeforeLive(message || 'No pudimos abrir el efecto en vivo.');
      await hangupLive();
    }
  }, [clearWatchdog, copy?.sessionError, hangupLive, leaveRoom, reportError, setTravelScreen]);

  const chooseLook = useCallback((effectId: string, cameraRotationDeg: CameraRotationDeg) => {
    const next = reduceTravelScreen(screenRef.current, { type: 'choose-look', effectId });
    if (next.name !== 'live') return;
    const effect = requireClayEffect(next.effectId);
    void startLook(effect, cameraRotationDeg, next.destinationId);
  }, [startLook]);

  const retry = useCallback((cameraRotationDeg: CameraRotationDeg) => {
    const current = screenRef.current;
    if (current.name !== 'live') return;
    openingRef.current = false;
    const effect = requireClayEffect(current.effectId);
    void startLook(effect, cameraRotationDeg, current.destinationId);
  }, [startLook]);

  const reorient = useCallback((cameraRotationDeg: CameraRotationDeg) => {
    const current = screenRef.current;
    if (current.name === 'live') {
      openingRef.current = false;
      const effect = requireClayEffect(current.effectId);
      void startLook(effect, cameraRotationDeg, current.destinationId);
      return;
    }
    if (openingRef.current && pendingLookRef.current) {
      const pending = pendingLookRef.current;
      openingRef.current = false;
      void startLook(pending.effect, cameraRotationDeg, pending.destinationId);
    }
  }, [startLook]);

  const switchLook = useCallback(async (effectId: string) => {
    const current = screenRef.current;
    if (current.name !== 'live' || current.effectId === effectId) return;
    const run = runRef.current;
    const effect = requireClayEffect(effectId);
    const control = controlRef.current;
    if (!control) {
      reportError('No pudimos cambiar el vestuario en vivo.');
      return;
    }
    errorRef.current = null;
    setError(null);
    setStatus('switching');
    setTravelScreen({
      name: 'live',
      destinationId: current.destinationId,
      effectId: effect.id,
    });
    try {
      await control.update(await lookEdit(effect));
      if (run !== runRef.current) return;
      setStatus('live');
    } catch (err) {
      if (run !== runRef.current) return;
      const message = err instanceof Error ? err.message : copy?.sessionError;
      reportError(message || 'No pudimos cambiar el vestuario en vivo.');
    }
  }, [copy?.sessionError, reportError, setTravelScreen]);

  return {
    screen,
    status,
    liveReady,
    error,
    isOpeningCamera,
    openCountryHome,
    chooseDestination,
    chooseLook,
    switchLook,
    returnToCountries,
    returnToLanding,
    retry,
    reorient,
  };
}
