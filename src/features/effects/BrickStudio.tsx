/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { getCopy, getManifest } from '@config';
import {
  decartRemoteFrameScale,
  isQuarterTurnRotation,
  nextCameraRotationDeg,
  resolveCameraRotationDeg,
  saveCameraRotationDeg,
  type CameraRotationDeg,
} from '@/core/media/cameraRotation';
import { cn } from '@/shared/lib/utils';
import { TechnicianRotationOverlay } from '@/shared/ui/CameraRotationButton';
import { getTravelDestination } from '@config/clients/travel-experience/destinations';
import { requireClayEffect } from '@config/clients/travel-experience/effects';
import { DestinationHome, VariantPicker } from './DestinationFlow';
import { useBrickSession } from './useBrickSession';
import styles from './BrickStudio.module.css';

function BrickStudio() {
  const copy = getCopy();
  const manifest = getManifest();
  const studio = copy.brickStudio;
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const session = useBrickSession({ local: localVideoRef, remote: videoRef });
  const { reorient } = session;
  const [cameraRotationDeg, setCameraRotationDeg] = useState<CameraRotationDeg>(
    resolveCameraRotationDeg,
  );

  const liveScreen = session.screen.name === 'live';
  const showRemote =
    liveScreen &&
    session.liveReady &&
    (session.status === 'live' || session.status === 'switching');
  const showLocal = liveScreen && !showRemote;
  const quarterTurnLive = isQuarterTurnRotation(cameraRotationDeg);

  const rotateCamera = useCallback(
    (explicit?: CameraRotationDeg) => {
      const nextRotation = explicit ?? nextCameraRotationDeg(cameraRotationDeg);
      const saved = saveCameraRotationDeg(nextRotation);
      setCameraRotationDeg(saved);
      if (saved !== cameraRotationDeg) {
        reorient(saved);
      }
    },
    [cameraRotationDeg, reorient],
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !session.liveReady) return;
    void video.play().catch(() => {
      /* autoplay can reject before the element is ready; the next tick retries */
    });
  }, [session.liveReady]);

  if (!studio) {
    throw new Error('This effects client pack requires copy.brickStudio.');
  }

  const landingSrc = manifest.brand.landingSrc;
  const landingArtSrc = manifest.brand.landingArtSrc;
  const landingFiguresSrc = manifest.brand.landingFiguresSrc;
  const landingPlate = manifest.brand.landingPlate === true;
  const plateTitle = copy.landing.plateTitle;
  const layeredPlate =
    landingPlate &&
    Boolean(landingSrc && landingArtSrc && landingFiguresSrc);
  const fullPlate = landingPlate && Boolean(landingSrc) && !layeredPlate;
  const photoBackdrop = Boolean(plateTitle && landingSrc && !layeredPlate && !fullPlate);

  let view: ReactNode;

  if (session.screen.name === 'landing') {
    view = (
      <div
        className={cn(
          styles.landing,
          (layeredPlate || fullPlate) && styles.landingPlate,
          fullPlate && styles.landingFullPlate,
        )}
        style={
          photoBackdrop
            ? ({ '--landing-photo': `url("${landingSrc}")` } as CSSProperties)
            : undefined
        }
      >
        {fullPlate ? (
          <button
            type="button"
            className={styles.landingFullHit}
            onClick={session.openCountryHome}
            aria-label={copy.landing.ctaLabel}
          >
            <img
              className={styles.landingBg}
              src={landingSrc}
              alt={manifest.brand.landingAlt ?? copy.landing.ctaLabel}
              fetchPriority="high"
              decoding="async"
            />
          </button>
        ) : layeredPlate ? (
          <>
            <img
              className={styles.landingBg}
              src={landingSrc}
              alt=""
              aria-hidden
              fetchPriority="high"
              decoding="async"
            />
            <div className={styles.landingRow}>
              <button
                type="button"
                className={styles.landingArtPlate}
                onClick={session.openCountryHome}
                aria-label={copy.landing.ctaLabel}
              >
                <img
                  className={styles.landingArt}
                  src={landingArtSrc}
                  alt=""
                  aria-hidden
                  decoding="async"
                />
              </button>
              <div className={styles.landingFigures}>
                <img
                  src={landingFiguresSrc}
                  alt=""
                  aria-hidden
                  decoding="async"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            {photoBackdrop || !landingSrc ? null : (
              <img
                className={styles.set}
                src={landingSrc}
                alt={
                  manifest.brand.landingAlt ??
                  (landingPlate
                    ? `${manifest.brand.logoAlt}. ${manifest.brand.productName}`
                    : '')
                }
                fetchPriority="high"
                decoding="async"
              />
            )}
            {landingPlate || photoBackdrop ? null : (
              <div className={styles.scrim} aria-hidden />
            )}
            {landingPlate || photoBackdrop ? null : (
              <p className={styles.brandLabel}>{manifest.brand.productName}</p>
            )}
            <div className={styles.landingContent}>
              {landingPlate && !photoBackdrop ? null : (
                <header className={styles.hero}>
                  {photoBackdrop ? (
                    <>
                      <p className={styles.eyebrow}>{copy.landing.plateEyebrow}</p>
                      <h1 className={styles.title}>{plateTitle}</h1>
                      <p className={styles.subtitle}>{copy.landing.plateTagline}</p>
                    </>
                  ) : (
                    <>
                      <p className={styles.eyebrow}>{copy.landing.eyebrow}</p>
                      <h1 className={styles.title}>
                        {copy.landing.titleLine1}
                        <br />
                        <span className={styles.titleAccent}>
                          {copy.landing.titleLine2}
                        </span>
                      </h1>
                      <p className={styles.subtitle}>{copy.landing.subtitle}</p>
                    </>
                  )}
                </header>
              )}
              <div className={styles.plate}>
                <button
                  type="button"
                  className={styles.cta}
                  onClick={session.openCountryHome}
                >
                  {copy.landing.ctaLabel}
                </button>
                <p className={styles.privacy}>{copy.landing.privacyNote}</p>
              </div>
            </div>
          </>
        )}
      </div>
    );
  } else if (session.screen.name === 'countries') {
    view = (
      <DestinationHome
        title={studio.destinationsTitle}
        backLabel={studio.restart}
        onChoose={session.chooseDestination}
        onBack={session.returnToLanding}
      />
    );
  } else if (session.screen.name === 'variant') {
    const destination = getTravelDestination(session.screen.destinationId);
    if (!destination) {
      throw new Error(`Unknown destination "${session.screen.destinationId}"`);
    }
    view = (
      <VariantPicker
        destination={destination}
        brandEyebrow={copy.landing.eyebrow}
        experienceTitleLine1={copy.landing.titleLine1}
        experienceTitleLine2={copy.landing.titleLine2}
        backLabel={studio.variantBackLabel ?? studio.restart}
        busyLabel={copy.landing.ctaBusyLabel}
        error={session.error}
        isOpeningCamera={session.isOpeningCamera}
        onChoose={(effectId) => session.chooseLook(effectId, cameraRotationDeg)}
        onBack={session.returnToCountries}
      />
    );
  } else if (session.screen.name === 'live') {
    const effect = requireClayEffect(session.screen.effectId);
    const statusLabel =
      session.status === 'connecting'
        ? studio.connecting
        : session.status === 'switching'
          ? studio.switching
          : null;
    const changeLabel = studio.changeLook ?? studio.restart;

    view = (
      <>
        <div className={styles.stageChrome}>
          <p className={showRemote ? `${styles.badge} ${styles.lookBadge}` : styles.badge}>
            <span className={styles.badgeDot} aria-hidden />
            {showRemote ? effect.name : studio.connecting}
          </p>
          <button type="button" className={styles.exit} onClick={session.returnToCountries}>
            {changeLabel}
          </button>
        </div>
        {statusLabel && !session.error ? (
          <p className={styles.status} role="status">{statusLabel}</p>
        ) : null}
        {session.error ? (
          <div className={styles.stageError} role="alert">
            <p>{session.error}</p>
            <button type="button" className={styles.cta} onClick={() => session.retry(cameraRotationDeg)}>
              {studio.retry}
            </button>
          </div>
        ) : null}
      </>
    );
  } else {
    const exhaustive: never = session.screen;
    return exhaustive;
  }

  return (
    <div className={styles.viewport}>
      <TechnicianRotationOverlay
        rotationDeg={cameraRotationDeg}
        onRotate={rotateCamera}
      />
      <div className={styles.studio}>
        <section
          className={styles.stage}
          aria-label={liveScreen ? studio.liveBadge : undefined}
        >
          <video
            ref={localVideoRef}
            className={cn(
              styles.localPreview,
              showLocal && styles.localPreviewVisible,
              cameraRotationDeg === 0 && styles.videoMirrored,
            )}
            autoPlay
            muted
            playsInline
          />
          <video
            ref={videoRef}
            className={cn(
              styles.video,
              !showRemote && styles.videoPending,
              cameraRotationDeg === 0 && styles.videoMirrored,
              quarterTurnLive && styles.videoQuarter,
            )}
            style={
              quarterTurnLive
                ? ({
                    ['--remote-frame-scale']: String(decartRemoteFrameScale()),
                  } as CSSProperties)
                : undefined
            }
            autoPlay
            muted
            playsInline
          />
          {liveScreen ? view : <div className={styles.screenOverlay}>{view}</div>}
        </section>
      </div>
    </div>
  );
}

export default BrickStudio;
