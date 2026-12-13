import {
  computeFrameDimensions,
  wrapIndex,
  type FrameDimensions,
  type GalleryDirection,
} from './galleryNavigation';

export type ScrollAxis = 'vertical' | 'horizontal';

export interface ContinuousScrollConfig {
  /** Pixel scroll distance corresponding to 1 full photo transition */
  wheelSpanPx?: number;
  /** Lerp factor per 16.67ms frame (lower = more silky inertia) */
  lerpFactor?: number;
  /** Idle pause (ms) after wheel input before magnetic snapping engages */
  snapDelayMs?: number;
  /** Progress threshold past which magnetic snap commits to the next slide */
  commitThreshold?: number;
  /** Minimum ratio of delta jump over trailing inertia to start a fresh gesture */
  reaccelerationRatio?: number;
}

export interface ContinuousScrollState {
  /** Smoothly rendered continuous track position (integer = settled photo) */
  position: number;
  /** Target continuous position being lerped toward */
  target: number;
  /** Anchor index at the start of the active wheel/touch gesture */
  gestureAnchor: number;
  /** Direction of the latest movement (+1 forward, -1 backward) */
  direction: GalleryDirection;
  /** Current visual axis (vertical on desktop scroll, horizontal on mobile swipe) */
  axis: ScrollAxis;
  /** Whether a touch gesture is currently active */
  isDragging: boolean;
  /** Whether a magnetic snap target has been committed for this gesture */
  snappedForGesture: boolean;
  /** Timestamp of the most recent wheel packet */
  lastWheelTime: number;
  /** Trailing absolute wheel delta used to ignore decaying macOS inertia */
  trailingAbsDelta: number;
  /** Direction of the locked inertia tail */
  inertiaDirection: GalleryDirection;
}

export interface TransitionVisualState {
  /** Index of the photograph currently underneath (receding) */
  underIndex: number;
  /** Index of the photograph rising/curtaining from half-to-whole on top */
  overIndex: number;
  /** Normalized progress [0, 1] of the incoming photograph reveal */
  reveal: number;
  /** Smoothed S-curve progress [0, 1] for optical width morph & scale settle */
  easedReveal: number;
  /** True when resting cleanly on a single photo (no overlay needed) */
  isSettled: boolean;
  /** Dominant photo index for caption/counter synchronization */
  dominantIndex: number;
  /** Interpolated frame dimensions inside the fixed-height stage */
  frame: FrameDimensions;
  /** Direction of the visual curtain (+1 bottom-up / right-to-left, -1 top-down / left-to-right) */
  curtainDirection: GalleryDirection;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Pure continuous virtual scroll engine for buttery 60-120fps trackpad & touch scrubbing
 * with single-gesture clamping (prevents macOS inertia multi-skips) and magnetic snap.
 */
export function createContinuousScrollEngine(config: ContinuousScrollConfig = {}) {
  const wheelSpanPx = config.wheelSpanPx ?? 360;
  const lerpFactor = config.lerpFactor ?? 0.115;
  const snapDelayMs = config.snapDelayMs ?? 130;
  const commitThreshold = config.commitThreshold ?? 0.18;
  const reaccelerationRatio = config.reaccelerationRatio ?? 1.75;

  const state: ContinuousScrollState = {
    position: 0,
    target: 0,
    gestureAnchor: 0,
    direction: 1,
    axis: 'vertical',
    isDragging: false,
    snappedForGesture: false,
    lastWheelTime: -Infinity,
    trailingAbsDelta: 0,
    inertiaDirection: 1,
  };

  const wakeListeners = new Set<() => void>();
  function notifyWake() {
    for (const listener of wakeListeners) {
      listener();
    }
  }

  function normalizeWheelDelta(deltaX: number, deltaY: number, deltaMode = 0): {
    delta: number;
    axis: ScrollAxis;
  } {
    const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY);
    const raw = isHorizontal ? deltaX : deltaY;
    const multiplier = deltaMode === 1 ? 36 : deltaMode === 2 ? 360 : 1;
    return {
      delta: raw * multiplier,
      axis: isHorizontal ? 'horizontal' : 'vertical',
    };
  }

