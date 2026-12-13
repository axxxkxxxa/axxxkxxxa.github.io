import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryBar } from './components/CategoryBar';
import { GalleryStage } from './components/GalleryStage';
import { InfoView } from './components/InfoView';
import { TopBar, type ActiveView } from './components/TopBar';
import {
  getWorksByCategory,
  type PortfolioCategoryId,
} from './data/portfolio';
import {
  createTrackpadWheelController,
  evaluateHorizontalSwipe,
  wrapIndex,
  type GalleryDirection,
} from './utils/galleryNavigation';
import {
  DEFAULT_PAPER_PALETTE,
  type AmbientPaperPalette,
} from './utils/ambientPaperTone';
import {
  applyRouteSeoMetadata,
  buildPortfolioPath,
  parsePortfolioRoute,
  resolveRouteSeoMetadata,
} from './utils/seoRouting';
import { GA_MEASUREMENT_ID } from './config/analytics';
import {
  initAnalytics,
  trackPageView,
  trackPortfolioEvent,
} from './utils/analytics';

interface TouchTracker {
  startX: number;
  startY: number;
  startTime: number;
  lastX: number;
  lastY: number;
  isHorizontalLocked: boolean;
}

export default function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parsePortfolioRoute(window.location.pathname)
        : {
            activeView: 'gallery' as ActiveView,
            category: 'close-focus' as PortfolioCategoryId,
          },
    []
  );

  const [activeView, setActiveView] = useState<ActiveView>(initialRoute.activeView);
  const [selectedCategory, setSelectedCategory] = useState<PortfolioCategoryId>(
    initialRoute.category
  );
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [direction, setDirection] = useState<GalleryDirection>(1);
  const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const wheelControllerRef = useRef(
    createTrackpadWheelController({
      threshold: 42,
      cooldownMs: 380,
      gestureGapMs: 145,
      reaccelerationRatio: 1.65,
    })
  );
  const touchRef = useRef<TouchTracker | null>(null);

  const activeWorks = useMemo(
    () => getWorksByCategory(selectedCategory),
    [selectedCategory]
  );

  const activeWork = activeWorks[currentIndex] ?? activeWorks[0];

  // Static build-time precomputed archival wall mood (zero runtime <canvas> or rAF loops)
  const ambientPalette: AmbientPaperPalette =
    activeView === 'gallery' && activeWork
      ? activeWork.palette
      : DEFAULT_PAPER_PALETTE;

  // Dual-layer aura buffer for gentle GPU opacity crossfade between photo moods
  const [auraLayers, setAuraLayers] = useState<
    [AmbientPaperPalette, AmbientPaperPalette]
  >([ambientPalette, ambientPalette]);
  const [activeAuraLayer, setActiveAuraLayer] = useState<0 | 1>(0);
  const auraSlotRef = useRef<0 | 1>(0);
  const lastPaperHexRef = useRef<string>(ambientPalette.paperHex);

  useEffect(() => {
    if (ambientPalette.paperHex === lastPaperHexRef.current) return;
    lastPaperHexRef.current = ambientPalette.paperHex;
    const nextSlot: 0 | 1 = auraSlotRef.current === 0 ? 1 : 0;
    auraSlotRef.current = nextSlot;
    setAuraLayers((layers) =>
      nextSlot === 0 ? [ambientPalette, layers[1]] : [layers[0], ambientPalette]
    );
    setActiveAuraLayer(nextSlot);
  }, [ambientPalette]);

  // Apply paper background via CSS variable (smooth CSS transition: 650ms ease)
  // and update existing <meta name="theme-color"> ONCE after 350ms settle (no DOM removal/re-insertion)
  useEffect(() => {
    document.documentElement.style.setProperty('--bg-canvas', ambientPalette.paperHex);

    const metaTimer = window.setTimeout(() => {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
      }
      if (meta.getAttribute('content') !== ambientPalette.paperHex) {
        meta.setAttribute('content', ambientPalette.paperHex);
      }
    }, 350);

    return () => window.clearTimeout(metaTimer);
  }, [ambientPalette.paperHex]);

  const syncBrowserUrl = useCallback(
    (nextState: { activeView: ActiveView; category: PortfolioCategoryId }) => {
      if (typeof window === 'undefined') return;
      const targetPath = buildPortfolioPath(nextState);
      if (window.location.pathname !== targetPath) {
        try {
          window.history.pushState(nextState, '', targetPath);
        } catch {
          // Ignore restricted history API contexts
        }
      }
    },
    []
  );

  // Normalize legacy `/close-focus` path onto canonical `/` without adding a duplicate history entry
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const cleaned = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    if (cleaned === '/close-focus') {
      try {
        window.history.replaceState(
          { activeView: 'gallery', category: 'close-focus' },
          '',
          '/'
        );
      } catch {
        // Ignore restricted history API contexts
      }
    }
  }, []);

  // Deferred GA4 initialization (load + 2.5s or first user interaction)
  useEffect(() => {
    initAnalytics(GA_MEASUREMENT_ID);
  }, []);

  // Silently warm upright Cormorant Garamond (used in /info) from local /fonts/*.woff2
  // so opening Info never flashes fallback system serif fonts
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts?.load) return;
    void document.fonts.load('400 18px "Cormorant Garamond"');
    void document.fonts.load('italic 400 16px "Cormorant Garamond"');
  }, []);

  const routeSeoMeta = useMemo(
    () => resolveRouteSeoMetadata({ activeView, category: selectedCategory }),
    [activeView, selectedCategory]
  );

  useEffect(() => {
    applyRouteSeoMetadata(routeSeoMeta);
    trackPageView(routeSeoMeta.path, routeSeoMeta.title);
  }, [routeSeoMeta]);

  // Support browser Back / Forward navigation across /, /outdoor, /fantasy, /info
  useEffect(() => {
    const onPopState = () => {
      const parsed = parsePortfolioRoute(window.location.pathname);
      setActiveView(parsed.activeView);
      if (parsed.category !== selectedCategory) {
        wheelControllerRef.current.reset();
        setSelectedCategory(parsed.category);
        setCurrentIndex(0);
        setDirection(1);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [selectedCategory]);

  const stepSlide = useCallback(
    (delta: GalleryDirection) => {
      if (activeWorks.length <= 1) return;
      setDirection(delta);
      setCurrentIndex((prev) => wrapIndex(prev, delta, activeWorks.length));
    },
    [activeWorks.length]
  );

  const handleNext = useCallback(() => stepSlide(1), [stepSlide]);
  const handlePrev = useCallback(() => stepSlide(-1), [stepSlide]);

  const handleSelectCategory = useCallback(
    (nextCategory: PortfolioCategoryId) => {
      if (nextCategory === selectedCategory && activeView === 'gallery') return;
      wheelControllerRef.current.reset();
      setSelectedCategory(nextCategory);
      setActiveView('gallery');
      setCurrentIndex(0);
      setDirection(1);
      syncBrowserUrl({ activeView: 'gallery', category: nextCategory });
      trackPortfolioEvent('select_category', { category: nextCategory });
    },
    [selectedCategory, activeView, syncBrowserUrl]
  );

  const handleToggleInfo = useCallback(() => {
    setActiveView((prev) => {
      if (prev === 'gallery') {
        syncBrowserUrl({ activeView: 'info', category: selectedCategory });
        trackPortfolioEvent('open_info');
        return 'info';
      }
      syncBrowserUrl({ activeView: 'gallery', category: selectedCategory });
      return 'gallery';
    });
  }, [selectedCategory, syncBrowserUrl]);

  const handleBrandClick = useCallback(() => {
    setActiveView('gallery');
    syncBrowserUrl({ activeView: 'gallery', category: selectedCategory });
  }, [selectedCategory, syncBrowserUrl]);

  const handleProjectsClick = useCallback(() => {
    trackPortfolioEvent('click_dialogue_telegram');
  }, []);

  // MacBook trackpad & discrete mouse wheel -> crisp single-step navigation with inertia guard
  useEffect(() => {
    if (activeView !== 'gallery' || activeWorks.length <= 1) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const dir = wheelControllerRef.current.handleWheel({
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        deltaMode: event.deltaMode,
        timestamp: performance.now(),
      });
      if (dir !== 0) {
        stepSlide(dir);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [activeView, activeWorks.length, stepSlide]);

  // Keyboard accessibility: arrows glide through current category, Escape exits Info
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Escape' && activeView === 'info') {
        event.preventDefault();
        setActiveView('gallery');
        syncBrowserUrl({ activeView: 'gallery', category: selectedCategory });
        return;
      }

      if (activeView !== 'gallery' || activeWorks.length <= 1) {
        return;
      }

      if (
        event.key === 'ArrowRight' ||
        event.key === 'ArrowDown' ||
        event.key === 'PageDown'
      ) {
        event.preventDefault();
        stepSlide(1);
      } else if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowUp' ||
        event.key === 'PageUp'
      ) {
        event.preventDefault();
        stepSlide(-1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, activeWorks.length, selectedCategory, syncBrowserUrl, stepSlide]);

  // Mobile horizontal touch swipe with subtle GPU-only drag feedback
  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    if (activeView !== 'gallery' || activeWorks.length <= 1 || event.touches.length !== 1) {
      return;
    }
    const touch = event.touches[0];
    touchRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
      lastX: touch.clientX,
      lastY: touch.clientY,
      isHorizontalLocked: false,
    };
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLElement>) => {
    if (activeView !== 'gallery' || !touchRef.current || event.touches.length !== 1) {
      return;
    }

    const touch = event.touches[0];
    const dx = touch.clientX - touchRef.current.startX;
    const dy = touch.clientY - touchRef.current.startY;
    touchRef.current.lastX = touch.clientX;
    touchRef.current.lastY = touch.clientY;

    if (!touchRef.current.isHorizontalLocked) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        touchRef.current.isHorizontalLocked = true;
        setIsDragging(true);
      } else if (Math.abs(dy) > 18) {
        touchRef.current = null;
        return;
      }
    }

    if (touchRef.current?.isHorizontalLocked) {
      const clamped = Math.max(-140, Math.min(140, dx));
      setDragOffsetPx(clamped);
    }
  };

  const handleTouchEnd = () => {
    const tracker = touchRef.current;
    touchRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);

    if (activeView !== 'gallery' || !tracker) return;

    const result = evaluateHorizontalSwipe(
      tracker.startX,
      tracker.startY,
      tracker.lastX,
      tracker.lastY,
      performance.now() - tracker.startTime
    );
    if (result.direction !== 0) {
      stepSlide(result.direction);
    }
  };

  // Track artwork views after visitor settles for 1.2s
  useEffect(() => {
    if (activeView !== 'gallery' || !activeWork) return;
    const viewTimer = window.setTimeout(() => {
      trackPortfolioEvent('view_artwork', {
        artwork_title: activeWork.title || activeWork.orderKey,
        category: selectedCategory,
        frame_index: currentIndex + 1,
      });
    }, 1200);
    return () => window.clearTimeout(viewTimer);
  }, [activeView, activeWork, selectedCategory, currentIndex]);

  const captionSubtitleLine = activeWork
    ? [
        activeWork.subtitle,
        [activeWork.location, activeWork.year].filter(Boolean).join(', '),
      ]
        .filter(Boolean)
        .join(' — ')
    : '';

  return (
    <>
      {/* Full-bleed CSS-transitioned chameleon canvas extending past iOS Safari bars */}
      <div
        aria-hidden="true"
        className="paper-backdrop pointer-events-none fixed -inset-x-6 -top-[160px] -bottom-[160px] z-0"
        style={{ backgroundColor: ambientPalette.paperHex }}
      />

      {/* Edge-safe ambient daylight aura (pure CSS opacity transition) */}
      {auraLayers.map((layer, idx) => {
        const isLayerActive = activeAuraLayer === idx;
        return (
          <div
            key={idx}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-[900ms] ease-out"
            style={{
              opacity: isLayerActive ? layer.auraOpacity : 0,
              backgroundImage: `radial-gradient(ellipse 76% 56% at 50% 50%, rgba(${layer.auraRgb}, 0.72) 0%, rgba(${layer.auraRgb}, 0.2) 42%, rgba(${layer.auraRgb}, 0) 68%)`,
            }}
          />
        );
      })}

      <div
        data-testid="portfolio-viewport"
        data-view={activeView}
        data-ambient-bg={ambientPalette.paperHex}
        data-ambient-mood={ambientPalette.mood}
        className="fixed inset-0 z-10 flex flex-col overflow-hidden bg-transparent text-[#2B2522]"
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <TopBar
          activeView={activeView}
          onToggleInfo={handleToggleInfo}
          onBrandClick={handleBrandClick}
          onProjectsClick={handleProjectsClick}
        />

        {/* Centered exhibition axis with strictly locked heights (CLS = 0) */}
        <main
          className={`relative z-10 flex w-full flex-1 flex-col items-center px-5 pb-4 sm:px-9 sm:pb-6 lg:px-14 ${
            activeView === 'gallery'
              ? 'justify-center overflow-hidden touch-none'
              : 'justify-start overflow-y-auto overscroll-contain'
          }`}
        >
          <h1 className="sr-only">{routeSeoMeta.heading}</h1>
          {activeView === 'gallery' ? (
            <div className="animate-stage-fade-in flex w-full max-w-[1200px] flex-col items-center">
              {/* Strictly fixed-height category bar above the photograph */}
              <div className="mb-3 flex h-[36px] w-full shrink-0 items-center justify-center sm:mb-4">
                <CategoryBar
                  activeCategory={selectedCategory}
                  onSelectCategory={handleSelectCategory}
                />
              </div>

              {/* Strictly fixed-height central exhibition stage (zero geometry shifts) */}
              <div
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onTouchCancel={handleTouchEnd}
                className="relative h-[50dvh] min-h-[260px] max-h-[560px] w-full shrink-0 sm:h-[55dvh] lg:h-[58dvh]"
              >
                {activeWorks.length > 0 && (
                  <GalleryStage
                    key={selectedCategory}
                    works={activeWorks}
                    categoryKey={selectedCategory}
                    currentIndex={currentIndex}
                    direction={direction}
                    dragOffsetPx={dragOffsetPx}
                    isDragging={isDragging}
                    onNext={handleNext}
                    onPrev={handlePrev}
                  />
                )}
              </div>

              {/* Strictly fixed-height centered caption beneath the photograph (CLS = 0) */}
              <div
                data-testid="photo-caption"
                className="mt-4 flex h-[62px] w-full max-w-[640px] shrink-0 flex-col items-center justify-start overflow-hidden text-center sm:mt-5 sm:h-[48px]"
              >
                {activeWork && (activeWork.title || captionSubtitleLine) && (
                  <div
                    key={activeWork.id}
                    className="animate-caption-fade-in flex flex-col items-center"
                  >
                    {activeWork.title && (
                      <span className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-[#2B2522]">
                        {activeWork.title}
                      </span>
                    )}
                    {captionSubtitleLine && (
                      <span className="font-editorial mt-0.5 line-clamp-2 text-[14px] italic leading-[1.35] text-[#5C534D] sm:text-[15.5px]">
                        {captionSubtitleLine}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="relative flex min-h-full w-full max-w-[920px] flex-col items-center">
              <InfoView key="info-mode" />
            </div>
          )}
        </main>
      </div>
    </>
  );
}
