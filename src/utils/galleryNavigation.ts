export type GalleryDirection = 1 | -1;

export interface FrameDimensions {
  width: number;
  height: number;
  isHeightLocked: boolean;
}

export interface WheelControllerConfig {
  /** Minimum accumulated delta (px) to trigger one frame step */
  threshold?: number;
  /** Cooldown (ms) matching visual transition settle time */
  cooldownMs?: number;
  /** Idle gap (ms) considered a brand-new gesture */
  gestureGapMs?: number;
  /** Delta spike ratio above trailing inertia required to trigger a new gesture before idle gap */
  reaccelerationRatio?: number;
}

export interface WheelInput {
  deltaX: number;
  deltaY: number;
  deltaMode?: number;
  timestamp: number;
}

export interface SwipeEvaluation {
  direction: GalleryDirection | 0;
  isHorizontalIntent: boolean;
}

/**
 * Circularly advances a gallery index by `delta` within `[0, total - 1]`.
 */
export function wrapIndex(current: number, delta: number, total: number): number {
  if (total <= 0) return 0;
  return ((current + delta) % total + total) % total;
}

/**
 * Formats zero-padded editorial numerals like "01" / "06".
 */
export function formatFrameNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

/**
 * Computes exact rendered frame dimensions inside a strictly fixed-height stage.
 * Whenever the photograph fits within `maxWidth` at `stageHeight`, height stays
 * mathematically identical across vertical and horizontal photographs.
 */
export function computeFrameDimensions(
  stageHeight: number,
  maxWidth: number,
  aspectRatio: number
): FrameDimensions {
  if (stageHeight <= 0 || maxWidth <= 0 || aspectRatio <= 0) {
    return { width: 0, height: 0, isHeightLocked: true };
  }

  const idealWidth = stageHeight * aspectRatio;
  if (idealWidth <= maxWidth) {
    return {
      width: Math.round(idealWidth),
      height: Math.round(stageHeight),
      isHeightLocked: true,
    };
  }

  // On narrow mobile screens where a wide landscape photo exceeds maxWidth,
  // constrain width to maxWidth while outer stage container keeps its strict fixed height.
  return {
    width: Math.round(maxWidth),
    height: Math.round(maxWidth / aspectRatio),
    isHeightLocked: false,
  };
}

/**
 * MacBook trackpad & discrete mouse wheel state machine.
 * Prevents macOS kinetic inertia tails from skipping multiple slides on one flick,
 * while remaining crisp and immediate for intentional consecutive gestures.
 */
export function createTrackpadWheelController(config: WheelControllerConfig = {}) {
  const threshold = config.threshold ?? 44;
  const cooldownMs = config.cooldownMs ?? 520;
  const gestureGapMs = config.gestureGapMs ?? 150;
  const reaccelerationRatio = config.reaccelerationRatio ?? 1.65;

  let accumulated = 0;
  let lastEventTime = -Infinity;
  let lockedUntil = -Infinity;
  let awaitingInertiaEnd = false;
  let trailingAbsDelta = 0;
  let lockedDirection: GalleryDirection = 1;

  function normalizeDelta(input: WheelInput): number {
    // Support both vertical (MacBook default up/down) and horizontal trackpad swipes
    const primary =
      Math.abs(input.deltaY) >= Math.abs(input.deltaX) ? input.deltaY : input.deltaX;
    // deltaMode === 1 means DOM_DELTA_LINE (classic discrete mouse wheel)
    const multiplier = input.deltaMode === 1 ? 32 : input.deltaMode === 2 ? 400 : 1;
    return primary * multiplier;
  }

  return {
    handleWheel(input: WheelInput): GalleryDirection | 0 {
      const delta = normalizeDelta(input);
      if (Math.abs(delta) < 0.5) return 0;

      const { timestamp } = input;
      const gap = timestamp - lastEventTime;
      const absDelta = Math.abs(delta);
      const direction: GalleryDirection = delta > 0 ? 1 : -1;

      // A clear pause between wheel packets means a fresh user gesture started
      if (gap > gestureGapMs) {
        accumulated = 0;
        awaitingInertiaEnd = false;
        trailingAbsDelta = absDelta;
      }

      lastEventTime = timestamp;

      // During transition lock window, absorb inertia and track decaying magnitude
      if (timestamp < lockedUntil) {
        trailingAbsDelta = Math.min(trailingAbsDelta, absDelta);
        return 0;
      }

      // After cooldown, macOS trackpad inertia can still emit gently decaying events.
      // Ignore them unless direction reversed or velocity clearly spiked (new flick).
      if (awaitingInertiaEnd) {
        const reversed = direction !== lockedDirection;
        const spiked = absDelta > Math.max(trailingAbsDelta * reaccelerationRatio, 18);

        if (!reversed && !spiked) {
          trailingAbsDelta = absDelta;
          return 0;
        }

        // User actively started a new gesture
        awaitingInertiaEnd = false;
        accumulated = 0;
      }

      // Reset accumulator if user reversed direction mid-gesture
      if (accumulated !== 0 && Math.sign(accumulated) !== direction) {
        accumulated = 0;
      }

      accumulated += delta;
      trailingAbsDelta = absDelta;

      if (Math.abs(accumulated) >= threshold) {
        accumulated = 0;
        lockedUntil = timestamp + cooldownMs;
        awaitingInertiaEnd = true;
        lockedDirection = direction;
        return direction;
      }

      return 0;
    },

    reset() {
      accumulated = 0;
      lastEventTime = -Infinity;
      lockedUntil = -Infinity;
      awaitingInertiaEnd = false;
      trailingAbsDelta = 0;
    },
  };
}

/**
 * Classifies a mobile touch swipe into horizontal gallery navigation (+1 next / -1 prev).
 */
export function evaluateHorizontalSwipe(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  durationMs: number
): SwipeEvaluation {
  const dx = endX - startX;
  const dy = endY - startY;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  const isHorizontalIntent = absX > 12 && absX > absY * 1.15;
  if (!isHorizontalIntent) {
    return { direction: 0, isHorizontalIntent: false };
  }

  const safeDuration = Math.max(durationMs, 16);
  const velocity = absX / safeDuration; // px per ms

  const passedThreshold = absX >= 38 || (absX >= 20 && velocity >= 0.32);
  if (!passedThreshold) {
    return { direction: 0, isHorizontalIntent: true };
  }

  // Swiping left (dx < 0) moves forward to next photograph (+1)
  return {
    direction: dx < 0 ? 1 : -1,
    isHorizontalIntent: true,
  };
}
