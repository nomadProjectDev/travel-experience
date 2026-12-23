import AliRtcEngine, {
  AliRtcLogLevel,
  AliRtcSdkChannelProfile,
  AliRtcVideoTrack,
} from 'aliyun-rtc-sdk';
import type { ViduBrowserSession } from './protocol';

const CAMERA_TRACK = AliRtcVideoTrack.AliRtcVideoTrackCamera;

export interface RtcHandle {
  leave: () => Promise<void>;
}

let engineChain = Promise.resolve();
let activeEngine: AliRtcEngine | null = null;

function enqueue<T>(run: () => Promise<T>): Promise<T> {
  const next = engineChain.then(run, run);
  engineChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function cleanup(run: () => Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      run(),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, 4000);
      }),
    ]);
  } catch {
    // Already closed or only partially initialized.
  } finally {
    clearTimeout(timer);
  }
}

async function waitForPreview(engine: AliRtcEngine, local: HTMLVideoElement) {
  const started = Date.now();
  while (Date.now() - started < 8000) {
    if (engine.isCameraOn() && local.videoWidth > 0) return;
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
  }
  throw new Error('No se pudo abrir la cámara');
}

export async function startLocalPreview(local: HTMLVideoElement): Promise<AliRtcEngine> {
  return enqueue(async () => {
    AliRtcEngine.setLogLevel(AliRtcLogLevel.NONE);
    if (activeEngine?.isCameraOn()) {
      await activeEngine.setLocalViewConfig(local, CAMERA_TRACK);
      local.muted = true;
      local.playsInline = true;
      await waitForPreview(activeEngine, local);
      return activeEngine;
    }
    const support = await AliRtcEngine.isSupported();
    if (!support.support) {
      throw new Error('Este navegador no soporta WebRTC');
    }
    const engine = AliRtcEngine.getInstance();
    activeEngine = engine;
    engine.setChannelProfile(AliRtcSdkChannelProfile.AliRtcSdkCommunication);
    await engine.publishLocalAudioStream(false);
    await engine.setLocalViewConfig(local, CAMERA_TRACK);
    await engine.startPreview();
    local.muted = true;
    local.playsInline = true;
    await waitForPreview(engine, local);
    return engine;
  });
}

export async function joinEditingRoom(
  engine: AliRtcEngine,
  session: ViduBrowserSession,
  remote: HTMLVideoElement,
  onRemoteReady: () => void,
  onEnded: () => void,
): Promise<RtcHandle> {
  let left = false;

  const leave = async () => {
    if (left) return;
    left = true;
    engine.removeAllListeners();
    await engine.setLocalViewConfig(null, CAMERA_TRACK);
    engine.setRemoteViewConfig(null, session.renderUid, CAMERA_TRACK);
    remote.srcObject = null;
    await cleanup(() => engine.leaveChannel());
  };

  engine.on('bye', () => {
    onEnded();
  });
  engine.on('remoteUserOffLineNotify', (userId) => {
    if (userId === session.renderUid) onEnded();
  });
  engine.on('videoSubscribeStateChanged', (userId, _oldState, newState) => {
    if (userId !== session.renderUid) return;
    if (newState === 3) {
      engine.setRemoteViewConfig(remote, session.renderUid, CAMERA_TRACK);
      remote.muted = true;
      remote.playsInline = true;
      onRemoteReady();
      return;
    }
    if (newState === 1) {
      engine.setRemoteViewConfig(null, session.renderUid, CAMERA_TRACK);
    }
  });

  await engine.joinChannel(session.rtc.token, session.rtc.userId);
  await engine.publishLocalVideoStream(true);
  await engine.publishLocalAudioStream(false);

  return { leave };
}

export async function destroyEngine(engine: AliRtcEngine | null) {
  return enqueue(async () => {
    if (!engine || engine !== activeEngine) return;
    engine.removeAllListeners();
    await cleanup(() => engine.stopPreview());
    await cleanup(() => engine.leaveChannel());
    await cleanup(() => engine.destroy());
    activeEngine = null;
  });
}
