import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PhotoWork } from '../data/portfolio';
import { computeActiveWindowIndices } from '../utils/galleryImageWindow';
import {
  computeFrameDimensions,
  type GalleryDirection,
} from '../utils/galleryNavigation';

interface GalleryStageProps {
  works: PhotoWork[];
  categoryKey: string;
  currentIndex: number;
  direction: GalleryDirection;
  dragOffsetPx: number;
  isDragging: boolean;
  onNext: () => void;
  onPrev: () => void;
}

const IMAGE_SIZES = '(max-width: 640px) 92vw, (max-width: 1024px) 75vw, 900px';

interface SlideItemProps {
  work: PhotoWork;
  isActive: boolean;
  offsetSign: -1 | 0 | 1;
  width: number;
  height: number;
  dragOffsetPx: number;
  isDragging: boolean;
  onActiveLoaded: (workId: string) => void;
  onFrameClick: (event: React.MouseEvent<HTMLElement>) => void;
}

function SlideItem({
  work,
  isActive,
  offsetSign,
  width,
  height,
  dragOffsetPx,
  isDragging,
  onActiveLoaded,
  onFrameClick,
}: SlideItemProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [failed, setFailed] = useState<boolean>(false);

  // Immediately show cached images without waiting for onLoad
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
      if (isActive) {
        onActiveLoaded(work.id);
      }
    }
  }, [work.id, isActive, onActiveLoaded]);

  const handleLoad = () => {
    setLoaded(true);
    if (isActive) {
      onActiveLoaded(work.id);
    }
  };

  // Strictly GPU-only transform & opacity (zero width/height reflow, zero clip-path)
  const translateX = isActive
    ? Math.round(dragOffsetPx * 0.28)
    : offsetSign * 22;

  return (
    <div
      aria-hidden={!isActive}
      data-slide-id={work.id}
      data-active={isActive ? 'true' : 'false'}
      className="absolute inset-0 flex items-center justify-center"
      style={{
        opacity: isActive ? 1 : 0,
        transform: `translate3d(${translateX}px, 0, 0)`,
        transition:
          isDragging && isActive
            ? 'opacity 260ms ease'
            : 'opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
        zIndex: isActive ? 2 : 1,
        pointerEvents: isActive ? 'auto' : 'none',
        willChange: isActive ? 'transform, opacity' : 'auto',
      }}
    >
      <figure
        data-testid={isActive ? 'gallery-frame' : undefined}
        onClick={isActive ? onFrameClick : undefined}
        className="relative m-0 cursor-pointer overflow-hidden shadow-[0_18px_48px_-34px_rgba(43,37,34,0.28)]"
        style={{
          width: width > 0 ? `${width}px` : undefined,
          height: height > 0 ? `${height}px` : undefined,
          maxWidth: '100%',
          maxHeight: '100%',
          aspectRatio: `${work.width} / ${work.height}`,
          backgroundColor: work.palette.paperHex,
        }}
      >
        {/* 0ms inline 24px LQIP placeholder guarantees blank rectangles are physically impossible */}
        <img
          src={work.lqip}
          alt=""
          aria-hidden="true"
          width={work.width}
          height={work.height}
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full scale-[1.06] object-cover blur-[12px] select-none"
        />

        {failed ? (
          <div className="relative z-10 flex h-full w-full flex-col items-center justify-center p-6 text-center">
            <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#2B2522]">
              {work.title || work.orderKey}
            </span>
          </div>
        ) : (
          <picture className="relative z-10 block h-full w-full">
            <source type="image/avif" srcSet={work.avifSrcSet} sizes={IMAGE_SIZES} />
            <source type="image/webp" srcSet={work.webpSrcSet} sizes={IMAGE_SIZES} />
            <img
              ref={imgRef}
              src={work.src}
              alt={work.alt}
              width={work.width}
              height={work.height}
              loading="eager"
              decoding="async"
              fetchPriority={isActive ? 'high' : 'low'}
              draggable={false}
              onLoad={handleLoad}
              onError={() => setFailed(true)}
              className="block h-full w-full object-cover transition-opacity duration-200 ease-out"
              style={{ opacity: loaded ? 1 : 0 }}
            />
          </picture>
        )}
      </figure>
    </div>
  );
}

export function GalleryStage({
  works,
  categoryKey,
  currentIndex,
  direction,
  dragOffsetPx,
  isDragging,
  onNext,
  onPrev,
}: GalleryStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  // Mount neighbors only after active hero image loads (or 450ms fallback) so 100% of first-screen bandwidth goes to LCP
  const [neighborsReady, setNeighborsReady] = useState<boolean>(false);

  const handleActiveLoaded = useCallback(() => {
    setNeighborsReady(true);
  }, []);

  useEffect(() => {
    setNeighborsReady(false);
    const fallbackTimer = window.setTimeout(() => setNeighborsReady(true), 450);
    return () => window.clearTimeout(fallbackTimer);
  }, [categoryKey]);

  // Measure fixed-height stage only on mount / viewport resize (never during slide transitions)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize((prev) =>
          Math.abs(prev.width - rect.width) < 1 &&
          Math.abs(prev.height - rect.height) < 1
            ? prev
            : { width: rect.width, height: rect.height }
        );
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const mountedIndices = useMemo(() => {
    if (works.length === 0) return [];
    if (!neighborsReady) return [currentIndex];
    return computeActiveWindowIndices(currentIndex, works.length, 1);
  }, [currentIndex, works.length, neighborsReady]);

  const handleFrameClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const clickRatio = (event.clientX - rect.left) / rect.width;
      if (clickRatio < 0.36) {
        onPrev();
      } else {
        onNext();
      }
    },
    [onNext, onPrev]
  );

  const total = works.length;

  return (
    <div
      ref={stageRef}
      data-testid="gallery-stage"
      data-category={categoryKey}
      data-dominant-index={currentIndex}
      data-mounted-images={mountedIndices.length}
      className="relative flex h-full w-full items-center justify-center overflow-hidden select-none"
    >
      {mountedIndices.map((index) => {
        const work = works[index];
        if (!work) return null;

        const isActive = index === currentIndex;
        let offsetSign: -1 | 0 | 1 = 0;
        if (!isActive && total > 1) {
          const isNext = (currentIndex + 1) % total === index;
          const isPrev = (currentIndex - 1 + total) % total === index;
          if (isNext && !isPrev) offsetSign = 1;
          else if (isPrev && !isNext) offsetSign = -1;
          else offsetSign = direction;
        }

        const dims =
          stageSize.width > 0 && stageSize.height > 0
            ? computeFrameDimensions(
                stageSize.height,
                stageSize.width,
                work.aspectRatio
              )
            : { width: 0, height: 0 };

        return (
          <SlideItem
            key={work.id}
            work={work}
            isActive={isActive}
            offsetSign={offsetSign}
            width={dims.width}
            height={dims.height}
            dragOffsetPx={dragOffsetPx}
            isDragging={isDragging}
            onActiveLoaded={handleActiveLoaded}
            onFrameClick={handleFrameClick}
          />
        );
      })}
    </div>
  );
}
