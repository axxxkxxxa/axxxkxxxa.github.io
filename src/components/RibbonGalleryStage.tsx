import { useCallback, useEffect, useRef } from 'react';
import { RIBBON_IMAGE_SIZES } from '../utils/preloadPortfolio';
import type { PhotoWork } from '../data/portfolio';
import {
  clampValue,
  computeContinuousFramePosition,
  computeParallaxShiftPx,
  computeRibbonCardSize,
  computeThrowDistance,
  findClosestCardIndex,
  stepRibbonMotion,
} from '../utils/ribbonPhysics';

interface RibbonGalleryStageProps {
  works: PhotoWork[];
  categoryKey: string;
  isActive: boolean;
  onActiveIndexChange: (index: number) => void;
  onContinuousFrameChange?: (floatIndex: number) => void;
}

export function RibbonGalleryStage({
  works,
  categoryKey,
  isActive,
  onActiveIndexChange,
  onContinuousFrameChange,
}: RibbonGalleryStageProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const imgRefs = useRef<Array<HTMLImageElement | null>>([]);

  const physicsRef = useRef({
    currentX: 0,
    targetX: 0,
    maxScroll: 0,
    cardCenters: [] as number[],
    rafId: null as number | null,
    activeIndex: -1,
    isPointerDown: false,
    pointerStartX: 0,
    dragStartTarget: 0,
    lastPointerX: 0,
    lastPointerTime: 0,
    releaseVelocity: 0,
  });

  const onActiveIndexRef = useRef(onActiveIndexChange);
  const onContinuousFrameRef = useRef(onContinuousFrameChange);
  onActiveIndexRef.current = onActiveIndexChange;
  onContinuousFrameRef.current = onContinuousFrameChange;

  const applyFrameTransforms = useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const p = physicsRef.current;
    track.style.transform = `translate3d(${-p.currentX.toFixed(2)}px, 0, 0)`;

    const vw = viewport.clientWidth || 1;
    const viewportCenter = p.currentX + vw / 2;

    const floatIndex = computeContinuousFramePosition(p.cardCenters, viewportCenter);
    onContinuousFrameRef.current?.(floatIndex);

    for (let i = 0; i < works.length; i++) {
      const img = imgRefs.current[i];
      if (!img) continue;
      const center = p.cardCenters[i] ?? 0;
      const shiftPx = computeParallaxShiftPx(center, viewportCenter, vw, 20);
      img.style.transform = `scale(1.09) translate3d(${shiftPx}px, 0, 0)`;
    }

    const closest = findClosestCardIndex(p.cardCenters, viewportCenter);
    if (closest !== p.activeIndex) {
      p.activeIndex = closest;
      onActiveIndexRef.current(closest);
    }
  }, [works.length]);

  const scheduleTick = useCallback(() => {
    const p = physicsRef.current;
    if (p.rafId !== null) return;

    const tick = () => {
      p.rafId = null;
      const step = stepRibbonMotion(p.currentX, p.targetX, 0.095, 0.08);
      p.currentX = step.nextX;
      applyFrameTransforms();

      if (!step.settled) {
        p.rafId = window.requestAnimationFrame(tick);
      }
    };

    p.rafId = window.requestAnimationFrame(tick);
  }, [applyFrameTransforms]);

  const measureLayout = useCallback(
    (resetToStart: boolean = false) => {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!viewport || !track) return;

      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      if (vw === 0 || vh === 0) return;

      const p = physicsRef.current;
      let firstWidth = 0;
      let lastWidth = 0;

      for (let i = 0; i < works.length; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        const dims = computeRibbonCardSize(
          works[i].aspectRatio,
          vw,
          window.innerHeight,
          vh
        );
        card.style.width = `${dims.width}px`;
        card.style.height = `${dims.height}px`;
        if (i === 0) firstWidth = dims.width;
        if (i === works.length - 1) lastWidth = dims.width;
      }

      const padLeft = Math.max(20, Math.round((vw - firstWidth) / 2));
      const padRight = Math.max(20, Math.round((vw - lastWidth) / 2));
      track.style.paddingLeft = `${padLeft}px`;
      track.style.paddingRight = `${padRight}px`;

      p.maxScroll = Math.max(0, track.scrollWidth - vw);
      p.cardCenters = works.map((_, i) => {
        const el = cardRefs.current[i];
        return el ? el.offsetLeft + el.offsetWidth / 2 : 0;
      });

      if (resetToStart) {
        p.currentX = 0;
        p.targetX = 0;
        p.activeIndex = -1;
      } else {
        p.targetX = clampValue(p.targetX, 0, p.maxScroll);
        p.currentX = clampValue(p.currentX, 0, p.maxScroll);
      }

      applyFrameTransforms();
    },
    [works, applyFrameTransforms]
  );

  // Reset ribbon cleanly whenever the active category changes
  useEffect(() => {
    const p = physicsRef.current;
    if (p.rafId !== null) {
      window.cancelAnimationFrame(p.rafId);
      p.rafId = null;
    }
    measureLayout(true);
    const rafMeasure = window.requestAnimationFrame(() => measureLayout(true));
    return () => {
      window.cancelAnimationFrame(rafMeasure);
      if (p.rafId !== null) {
        window.cancelAnimationFrame(p.rafId);
        p.rafId = null;
      }
    };
  }, [categoryKey, measureLayout]);

  // Re-measure smoothly on viewport resize
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onResize = () => measureLayout(false);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(onResize);
      ro.observe(viewport);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [measureLayout]);

  // Free-flow MacBook trackpad (both horizontal & vertical two-finger scroll) + mouse wheel
  useEffect(() => {
    if (!isActive || works.length <= 1) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const p = physicsRef.current;
      const rawDelta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      const multiplier = event.deltaMode === 1 ? 32 : 1.12;
      p.targetX = clampValue(p.targetX + rawDelta * multiplier, 0, p.maxScroll);
      scheduleTick();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [isActive, works.length, scheduleTick]);

  // Keyboard smooth glide (Left/Right arrows)
  useEffect(() => {
    if (!isActive || works.length <= 1) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const p = physicsRef.current;
      const stepPx = Math.min(460, (viewportRef.current?.clientWidth || 900) * 0.45);
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        p.targetX = clampValue(p.targetX + stepPx, 0, p.maxScroll);
        scheduleTick();
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        p.targetX = clampValue(p.targetX - stepPx, 0, p.maxScroll);
        scheduleTick();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, works.length, scheduleTick]);

  // Pointer drag + mobile touch swipe with silky throw inertia
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isActive || works.length <= 1) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const p = physicsRef.current;
    p.isPointerDown = true;
    p.pointerStartX = event.clientX;
    p.dragStartTarget = p.targetX;
    p.lastPointerX = event.clientX;
    p.lastPointerTime = performance.now();
    p.releaseVelocity = 0;

    viewportRef.current?.classList.add('is-dragging');
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;
    if (!p.isPointerDown || !isActive) return;

    const now = performance.now();
    const dx = event.clientX - p.pointerStartX;
    const dt = Math.max(1, now - p.lastPointerTime);
    const instantVel = (event.clientX - p.lastPointerX) / dt;
    p.releaseVelocity = p.releaseVelocity * 0.45 + instantVel * 0.55;
    p.lastPointerX = event.clientX;
    p.lastPointerTime = now;

    p.targetX = clampValue(p.dragStartTarget - dx * 1.15, 0, p.maxScroll);
    scheduleTick();
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;
    if (!p.isPointerDown) return;

    p.isPointerDown = false;
    viewportRef.current?.classList.remove('is-dragging');
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore synthetic pointer releases
    }

    const throwPx = computeThrowDistance(p.releaseVelocity, 270, 880);
    p.targetX = clampValue(p.targetX - throwPx, 0, p.maxScroll);
    scheduleTick();
  };

  return (
    <div
      ref={viewportRef}
      data-testid="ribbon-viewport"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="ribbon-viewport relative flex h-full w-full items-center overflow-hidden select-none"
    >
      <div
        ref={trackRef}
        data-testid="ribbon-track"
        className="ribbon-track flex items-center gap-5 sm:gap-9 lg:gap-12"
      >
        {works.map((work, idx) => (
          <figure
            key={work.id}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            data-testid={`ribbon-card-${idx}`}
            className="ribbon-card relative shrink-0 overflow-hidden bg-[#ECE7E0]"
          >
            {/* Soft blurred 0ms photographic backdrop — never exposes raw alt text while decoding */}
            <span
              aria-hidden="true"
              className="ribbon-card-lqip"
              style={{
                backgroundImage: `url("${work.lqip}")`,
              }}
            />
            <picture className="pointer-events-none block h-full w-full">
              <source
                type="image/avif"
                srcSet={work.avifSrcSet}
                sizes={RIBBON_IMAGE_SIZES}
              />
              <source
                type="image/webp"
                srcSet={work.webpSrcSet}
                sizes={RIBBON_IMAGE_SIZES}
              />
              <img
                ref={(el) => {
                  imgRefs.current[idx] = el;
                  if (el && el.complete && el.naturalWidth > 0) {
                    el.classList.add('is-loaded');
                  }
                }}
                src={work.src}
                alt={work.alt}
                width={work.width}
                height={work.height}
                loading="eager"
                decoding="async"
                fetchPriority={idx < 3 ? 'high' : 'auto'}
                draggable={false}
                onLoad={(e) => {
                  e.currentTarget.classList.add('is-loaded');
                }}
                className="ribbon-card-img pointer-events-none block h-full w-full object-cover select-none"
              />
            </picture>
          </figure>
        ))}
      </div>
    </div>
  );
}
