import { useEffect, useRef, useState } from 'react';
import { AUTHOR_PROFILE } from '../data/portfolio';
import {
  computeBrandFlightTransform,
  formatPreloaderCounter,
  type BrandFlightTransform,
} from '../utils/assetPreloader';

interface PreloaderOverlayProps {
  /** Actual network + image.decode() progress across all categories (0..1) */
  progress: number;
  /** True once all portfolio images, fonts, and ambient palettes are ready */
  isAssetsReady: boolean;
  /** Returns exact viewport rect of TopBar's AxxxKxxxA logo for seamless FLIP flight */
  getTargetLogoRect: () => DOMRect | null;
  /** Fired the instant the wordmark launches upward so the gallery begins revealing */
  onFlightStart: () => void;
  /** Fired when the wordmark lands exactly on TopBar's logo */
  onComplete: () => void;
}

type OverlayStage = 'filling' | 'poised' | 'flying';

const MIN_FILL_DURATION_MS = 1150;
const POISE_HOLD_MS = 180;
const FLIGHT_DURATION_MS = 860;

export function PreloaderOverlay({
  progress,
  isAssetsReady,
  getTargetLogoRect,
  onFlightStart,
  onComplete,
}: PreloaderOverlayProps) {
  const [visualProgress, setVisualProgress] = useState<number>(0);
  const [stage, setStage] = useState<OverlayStage>('filling');
  const [flight, setFlight] = useState<BrandFlightTransform>({
    dx: 0,
    dy: 0,
    scale: 1,
  });

  const wordmarkRef = useRef<HTMLDivElement>(null);
  const targetProgressRef = useRef<number>(progress);
  const assetsReadyRef = useRef<boolean>(isAssetsReady);
  const visualProgressRef = useRef<number>(0);
  const mountedAtRef = useRef<number>(performance.now());
  const stageRef = useRef<OverlayStage>('filling');

  const onFlightStartRef = useRef(onFlightStart);
  const onCompleteRef = useRef(onComplete);
  onFlightStartRef.current = onFlightStart;
  onCompleteRef.current = onComplete;

  targetProgressRef.current = progress;
  assetsReadyRef.current = isAssetsReady;

  // Smoothly interpolates visual fill (0 -> 1) with an unhurried editorial minimum beat
  useEffect(() => {
    let rafId = 0;
    let poiseTimer: number | null = null;
    let flightTimer: number | null = null;
    let cancelled = false;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const minDuration = prefersReducedMotion ? 260 : MIN_FILL_DURATION_MS;
    const poiseDuration = prefersReducedMotion ? 60 : POISE_HOLD_MS;
    const flightDuration = prefersReducedMotion ? 280 : FLIGHT_DURATION_MS;

    const launchFlight = () => {
      if (cancelled || stageRef.current === 'flying') return;
      stageRef.current = 'flying';

      const startRect = wordmarkRef.current?.getBoundingClientRect();
      const endRect = getTargetLogoRect();

      if (startRect && endRect) {
        setFlight(computeBrandFlightTransform(startRect, endRect));
      }

      setStage('flying');
      onFlightStartRef.current();

      flightTimer = window.setTimeout(() => {
        if (!cancelled) {
          onCompleteRef.current();
        }
      }, flightDuration + 30);
    };

    const tick = (now: number) => {
      if (cancelled || stageRef.current !== 'filling') return;

      const elapsed = now - mountedAtRef.current;
      const timeCap = Math.min(1, elapsed / minDuration);
      // Real asset progress gently paced by minimum poetic sweep so ink flows fluidly
      const effectiveTarget = Math.min(targetProgressRef.current, timeCap);

      const current = visualProgressRef.current;
      const next =
        effectiveTarget >= 0.999 && assetsReadyRef.current && timeCap >= 1
          ? 1
          : current + (effectiveTarget - current) * 0.14;

      const clampedNext = Math.min(1, Math.max(current, next));
      visualProgressRef.current = clampedNext;
      setVisualProgress(clampedNext);

      if (clampedNext >= 0.996 && assetsReadyRef.current && timeCap >= 1) {
        visualProgressRef.current = 1;
        setVisualProgress(1);
        stageRef.current = 'poised';
        setStage('poised');

        poiseTimer = window.setTimeout(launchFlight, poiseDuration);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (poiseTimer !== null) window.clearTimeout(poiseTimer);
      if (flightTimer !== null) window.clearTimeout(flightTimer);
    };
  }, [getTargetLogoRect]);

  const isFlying = stage === 'flying';
  const counterLabel = formatPreloaderCounter(visualProgress);
  const clipRightPct = ((1 - visualProgress) * 100).toFixed(2);

  return (
    <div
      data-testid="preloader-overlay"
      data-stage={stage}
      data-progress={counterLabel}
      role="status"
      aria-live="polite"
      aria-label={`Loading portfolio ${counterLabel} percent`}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      {/* Archival ivory curtain that softly dissolves as the signature rises to the header */}
      <div
        aria-hidden="true"
        className="paper-grain absolute inset-0 bg-[#F7F4EF] transition-opacity duration-[720ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          opacity: isFlying ? 0 : 1,
          transitionDelay: isFlying ? '120ms' : '0ms',
        }}
      />

      {/* Centered signature + miniature counter */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Hero AxxxKxxxA wordmark that fills left-to-right then flies seamlessly into TopBar */}
        <div
          ref={wordmarkRef}
          data-testid="preloader-logo"
          className="relative w-[220px] will-change-transform sm:w-[288px] lg:w-[336px]"
          style={{
            transformOrigin: 'center center',
            transform: isFlying
              ? `translate3d(${flight.dx}px, ${flight.dy}px, 0) scale(${flight.scale})`
              : 'translate3d(0px, 0px, 0) scale(1)',
            transition: isFlying
              ? `transform ${FLIGHT_DURATION_MS}ms cubic-bezier(0.76, 0, 0.24, 1)`
              : 'none',
          }}
        >
          {/* Aspect-ratio lock matching TopBar's exact 2400x935 PNG frame */}
          <img
            src={AUTHOR_PROFILE.logoSrc}
            alt=""
            width={2400}
            height={935}
            draggable={false}
            className="pointer-events-none block h-auto w-full opacity-0 select-none"
          />

          {/* Faint dusty-rose calligraphy silhouette (under-layer) */}
          <span
            aria-hidden="true"
            className="preloader-logo-mask absolute inset-0 block h-full w-full bg-[#CE9D8C] transition-opacity duration-300"
            style={{ opacity: isFlying ? 0 : 0.17 }}
          />

          {/* Left-to-right filling dusty-rose ink layer */}
          <span
            aria-hidden="true"
            data-testid="preloader-logo-fill"
            className="preloader-logo-mask absolute inset-0 block h-full w-full"
            style={{
              backgroundImage:
                'linear-gradient(112deg, #c18a79 0%, #ce9d8c 45%, #d9ac9c 100%)',
              clipPath: `inset(0 ${clipRightPct}% 0 0)`,
              WebkitClipPath: `inset(0 ${clipRightPct}% 0 0)`,
            }}
          />
        </div>

        {/* Miniature archival counter matching INFO / PROJECTS micro-typography */}
        <span
          data-testid="preloader-counter"
          className="mt-2 text-[9.5px] font-medium uppercase tracking-[0.24em] text-[#8A7F78] tabular-nums transition-[opacity,transform] duration-[300ms] ease-out sm:mt-2.5 sm:text-[10px]"
          style={{
            opacity: isFlying ? 0 : 0.88,
            transform: isFlying ? 'translate3d(0, 6px, 0)' : 'translate3d(0, 0, 0)',
          }}
        >
          {counterLabel}
        </span>
      </div>
    </div>
  );
}
