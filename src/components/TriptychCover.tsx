import { useEffect, useMemo, useState } from 'react';
import {
  getWorksByCategory,
  type PhotoWork,
  type PortfolioCategoryId,
} from '../data/portfolio';
import { preloadCategoryWorks } from '../utils/preloadPortfolio';
import { computeCoverFrameSize } from '../utils/ribbonPhysics';

interface TriptychCoverProps {
  onSelectCategory: (category: PortfolioCategoryId) => void;
  chosenCategory: PortfolioCategoryId | null;
}

interface TriptychSliceSpec {
  category: PortfolioCategoryId;
  label: string;
  preferredKey: string;
  slotClass: string;
  count: number;
  work: PhotoWork | undefined;
}

const COVER_KEYS: Record<PortfolioCategoryId, string> = {
  'close-focus':
    'close-focus/08-macro-botanical-photography-calendula-blossom-fine-art-axxxkxxxa',
  outdoor:
    'outdoor/02-black-and-white-street-photography-overhead-pedestrians-axxxkxxxa',
  fantasy:
    'fantasy/01-surreal-fine-art-photography-stone-chalice-egg-yolk-karina-aleksandrova',
};

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

export function TriptychCover({
  onSelectCategory,
  chosenCategory,
}: TriptychCoverProps) {
  const [viewport, setViewport] = useState(readViewportSize);

  useEffect(() => {
    const onResize = () => setViewport(readViewportSize());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const frameSize = useMemo(
    () => computeCoverFrameSize(viewport.width, viewport.height),
    [viewport.width, viewport.height]
  );

  const slices = useMemo<TriptychSliceSpec[]>(() => {
    const specs: Array<{
      category: PortfolioCategoryId;
      label: string;
      slotClass: string;
    }> = [
      { category: 'close-focus', label: 'CLOSE FOCUS', slotClass: 'triptych-slice--1' },
      { category: 'outdoor', label: 'OUTDOOR', slotClass: 'triptych-slice--2' },
      { category: 'fantasy', label: 'FANTASY', slotClass: 'triptych-slice--3' },
    ];

    return specs.map((spec) => {
      const works = getWorksByCategory(spec.category);
      const preferredKey = COVER_KEYS[spec.category];
      const work = works.find((w) => w.key === preferredKey) ?? works[0];
      return {
        ...spec,
        preferredKey,
        count: works.length,
        work,
      };
    });
  }, []);

  return (
    <section
      aria-label="Portfolio series cover"
      data-testid="triptych-cover"
      className="flex w-full flex-col items-center justify-center"
    >
      <div
        data-testid="triptych-frame"
        className="triptych-frame relative overflow-hidden bg-[#1D1A18]"
        style={{
          width: `${frameSize.width}px`,
          height: `${frameSize.height}px`,
        }}
      >
        {slices.map((slice) => {
          const work = slice.work;
          const isChosen = chosenCategory === slice.category;

          return (
            <button
              key={slice.category}
              type="button"
              onClick={() => onSelectCategory(slice.category)}
              onPointerEnter={() => preloadCategoryWorks(slice.category)}
              onFocus={() => preloadCategoryWorks(slice.category)}
              aria-label={`Open ${slice.label} series`}
              data-category={slice.category}
              data-chosen={isChosen ? 'true' : 'false'}
              data-testid={`triptych-slice-${slice.category}`}
              className={`triptych-slice ${slice.slotClass}`}
              style={
                work
                  ? {
                      backgroundImage: `url("${work.lqip}")`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }
                  : undefined
              }
            >
              {work && (
                <picture className="pointer-events-none block h-full w-full">
                  <source
                    type="image/avif"
                    srcSet={work.avifSrcSet}
                    sizes="(max-width: 767px) 48vw, 480px"
                  />
                  <source
                    type="image/webp"
                    srcSet={work.webpSrcSet}
                    sizes="(max-width: 767px) 48vw, 480px"
                  />
                  <img
                    src={work.src}
                    alt={work.alt}
                    width={work.width}
                    height={work.height}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    draggable={false}
                    className="triptych-slice-photo"
                  />
                </picture>
              )}

              <span aria-hidden="true" className="triptych-slice-scrim" />

              <span className="triptych-slice-label">
                <span className="triptych-slice-title">{slice.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
