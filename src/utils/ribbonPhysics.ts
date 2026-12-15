export interface RibbonCardDimensions {
  width: number;
  height: number;
}

export interface CoverFrameDimensions {
  width: number;
  height: number;
  isMobileLayout: boolean;
}

export function clampValue(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes the cover triptych rectangle size so it matches the exact restrained
 * visual footprint of a single framed 3:2 full-frame photograph on EVERY device:
 * - Desktop: 3:2 horizontal rectangle capped cleanly inside the gallery stage
 * - Mobile:  scaled-down 3:2 horizontal rectangle (never stacked vertically)
 */
export function computeCoverFrameSize(
  viewportWidth: number,
  viewportHeight: number
): CoverFrameDimensions {
  const safeW = Math.max(240, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const isMobileLayout = safeW < 768;

  if (isMobileLayout) {
    // Full-bleed museum margins on phones while staying strictly 3:2 horizontal
    const maxW = Math.min(safeW - 28, 640);
    const maxH = clampValue(safeH * 0.46, 170, 340);
    let width = maxW;
    let height = width / 1.5;
    if (height > maxH) {
      height = maxH;
      width = height * 1.5;
    }
    return {
      width: Math.round(width),
      height: Math.round(height),
      isMobileLayout: true,
    };
  }

  // Desktop / tablet: 3:2 full-frame rectangle matching single-photo stage height (~56dvh, max 520px)
  const maxW = Math.min(safeW - 112, 820);
  const maxH = clampValue(safeH * 0.56, 280, 520);
  let height = maxH;
  let width = height * 1.5;
  if (width > maxW) {
    width = maxW;
    height = width / 1.5;
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
    isMobileLayout: false,
  };
}

/**
 * Computes a single photograph's exact display size inside the free-flow horizontal ribbon,
 * preserving natural aspect ratios while matching the restrained single-photo gallery scale.
 */
export function computeRibbonCardSize(
  aspectRatio: number,
  viewportWidth: number,
  viewportHeight: number,
  stageHeight: number
): RibbonCardDimensions {
  const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0.2 ? aspectRatio : 1;
  const safeW = Math.max(240, viewportWidth);
  const safeStageH = Math.max(220, stageHeight || viewportHeight * 0.54);
  const isMobile = safeW < 768;

  const targetHeight = clampValue(
    safeStageH * (isMobile ? 0.92 : 0.94),
    220,
    isMobile ? 430 : 520
  );
  const maxWidth = safeW * (isMobile ? 0.8 : 0.62);

  let width = targetHeight * safeAspect;
  let height = targetHeight;

  if (width > maxWidth) {
    width = maxWidth;
    height = width / safeAspect;
  }

  return {
    width: Math.max(120, Math.round(width)),
    height: Math.max(120, Math.round(height)),
  };
}

/**
 * Advances damped exponential ribbon motion by one frame and reports whether it settled.
 */
export function stepRibbonMotion(
  currentX: number,
  targetX: number,
  damping: number = 0.095,
  epsilon: number = 0.08
): { nextX: number; settled: boolean } {
  const diff = targetX - currentX;
  if (Math.abs(diff) <= epsilon) {
    return { nextX: targetX, settled: true };
  }
  return {
    nextX: currentX + diff * damping,
    settled: false,
  };
}

/**
 * Converts a horizontal drag release velocity (px/ms) into a bounded inertia throw distance.
 */
export function computeThrowDistance(
  velocityPxPerMs: number,
  multiplier: number = 270,
  maxThrowPx: number = 880
): number {
  if (!Number.isFinite(velocityPxPerMs)) return 0;
  return clampValue(velocityPxPerMs * multiplier, -maxThrowPx, maxThrowPx);
}

/**
 * Returns the index of the card whose center is closest to the viewport center.
 */
export function findClosestCardIndex(
  cardCenters: readonly number[],
  viewportCenterX: number
): number {
  if (cardCenters.length === 0) return 0;
  let closestIdx = 0;
  let bestDist = Infinity;

  for (let i = 0; i < cardCenters.length; i++) {
    const dist = Math.abs(cardCenters[i] - viewportCenterX);
    if (dist < bestDist) {
      bestDist = dist;
      closestIdx = i;
    }
  }
  return closestIdx;
}

/**
 * Computes subtle GPU-only internal image counter-parallax inside each ribbon frame.
 */
export function computeParallaxShiftPx(
  cardCenterX: number,
  viewportCenterX: number,
  viewportWidth: number,
  maxShiftPx: number = 22
): number {
  const safeW = Math.max(1, viewportWidth);
  const normalized = clampValue((cardCenterX - viewportCenterX) / safeW, -1.15, 1.15);
  return Number((normalized * -maxShiftPx).toFixed(2));
}

export const FILM_COUNTER_DIGIT_HEIGHT_PX = 22;

/**
 * Computes the exact continuous floating-point frame index (0.0 .. N-1) for the
 * current horizontal ribbon scroll position so the analog film counter glides
 * in real-time lockstep with trackpad, wheel, and touch motion.
 */
export function computeContinuousFramePosition(
  cardCenters: readonly number[],
  viewportCenterX: number
): number {
  if (cardCenters.length <= 1) return 0;
  if (viewportCenterX <= cardCenters[0]) return 0;
  const lastIndex = cardCenters.length - 1;
  if (viewportCenterX >= cardCenters[lastIndex]) return lastIndex;

  for (let i = 0; i < lastIndex; i++) {
    const start = cardCenters[i];
    const end = cardCenters[i + 1];
    if (viewportCenterX >= start && viewportCenterX <= end) {
      const span = Math.max(1, end - start);
      return i + (viewportCenterX - start) / span;
    }
  }
  return 0;
}

/**
 * Maps a continuous 0-based frame position onto vertical translateY offsets (px)
 * for two independent analog film-counter digit reels (tens & units).
 * Units glide 1:1 continuously forward; tens stay steady and engage smoothly
 * like a Geneva-drive gear across every 09 <-> 10, 19 <-> 20 transition.
 */
export function computeFilmCounterWheelOffsets(
  floatIndex: number,
  digitHeightPx: number = FILM_COUNTER_DIGIT_HEIGHT_PX
): { tensOffsetPx: number; unitsOffsetPx: number } {
  const safeFloat = Number.isFinite(floatIndex) ? Math.max(0, floatIndex) : 0;
  const unitsOffsetPx = Number((-safeFloat * digitHeightPx).toFixed(2));

  const frameFloat = safeFloat + 1;
  const currentTens = Math.floor(frameFloat / 10);
  const mod10 = frameFloat % 10;
  const tensPos = mod10 > 9.15 ? currentTens + (mod10 - 9.15) / 0.85 : currentTens;
  const tensOffsetPx = Number((-tensPos * digitHeightPx).toFixed(2));

  return { tensOffsetPx, unitsOffsetPx };
}
