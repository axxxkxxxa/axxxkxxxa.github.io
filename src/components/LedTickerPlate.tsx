import { useEffect, useMemo, useRef } from 'react';
import {
  buildLedMessageColumns,
  LED_MATRIX_GLYPH_ROWS,
  wrapLedColumnIndex,
} from '../utils/ledMatrix';

interface LedTickerPlateProps {
  message: string;
  ariaLabel: string;
  stepMs?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Warm Paper Flush (Variant A) — Compact stepped-pixel LED dot-matrix signage plate.
 * Physical LED dots remain stationary on a fixed grid while text advances strictly
 * 1 column per tick with a brief phosphor afterglow, using pre-rendered offscreen
 * canvases so runtime cost stays negligible on both desktop and mobile Safari.
 */
const WARM_PAPER_THEME = {
  unlit: 'rgba(43, 37, 34, 0.072)',
  litCore: '#df4d42',
  litInner: '#ff9b90',
  glowRgb: '223, 77, 66',
  glowAlpha: 0.42,
  trailAlpha: 0.28,
} as const;

export function LedTickerPlate({
  message,
  ariaLabel,
  stepMs = 72,
  className = '',
  style,
}: LedTickerPlateProps) {
  const housingRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const messageCols = useMemo(() => buildLedMessageColumns(message), [message]);

  useEffect(() => {
    const housing = housingRef.current;
    const canvas = canvasRef.current;
    if (!housing || !canvas || messageCols.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalCols = messageCols.length;
    const bgCache = document.createElement('canvas');
    const litSprite = document.createElement('canvas');

    let width = 0;
    let height = 0;
    let dpr = 1;
    let pitch = 2.4;
    let colsVisible = 0;
    let startX = 0;
    let startY = 0;
    let spriteHalf = 0;

    let currentOffset = 0;
    let lastStepTime = performance.now();
    let lastDrawnKey = '';
    let rafId: number | null = null;

    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;

    const buildCaches = () => {
      const totalRows = 11; // 2 top + 7 active glyph rows + 2 bottom
      const padY = 3;
      pitch = (height - padY * 2) / totalRows;
      const radius = Math.max(0.88, pitch * 0.35);
      colsVisible = Math.ceil(width / pitch) + 1;
      startX = (width - (colsVisible - 1) * pitch) / 2;
      startY = padY + pitch * 0.5;

      // 1. Pre-render stationary unlit dot matrix background
      bgCache.width = Math.max(1, Math.round(width * dpr));
      bgCache.height = Math.max(1, Math.round(height * dpr));
      const bgCtx = bgCache.getContext('2d');
      if (bgCtx) {
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bgCtx.clearRect(0, 0, width, height);
        bgCtx.fillStyle = WARM_PAPER_THEME.unlit;
        bgCtx.beginPath();
        for (let r = 0; r < totalRows; r++) {
          const cy = startY + r * pitch;
          for (let c = 0; c < colsVisible; c++) {
            const cx = startX + c * pitch;
            bgCtx.moveTo(cx + radius, cy);
            bgCtx.arc(cx, cy, radius, 0, Math.PI * 2);
          }
        }
        bgCtx.fill();
      }

      // 2. Pre-render single glowing coral-red LED diode sprite
      const haloRadius = radius * 3.1;
      spriteHalf = Math.ceil(haloRadius + 1);
      const spriteSize = spriteHalf * 2;
      litSprite.width = Math.max(1, Math.round(spriteSize * dpr));
      litSprite.height = Math.max(1, Math.round(spriteSize * dpr));
      const sCtx = litSprite.getContext('2d');
      if (sCtx) {
        sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sCtx.clearRect(0, 0, spriteSize, spriteSize);

        const grad = sCtx.createRadialGradient(
          spriteHalf,
          spriteHalf,
          radius * 0.4,
          spriteHalf,
          spriteHalf,
          haloRadius
        );
        grad.addColorStop(
          0,
          `rgba(${WARM_PAPER_THEME.glowRgb}, ${WARM_PAPER_THEME.glowAlpha})`
        );
        grad.addColorStop(
          0.55,
          `rgba(${WARM_PAPER_THEME.glowRgb}, ${WARM_PAPER_THEME.glowAlpha * 0.34})`
        );
        grad.addColorStop(1, `rgba(${WARM_PAPER_THEME.glowRgb}, 0)`);
        sCtx.fillStyle = grad;
        sCtx.beginPath();
        sCtx.arc(spriteHalf, spriteHalf, haloRadius, 0, Math.PI * 2);
        sCtx.fill();

        sCtx.fillStyle = WARM_PAPER_THEME.litCore;
        sCtx.beginPath();
        sCtx.arc(spriteHalf, spriteHalf, radius * 1.06, 0, Math.PI * 2);
        sCtx.fill();

        sCtx.fillStyle = WARM_PAPER_THEME.litInner;
        sCtx.globalAlpha = 0.62;
        sCtx.beginPath();
        sCtx.arc(spriteHalf, spriteHalf, radius * 0.46, 0, Math.PI * 2);
        sCtx.fill();
      }
    };

    const drawFrame = (offsetCol: number, showTrail: boolean) => {
      if (width <= 0 || height <= 0) return;
      const spriteSize = spriteHalf * 2;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(bgCache, 0, 0, width, height);

      if (showTrail) {
        ctx.save();
        ctx.globalAlpha = WARM_PAPER_THEME.trailAlpha;
        const prevOffset = wrapLedColumnIndex(offsetCol - 1, totalCols);
        for (let c = 0; c < colsVisible; c++) {
          const currCol = messageCols[wrapLedColumnIndex(c + offsetCol, totalCols)];
          const prevCol = messageCols[wrapLedColumnIndex(c + prevOffset, totalCols)];
          const cx = startX + c * pitch;
          for (let gr = 0; gr < LED_MATRIX_GLYPH_ROWS; gr++) {
            if (prevCol[gr] === 1 && currCol[gr] === 0) {
              const cy = startY + (gr + 2) * pitch;
              ctx.drawImage(
                litSprite,
                cx - spriteHalf,
                cy - spriteHalf,
                spriteSize,
                spriteSize
              );
            }
          }
        }
        ctx.restore();
      }

      for (let c = 0; c < colsVisible; c++) {
        const colData = messageCols[wrapLedColumnIndex(c + offsetCol, totalCols)];
        const cx = startX + c * pitch;
        for (let gr = 0; gr < LED_MATRIX_GLYPH_ROWS; gr++) {
          if (colData[gr] === 1) {
            const cy = startY + (gr + 2) * pitch;
            ctx.drawImage(
              litSprite,
              cx - spriteHalf,
              cy - spriteHalf,
              spriteSize,
              spriteSize
            );
          }
        }
      }
    };

    const resize = () => {
      const rect = housing.getBoundingClientRect();
      const nextW = Math.max(120, Math.round(rect.width));
      const nextH = Math.max(24, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      if (nextW === width && nextH === height && nextDpr === dpr) return;
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      buildCaches();
      lastDrawnKey = '';
      drawFrame(currentOffset, false);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (document.hidden || prefersReducedMotion) return;

      const elapsed = now - lastStepTime;
      if (elapsed >= stepMs) {
        const steps = Math.max(1, Math.floor(elapsed / stepMs));
        currentOffset = wrapLedColumnIndex(currentOffset + steps, totalCols);
        lastStepTime = now - (elapsed % stepMs);
      }

      const showTrail = now - lastStepTime < stepMs * 0.42;
      const drawKey = `${currentOffset}:${showTrail ? 1 : 0}`;
      if (drawKey !== lastDrawnKey) {
        lastDrawnKey = drawKey;
        drawFrame(currentOffset, showTrail);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      stopLoop();
      if (prefersReducedMotion || document.hidden) {
        drawFrame(currentOffset, false);
        return;
      }
      lastStepTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const onMotionPrefChange = (event: MediaQueryListEvent) => {
      prefersReducedMotion = event.matches;
      startLoop();
    };

    resize();
    startLoop();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(housing);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery?.addEventListener?.('change', onMotionPrefChange);

    return () => {
      stopLoop();
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery?.removeEventListener?.('change', onMotionPrefChange);
    };
  }, [messageCols, stepMs]);

  return (
    <div
      ref={housingRef}
      role="note"
      aria-label={ariaLabel}
      data-testid="info-led-ticker"
      className={`led-ticker-housing ${className}`}
      style={style}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-full w-full"
      />
      <span className="sr-only">{ariaLabel}</span>
    </div>
  );
}