  return {
    getState(): Readonly<ContinuousScrollState> {
      return state;
    },

    subscribe(listener: () => void): () => void {
      wakeListeners.add(listener);
      return () => {
        wakeListeners.delete(listener);
      };
    },

    /** Returns true while animation, drag, or pending magnetic snap needs rAF ticks */
    hasPendingWork(): boolean {
      if (state.isDragging) return true;
      if (Math.abs(state.target - state.position) >= 0.0004) return true;
      if (!state.snappedForGesture) {
        const offset = Math.abs(state.target - state.gestureAnchor);
        if (offset > 0.0005 && offset < 0.9995) return true;
      }
      return false;
    },

    /**
     * Feeds a MacBook trackpad or mouse wheel event into the continuous track.
     * Slowly scrolling lets the user smoothly scrub "half-to-whole" in real time;
     * a fast flick smoothly commits 1 full frame without macOS inertia double-skipping.
     */
    applyWheel(deltaX: number, deltaY: number, deltaMode: number, timestamp: number) {
      const { delta, axis } = normalizeWheelDelta(deltaX, deltaY, deltaMode);
      if (Math.abs(delta) < 0.4) return;

      const absDelta = Math.abs(delta);
      const dir: GalleryDirection = delta > 0 ? 1 : -1;
      const gap = timestamp - state.lastWheelTime;

      // Fresh gesture after natural pause between scrolls
      if (gap > snapDelayMs + 35) {
        state.gestureAnchor = Math.round(state.target);
        state.snappedForGesture = false;
        state.trailingAbsDelta = absDelta;
      }

      state.lastWheelTime = timestamp;

      // If this gesture already committed a snap to ±1 slide, ignore decaying macOS inertia tail
      // unless user reverses direction or produces a clear velocity spike (intentional new flick).
      if (state.snappedForGesture) {
        const reversed = dir !== state.inertiaDirection;
        const spiked = absDelta > Math.max(state.trailingAbsDelta * reaccelerationRatio, 26);

        if (!reversed && !spiked) {
          state.trailingAbsDelta = Math.min(state.trailingAbsDelta, absDelta);
          return;
        }

        // Intentional new flick — unlock next slide from current settled target
        state.gestureAnchor = Math.round(state.target);
        state.snappedForGesture = false;
      }

      state.axis = axis;
      state.direction = dir;
      state.trailingAbsDelta = absDelta;

      // Discrete single-notch mouse wheel (typically ±100..±120px in one event)
      // should feel crisp and immediately commit 1 full silky slide.
      const isDiscreteWheelClick =
        (deltaMode === 1 && absDelta >= 32) ||
        (deltaMode === 0 && gap > snapDelayMs + 35 && absDelta >= 96);

      if (isDiscreteWheelClick) {
        state.target = state.gestureAnchor + dir;
        state.snappedForGesture = true;
        state.inertiaDirection = dir;
        notifyWake();
        return;
      }

      // Continuous trackpad scrub: directly advance target proportionally to finger motion,
      // softly bounded within [gestureAnchor - 1, gestureAnchor + 1] so one flick = max 1 photo.
      const stepDelta = delta / wheelSpanPx;
      const nextTarget = clamp(
        state.target + stepDelta,
        state.gestureAnchor - 1,
        state.gestureAnchor + 1
      );
      state.target = nextTarget;

      // Once user scrolls strongly enough past ~82% of a frame in a single flick,
      // lock onto the exact integer target so trailing inertia cleanly glides to rest.
      const offsetFromAnchor = state.target - state.gestureAnchor;
      if (Math.abs(offsetFromAnchor) >= 0.82) {
        const commitDir: GalleryDirection = offsetFromAnchor > 0 ? 1 : -1;
        state.target = state.gestureAnchor + commitDir;
        state.snappedForGesture = true;
        state.inertiaDirection = commitDir;
      }
      notifyWake();
    },

    /** Begins a direct mobile horizontal touch drag */
    beginTouchDrag() {
      state.isDragging = true;
      state.axis = 'horizontal';
      state.gestureAnchor = Math.round(state.target);
      state.snappedForGesture = false;
      notifyWake();
    },

    /** Updates continuous horizontal reveal directly under the user's thumb */
    updateTouchDrag(deltaX: number, spanPx: number) {
      if (!state.isDragging || spanPx <= 0) return;
      // Swiping left (deltaX < 0) advances forward (+1)
      const progress = clamp(-deltaX / spanPx, -1, 1);
      if (Math.abs(progress) > 0.005) {
        state.direction = progress > 0 ? 1 : -1;
      }
      state.target = state.gestureAnchor + progress;
      notifyWake();
    },

    /** Ends mobile drag and magnetically snaps to next/prev or springs back */
    endTouchDrag(velocityPxPerMs: number) {
      if (!state.isDragging) return;
      state.isDragging = false;

      const offset = state.target - state.gestureAnchor;
      // Fast flick (velocityPxPerMs < -0.28 means flicking left -> +1)
      if (Math.abs(velocityPxPerMs) >= 0.28 && Math.abs(offset) >= 0.06) {
        const dir: GalleryDirection = velocityPxPerMs < 0 ? 1 : -1;
        state.direction = dir;
        state.target = state.gestureAnchor + dir;
      } else if (Math.abs(offset) >= commitThreshold) {
        const dir: GalleryDirection = offset > 0 ? 1 : -1;
        state.direction = dir;
        state.target = state.gestureAnchor + dir;
      } else {
        state.target = state.gestureAnchor;
      }
      notifyWake();
    },

    /** Imperative step from keyboard arrows, prev/next buttons, or frame click */
    step(dir: GalleryDirection, axis: ScrollAxis) {
      const base = Math.round(state.target);
      state.gestureAnchor = base;
      state.target = base + dir;
      state.direction = dir;
      state.axis = axis;
      state.snappedForGesture = false;
      notifyWake();
    },

    /**
     * Advances smooth lerp physics by `dtMs` and applies magnetic snap after idle wheel pause.
     * Returns true if visual position moved (frame should repaint), false when fully settled.
     */
    tick(now: number, dtMs: number): boolean {
      // Magnetic snap after user stops scrolling mid-transition
      if (
        !state.isDragging &&
        !state.snappedForGesture &&
        now - state.lastWheelTime > snapDelayMs
      ) {
        const offset = state.target - state.gestureAnchor;
        if (Math.abs(offset) > 0.0005 && Math.abs(offset) < 0.9995) {
          if (Math.abs(offset) >= commitThreshold) {
            const dir: GalleryDirection = offset > 0 ? 1 : -1;
            state.direction = dir;
            state.target = state.gestureAnchor + dir;
          } else {
            state.target = state.gestureAnchor;
          }
          state.snappedForGesture = true;
          state.inertiaDirection = state.direction;
        }
      }

      const diff = state.target - state.position;
      if (Math.abs(diff) < 0.0004) {
        if (state.position !== state.target) {
          state.position = state.target;
          return true;
        }
        return false;
      }

      // Frame-rate independent exponential smoothing
      const clampedDt = clamp(dtMs, 4, 48);
      const alpha = 1 - Math.pow(1 - lerpFactor, clampedDt / 16.667);
      state.position += diff * alpha;
      return true;
    },

    /** Snaps immediately to nearest integer (used when switching views or reduced motion) */
    snapImmediately() {
      const snapped = Math.round(state.target);
      state.position = snapped;
      state.target = snapped;
      state.gestureAnchor = snapped;
      state.isDragging = false;
      state.snappedForGesture = false;
      notifyWake();
    },

    /** Resets continuous track cleanly when switching portfolio categories */
    resetTo(index = 0) {
      state.position = index;
      state.target = index;
      state.gestureAnchor = index;
      state.direction = 1;
      state.axis = 'vertical';
      state.isDragging = false;
      state.snappedForGesture = false;
      state.lastWheelTime = -Infinity;
      state.trailingAbsDelta = 0;
      notifyWake();
    },
  };
}

