import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PhotoWork } from '../data/portfolio';
import {
  computeTransitionVisualState,
  type ScrollAxis,
} from '../utils/galleryScrollPhysics';
import { computeActiveWindowIndices } from '../utils/galleryImageWindow';
import type { GalleryDirection } from '../utils/galleryNavigation';

export interface ScrollEngineHandle {
  getState: () => {
    position: number;
    target: number;
    direction: GalleryDirection;
    axis: ScrollAxis;
  };
  tick: (now: number, dtMs: number) => boolean;
  subscribe: (listener: () => void) => () => void;
  hasPendingWork: () => boolean;
}

interface GalleryStageProps {
  works: PhotoWork[];
  categoryKey: string;
  engine: ScrollEngineHandle;
  onDominantIndexChange: (index: number) => void;
  onNext: () => void;
  onPrev: () => void;
}

interface SlideLayerRefs {
  clipEl: HTMLDivElement | null;
  motionEl: HTMLDivElement | null;
}

/**
 * PhotoSwipe-style 3-slide DOM window (prev, current, next):
 * - Keeps at most 3 decoded bitmaps in iOS Safari RAM (~24MB vs 100MB+)
 * - Never uses display:none + loading="lazy" (eliminates WebKit's unawakened lazy-img bug)
 * - Keeps initial mobile network transfer lean (~3 frames instead of all 10)
 */
const SLIDING_WINDOW_RADIUS = 1;

