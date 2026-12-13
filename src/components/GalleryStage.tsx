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

const SLIDING_WINDOW_RADIUS = 2;
const VIRTUALIZATION_THRESHOLD = 16;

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
  const layerRefs = useRef<Record<number, HTMLDivElement | null>>({});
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

  // Keep natural aspect ratios synced immediately on category swap
  useLayoutEffect(() => {
    aspectRatiosRef.current = works.map((w) => w.aspectRatio);
  }, [works]);

  // Mount all works for compact series (<= 16) so every <img> is present for crawlers
  // with lazy loading on distant frames; engage circular ±2 window on large archives.
  const mountedIndices = useMemo(() => {
    if (works.length <= VIRTUALIZATION_THRESHOLD) {
      return works.map((_, idx) => idx);
    }
    return computeActiveWindowIndices(
      windowCenterIndex,
      works.length,
      SLIDING_WINDOW_RADIUS
    );
  }, [windowCenterIndex, works]);

  // Imperatively applies GPU compositor styles at 60-120fps without React re-renders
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

    const totalWorks = aspectRatiosRef.current.length;

    for (const key of Object.keys(layerRefs.current)) {
      const i = Number(key);
      const layer = layerRefs.current[i];
      if (!layer) continue;

      const cyclicDist =
        totalWorks > 0
          ? Math.min(
              Math.abs(i - visual.dominantIndex),
              totalWorks - Math.abs(i - visual.dominantIndex)
            )
          : 0;

      if (visual.isSettled) {
        layer.style.willChange = 'auto';
        if (i === visual.underIndex) {
          layer.style.display = 'block';
          layer.style.visibility = 'visible';
          layer.style.zIndex = '2';
          layer.style.opacity = '1';
          layer.style.clipPath = 'inset(0% 0% 0% 0%)';
          layer.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
        } else {
          // Keep immediate ±1 neighbors ready for 0ms scrub; hide distant frames with
          // display:none so loading="lazy" truly defers network fetch until scrolled near.
          layer.style.display = cyclicDist <= 1 ? 'block' : 'none';
          layer.style.visibility = 'hidden';
          layer.style.zIndex = '0';
          layer.style.opacity = '0';
          layer.style.clipPath = 'inset(0% 0% 0% 0%)';
          layer.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
        }
        continue;
      }

      if (i === visual.underIndex) {
        const drift = -dir * eased * 26;
        const scale = 1 - eased * 0.032;
        const opacity = 1 - eased * 0.42;

        layer.style.display = 'block';
        layer.style.willChange = 'transform, opacity';
        layer.style.visibility = 'visible';
        layer.style.zIndex = '1';
        layer.style.opacity = opacity.toFixed(4);
        layer.style.clipPath = 'inset(0% 0% 0% 0%)';
        layer.style.transform = isHorizontal
          ? `translate3d(${drift.toFixed(2)}px, 0px, 0px) scale(${scale.toFixed(4)})`
          : `translate3d(0px, ${drift.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`;
      } else if (i === visual.overIndex) {
        const hiddenPct = ((1 - eased) * 100).toFixed(3);
        const enterDrift = dir * (1 - eased) * 28;
        const enterScale = 1 + (1 - eased) * 0.068;

        layer.style.display = 'block';
        layer.style.willChange = 'transform, clip-path';
        layer.style.visibility = 'visible';
        layer.style.zIndex = '2';
        layer.style.opacity = '1';

        if (isHorizontal) {
          layer.style.clipPath =
            dir > 0
              ? `inset(0% 0% 0% ${hiddenPct}%)`
              : `inset(0% ${hiddenPct}% 0% 0%)`;
          layer.style.transform = `translate3d(${enterDrift.toFixed(2)}px, 0px, 0px) scale(${enterScale.toFixed(4)})`;
        } else {
          layer.style.clipPath =
            dir > 0
              ? `inset(${hiddenPct}% 0% 0% 0%)`
              : `inset(0% 0% ${hiddenPct}% 0%)`;
          layer.style.transform = `translate3d(0px, ${enterDrift.toFixed(2)}px, 0px) scale(${enterScale.toFixed(4)})`;
        }
      } else {
        layer.style.willChange = 'auto';
        layer.style.display = cyclicDist <= 1 ? 'block' : 'none';
        layer.style.visibility = 'hidden';
        layer.style.zIndex = '0';
        layer.style.opacity = '0';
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

  // Repaint synchronously before browser paint whenever category or mounted window updates
  useLayoutEffect(() => {
    lastDominantRef.current = 0;
    setWindowCenterIndex(0);
    layerRefs.current = {};
    applyVisualFrame();
  }, [categoryKey, works]);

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
      >
        {mountedIndices.map((index) => {
          const work = works[index];
          if (!work) return null;
          const broken = Boolean(failedImages[work.id]);
          const isPrimary = index === windowCenterIndex;
          const total = works.length;
          const cyclicDist = Math.min(
            Math.abs(index - windowCenterIndex),
            total - Math.abs(index - windowCenterIndex)
          );
          const isImmediateNeighbor = cyclicDist <= 1;
          const intrinsicWidth = 1800;
          const intrinsicHeight = Math.round(intrinsicWidth / (work.aspectRatio || 1.333));

          return (
            <div
              key={work.id}
              ref={(el) => {
                if (el) {
                  layerRefs.current[index] = el;
                } else {
                  delete layerRefs.current[index];
                }
              }}
              className="absolute inset-0 h-full w-full overflow-hidden"
              style={{
                display: isPrimary || isImmediateNeighbor ? 'block' : 'none',
                visibility: isPrimary ? 'visible' : 'hidden',
                zIndex: isPrimary ? 2 : 0,
                opacity: isPrimary ? 1 : 0,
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
                  loading={isPrimary || isImmediateNeighbor ? 'eager' : 'lazy'}
                  decoding={isPrimary ? 'sync' : 'async'}
                  fetchPriority={isPrimary ? 'high' : 'low'}
                  onLoad={(e) => handleImageLoad(index, e)}
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [work.id]: true }))
                  }
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          );
        })}
      </figure>
    </div>
  );
}