/**
 * Computes exact layered frame state for a continuous track `position`
 * so the incoming photograph smoothly rises "from a half into a whole"
 * inside the strictly fixed-height aperture container.
 */
export function computeTransitionVisualState(
  position: number,
  direction: GalleryDirection,
  aspectRatios: number[],
  stageHeight: number,
  stageMaxWidth: number
): TransitionVisualState {
  const total = aspectRatios.length;
  const baseFloor = Math.floor(position);
  const frac = position - baseFloor;

  const baseIdx = wrapIndex(baseFloor, 0, total);
  const nextIdx = wrapIndex(baseFloor + 1, 0, total);

  // Settled cleanly on an integer photo
  if (frac < 0.001 || frac > 0.999) {
    const settledIdx = frac > 0.5 ? nextIdx : baseIdx;
    return {
      underIndex: settledIdx,
      overIndex: settledIdx,
      reveal: 0,
      easedReveal: 0,
      isSettled: true,
      dominantIndex: settledIdx,
      frame: computeFrameDimensions(stageHeight, stageMaxWidth, aspectRatios[settledIdx]),
      curtainDirection: direction,
    };
  }

  const baseDims = computeFrameDimensions(stageHeight, stageMaxWidth, aspectRatios[baseIdx]);
  const nextDims = computeFrameDimensions(stageHeight, stageMaxWidth, aspectRatios[nextIdx]);
  const dominantIndex = frac >= 0.5 ? nextIdx : baseIdx;

  // Direction-aware curtain:
  // Scrolling forward (+1): base stays underneath, next curtains UP from bottom (0 -> 1)
  // Scrolling backward (-1): next stays underneath, base curtains DOWN from top (0 -> 1)
  if (direction >= 0) {
    const reveal = frac;
    const easedReveal = easeInOutCubic(reveal);
    return {
      underIndex: baseIdx,
      overIndex: nextIdx,
      reveal,
      easedReveal,
      isSettled: false,
      dominantIndex,
      frame: {
        width: Math.round(lerp(baseDims.width, nextDims.width, easedReveal)),
        height: Math.round(lerp(baseDims.height, nextDims.height, easedReveal)),
        isHeightLocked: baseDims.isHeightLocked && nextDims.isHeightLocked,
      },
      curtainDirection: 1,
    };
  }

  const reveal = 1 - frac;
  const easedReveal = easeInOutCubic(reveal);
  return {
    underIndex: nextIdx,
    overIndex: baseIdx,
    reveal,
    easedReveal,
    isSettled: false,
    dominantIndex,
    frame: {
      width: Math.round(lerp(nextDims.width, baseDims.width, easedReveal)),
      height: Math.round(lerp(nextDims.height, baseDims.height, easedReveal)),
      isHeightLocked: baseDims.isHeightLocked && nextDims.isHeightLocked,
    },
    curtainDirection: -1,
  };
}