export function GalleryStage({
  works,
  categoryKey,
  engine,
  onDominantIndexChange,
  onNext,
  onPrev,
}: GalleryStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLElement>(null);
  const layerRefs = useRef<Record<number, SlideLayerRefs>>({});
  const stageSizeRef = useRef<{ width: number; height: number }>({
    width: 960,
    height: 520,
  });
  const lastDominantRef = useRef<number>(0);
  const onDominantRef = useRef(onDominantIndexChange);
  onDominantRef.current = onDominantIndexChange;

  const [windowCenterIndex, setWindowCenterIndex] = useState<number>(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const aspectRatiosRef = useRef<number[]>(works.map((w) => w.aspectRatio));

  useLayoutEffect(() => {
    aspectRatiosRef.current = works.map((w) => w.aspectRatio);
  }, [works]);

  const mountedIndices = useMemo(
    () =>
      computeActiveWindowIndices(
        windowCenterIndex,
        works.length,
        SLIDING_WINDOW_RADIUS
      ),
    [windowCenterIndex, works.length]
  );

  // Imperatively updates two separated DOM nodes per slide (outer clip-path, inner transform/opacity)
  // to avoid WebKit Bug #231852 / #233469 where clip-path + translate3d on the same node turns blank on iOS.
  const applyVisualFrame = () => {
    const frameEl = frameRef.current;
    const stageEl = stageRef.current;
    if (!frameEl || !stageEl || aspectRatiosRef.current.length === 0) return;

    const { position, direction, axis } = engine.getState();
    const { width: stageW, height: stageH } = stageSizeRef.current;

    const visual = computeTransitionVisualState(
      position,
      direction,
      aspectRatiosRef.current,
      stageH,
      stageW
    );

    frameEl.style.width = `${visual.frame.width}px`;
    frameEl.style.height = `${visual.frame.height}px`;

    stageEl.dataset.dominantIndex = String(visual.dominantIndex);
    stageEl.dataset.reveal = visual.reveal.toFixed(3);
    stageEl.dataset.axis = axis;

    if (visual.dominantIndex !== lastDominantRef.current) {
      lastDominantRef.current = visual.dominantIndex;
      setWindowCenterIndex(visual.dominantIndex);
      onDominantRef.current(visual.dominantIndex);
    }

    const isHorizontal = axis === 'horizontal';
    const eased = visual.easedReveal;
    const dir = visual.curtainDirection;

    for (const key of Object.keys(layerRefs.current)) {
      const i = Number(key);
      const entry = layerRefs.current[i];
      if (!entry?.clipEl || !entry?.motionEl) continue;

      const { clipEl, motionEl } = entry;

      if (visual.isSettled) {
        motionEl.style.willChange = 'auto';
        clipEl.style.clipPath = 'inset(0% 0% 0% 0%)';
        clipEl.style.setProperty('-webkit-clip-path', 'inset(0% 0% 0% 0%)');
        motionEl.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';

        if (i === visual.underIndex) {
          clipEl.style.visibility = 'visible';
          clipEl.style.zIndex = '2';
          motionEl.style.opacity = '1';
        } else {
          clipEl.style.visibility = 'hidden';
          clipEl.style.zIndex = '0';
          motionEl.style.opacity = '0';
        }
        continue;
      }

      if (i === visual.underIndex) {
        const drift = -dir * eased * 26;
        const scale = 1 - eased * 0.032;
        const opacity = 1 - eased * 0.42;

        clipEl.style.visibility = 'visible';
        clipEl.style.zIndex = '1';
        clipEl.style.clipPath = 'inset(0% 0% 0% 0%)';
        clipEl.style.setProperty('-webkit-clip-path', 'inset(0% 0% 0% 0%)');

        motionEl.style.willChange = 'transform, opacity';
        motionEl.style.opacity = opacity.toFixed(4);
        motionEl.style.transform = isHorizontal
          ? `translate3d(${drift.toFixed(2)}px, 0px, 0px) scale(${scale.toFixed(4)})`
          : `translate3d(0px, ${drift.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`;
      } else if (i === visual.overIndex) {
        const hiddenPct = ((1 - eased) * 100).toFixed(3);
        const enterDrift = dir * (1 - eased) * 28;
        const enterScale = 1 + (1 - eased) * 0.068;

        const insetStr = isHorizontal
          ? dir > 0
            ? `inset(0% 0% 0% ${hiddenPct}%)`
            : `inset(0% ${hiddenPct}% 0% 0%)`
          : dir > 0
            ? `inset(${hiddenPct}% 0% 0% 0%)`
            : `inset(0% 0% ${hiddenPct}% 0%)`;

        clipEl.style.visibility = 'visible';
        clipEl.style.zIndex = '2';
        clipEl.style.clipPath = insetStr;
        clipEl.style.setProperty('-webkit-clip-path', insetStr);

        motionEl.style.willChange = 'transform, opacity';
        motionEl.style.opacity = '1';
        motionEl.style.transform = isHorizontal
          ? `translate3d(${enterDrift.toFixed(2)}px, 0px, 0px) scale(${enterScale.toFixed(4)})`
          : `translate3d(0px, ${enterDrift.toFixed(2)}px, 0px) scale(${enterScale.toFixed(4)})`;
      } else {
        clipEl.style.visibility = 'hidden';
        clipEl.style.zIndex = '0';
        clipEl.style.clipPath = 'inset(0% 0% 0% 0%)';
        clipEl.style.setProperty('-webkit-clip-path', 'inset(0% 0% 0% 0%)');
        motionEl.style.willChange = 'auto';
        motionEl.style.opacity = '0';
        motionEl.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
      }
    }
  };

  // Automatically read every photo's real naturalWidth / naturalHeight
  const handleImageLoad = (
    index: number,
    event: React.SyntheticEvent<HTMLImageElement>
  ) => {
    const img = event.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      const naturalAspect = img.naturalWidth / img.naturalHeight;
      if (Math.abs((aspectRatiosRef.current[index] ?? 0) - naturalAspect) > 0.005) {
        aspectRatiosRef.current[index] = naturalAspect;
        applyVisualFrame();
      }
    }
  };

  // Repaint synchronously whenever the 3-slide active window updates (never wipe layerRefs here!)
  useLayoutEffect(() => {
    applyVisualFrame();
  }, [mountedIndices]);

  // Measure fixed-height stage & keep responsive on resize
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        stageSizeRef.current = { width: rect.width, height: rect.height };
        applyVisualFrame();
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Demand-driven 60-120fps rAF loop: wakes on scroll/swipe/step and sleeps at 0% CPU when settled
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      rafId = 0;
      const dt = now - lastTime;
      lastTime = now;

      const moved = engine.tick(now, dt);
      if (moved) {
        applyVisualFrame();
      }

      if (moved || engine.hasPendingWork()) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const wake = () => {
      if (rafId !== 0) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(loop);
    };

    applyVisualFrame();
    if (engine.hasPendingWork()) {
      wake();
    }

    const unsubscribe = engine.subscribe(wake);
    return () => {
      unsubscribe();
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [engine, categoryKey]);

  const handleFrameClick = (event: React.MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const clickRatio = (event.clientX - rect.left) / rect.width;
    if (clickRatio < 0.36) {
      onPrev();
    } else {
      onNext();
    }
  };

  return (
    <div
      ref={stageRef}
      data-testid="gallery-stage"
      data-category={categoryKey}
      data-mounted-images={mountedIndices.length}
      className="relative flex h-full w-full items-center justify-center overflow-hidden select-none"
    >
      <figure
        ref={frameRef}
        data-testid="gallery-frame"
        onClick={handleFrameClick}
        className="relative m-0 cursor-pointer overflow-hidden bg-transparent shadow-[0_18px_48px_-34px_rgba(43,37,34,0.28)]"
        style={{
          WebkitTransform: 'translateZ(0)',
          transform: 'translateZ(0)',
          WebkitBackfaceVisibility: 'hidden',
          backfaceVisibility: 'hidden',
          isolation: 'isolate',
        }}
      >
        {mountedIndices.map((index) => {
          const work = works[index];
          if (!work) return null;
          const broken = Boolean(failedImages[work.id]);
          const isPrimary = index === windowCenterIndex;
          const intrinsicWidth = 1800;
          const intrinsicHeight = Math.round(
            intrinsicWidth / (work.aspectRatio || 1.333)
          );

          return (
            /* Outer node: strictly handles clip-path curtain & stacking (NO transform) */
            <div
              key={work.id}
              ref={(el) => {
                if (el) {
                  const prev = layerRefs.current[index] ?? {
                    clipEl: null,
                    motionEl: null,
                  };
                  layerRefs.current[index] = { ...prev, clipEl: el };
                } else if (layerRefs.current[index]) {
                  layerRefs.current[index].clipEl = null;
                  if (!layerRefs.current[index].motionEl) {
                    delete layerRefs.current[index];
                  }
                }
              }}
              className="absolute inset-0 h-full w-full"
              style={{
                visibility: isPrimary ? 'visible' : 'hidden',
                zIndex: isPrimary ? 2 : 0,
                clipPath: 'inset(0% 0% 0% 0%)',
                WebkitClipPath: 'inset(0% 0% 0% 0%)',
              }}
            >
              {/* Inner node: strictly handles GPU transform & opacity on its own flat layer */}
              <div
                ref={(el) => {
                  if (el) {
                    const prev = layerRefs.current[index] ?? {
                      clipEl: null,
                      motionEl: null,
                    };
                    layerRefs.current[index] = { ...prev, motionEl: el };
                  } else if (layerRefs.current[index]) {
                    layerRefs.current[index].motionEl = null;
                    if (!layerRefs.current[index].clipEl) {
                      delete layerRefs.current[index];
                    }
                  }
                }}
                className="h-full w-full"
                style={{
                  opacity: isPrimary ? 1 : 0,
                  transform: 'translate3d(0px, 0px, 0px) scale(1)',
                  WebkitBackfaceVisibility: 'hidden',
                  backfaceVisibility: 'hidden',
                  transformStyle: 'flat',
                }}
              >
                {broken ? (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                    <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#2B2522]">
                      {work.title || work.orderKey}
                    </span>
                  </div>
                ) : (
                  <img
                    src={work.src}
                    alt={work.alt}
                    width={intrinsicWidth}
                    height={intrinsicHeight}
                    draggable={false}
                    loading="eager"
                    decoding="sync"
                    fetchPriority={isPrimary ? 'high' : 'auto'}
                    onLoad={(e) => handleImageLoad(index, e)}
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [work.id]: true }))
                    }
                    className="block h-full w-full object-cover"
                  />
                )}
              </div>
            </div>
          );
        })}
      </figure>
    </div>
  );
}
