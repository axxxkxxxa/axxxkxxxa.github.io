import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryBar } from './components/CategoryBar';
import { FilmFrameCounter } from './components/FilmFrameCounter';
import { InfoView } from './components/InfoView';
import { RibbonGalleryStage } from './components/RibbonGalleryStage';
import { TopBar, type ActiveView } from './components/TopBar';
import { TriptychCover } from './components/TriptychCover';
import {
  getWorksByCategory,
  type PortfolioCategoryId,
} from './data/portfolio';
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
import {
  preloadAllPortfolioWorks,
  preloadCategoryWorks,
} from './utils/preloadPortfolio';
import {
  computeFilmCounterWheelOffsets,
  FILM_COUNTER_DIGIT_HEIGHT_PX,
} from './utils/ribbonPhysics';

type TransitionPhase =
  | 'idle'
  | 'cover-entering'
  | 'cover-to-ribbon'
  | 'ribbon-to-cover'
  | 'cover-to-info'
  | 'info-to-cover'
  | 'switching-category';

export default function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parsePortfolioRoute(window.location.pathname)
        : {
            activeView: 'cover' as ActiveView,
            category: 'close-focus' as PortfolioCategoryId,
          },
    []
  );

  const [activeView, setActiveView] = useState<ActiveView>(initialRoute.activeView);
  const [selectedCategory, setSelectedCategory] = useState<PortfolioCategoryId>(
    initialRoute.category
  );
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [transitionPhase, setTransitionPhase] = useState<TransitionPhase>(
    initialRoute.activeView === 'cover' ? 'cover-entering' : 'idle'
  );
  const [chosenSlice, setChosenSlice] = useState<PortfolioCategoryId | null>(null);
  const [coverRevealed, setCoverRevealed] = useState<boolean>(
    initialRoute.activeView !== 'cover'
  );

  const tensReelRef = useRef<HTMLDivElement | null>(null);
  const unitsReelRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const revealRafsRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    for (const rafId of revealRafsRef.current) {
      window.cancelAnimationFrame(rafId);
    }
    revealRafsRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // Trigger the optical focus-in only once all 3 cover photographs are decoded
  const handleCoverReady = useCallback(() => {
    setCoverRevealed(true);
    const raf1 = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(() => {
        setTransitionPhase((prev) => (prev === 'cover-entering' ? 'idle' : prev));
      });
      revealRafsRef.current.push(raf2);
    });
    revealRafsRef.current.push(raf1);
  }, []);

  const activeWorks = useMemo(
    () => getWorksByCategory(selectedCategory),
    [selectedCategory]
  );

  const activeWork = activeWorks[currentIndex] ?? activeWorks[0];

  const syncBrowserUrl = useCallback(
    (nextState: { activeView: ActiveView; category: PortfolioCategoryId }) => {
      if (typeof window === 'undefined') return;
      const targetPath = buildPortfolioPath(nextState);
      try {
        if (window.location.pathname !== targetPath) {
          window.history.pushState(nextState, '', targetPath);
        }
      } catch {
        // Ignore restricted history API contexts
      }
    },
    []
  );

  // Deferred GA4 initialization (load + 2.5s or first user interaction)
  useEffect(() => {
    initAnalytics(GA_MEASUREMENT_ID);
  }, []);

  // Silently warm Cormorant Garamond from local /fonts/*.woff2 so opening Info never flashes fallback serifs
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts?.load) return;
    void document.fonts.load('400 18px "Cormorant Garamond"');
    void document.fonts.load('italic 400 16px "Cormorant Garamond"');
  }, []);

  // Quietly warm all portfolio AVIF/WebP images AFTER the cover entrance settles
  // so background network/decode work never competes with the initial focus-in
  useEffect(() => {
    if (!coverRevealed) return;
    const delayMs = initialRoute.activeView === 'cover' ? 850 : 350;
    const timer = window.setTimeout(() => {
      preloadAllPortfolioWorks(selectedCategory);
    }, delayMs);
    return () => window.clearTimeout(timer);
    // Run once after initial cover reveal settles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverRevealed]);

  const routeSeoMeta = useMemo(
    () => resolveRouteSeoMetadata({ activeView, category: selectedCategory }),
    [activeView, selectedCategory]
  );

  useEffect(() => {
    applyRouteSeoMetadata(routeSeoMeta);
    trackPageView(routeSeoMeta.path, routeSeoMeta.title);
  }, [routeSeoMeta]);

  // Support browser Back / Forward navigation cleanly across cover, series, and info
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      clearTimers();
      setTransitionPhase('idle');
      setChosenSlice(null);

      const state = event.state as
        | { activeView?: ActiveView; category?: PortfolioCategoryId }
        | null;
      if (state?.activeView && state?.category) {
        setActiveView(state.activeView);
        setSelectedCategory(state.category);
        setCurrentIndex(0);
        return;
      }

      const parsed = parsePortfolioRoute(window.location.pathname);
      setActiveView(parsed.activeView);
      setSelectedCategory(parsed.category);
      setCurrentIndex(0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [clearTimers]);

  // Enter a series from the Triptych Cover with slow optical defocus -> crisp free-flow ribbon
  const handleEnterSeriesFromCover = useCallback(
    (category: PortfolioCategoryId) => {
      if (
        transitionPhase !== 'idle' &&
        transitionPhase !== 'cover-entering' &&
        transitionPhase !== 'ribbon-to-cover' &&
        transitionPhase !== 'info-to-cover'
      ) {
        return;
      }
      clearTimers();
      preloadCategoryWorks(category);

      setChosenSlice(category);
      setSelectedCategory(category);
      setCurrentIndex(0);
      setTransitionPhase('cover-to-ribbon');
      syncBrowserUrl({ activeView: 'gallery', category });
      trackPortfolioEvent('select_category', { category });

      // Slow optical defocus of triptych, then reveal ribbon focusing into sharpness
      const t1 = window.setTimeout(() => {
        setActiveView('gallery');
        const t2 = window.setTimeout(() => {
          setTransitionPhase('idle');
          setChosenSlice(null);
        }, 60);
        timersRef.current.push(t2);
      }, 420);
      timersRef.current.push(t1);
    },
    [transitionPhase, clearTimers, syncBrowserUrl]
  );

  // Switch between Close Focus / Outdoor / Fantasy while inside the ribbon
  const handleSelectCategory = useCallback(
    (nextCategory: PortfolioCategoryId) => {
      if (nextCategory === selectedCategory && activeView === 'gallery') return;
      clearTimers();
      preloadCategoryWorks(nextCategory);

      setTransitionPhase('switching-category');
      syncBrowserUrl({ activeView: 'gallery', category: nextCategory });
      trackPortfolioEvent('select_category', { category: nextCategory });

      const t1 = window.setTimeout(() => {
        setSelectedCategory(nextCategory);
        setCurrentIndex(0);
        setActiveView('gallery');
        const t2 = window.setTimeout(() => {
          setTransitionPhase('idle');
        }, 40);
        timersRef.current.push(t2);
      }, 220);
      timersRef.current.push(t1);
    },
    [selectedCategory, activeView, clearTimers, syncBrowserUrl]
  );

  // Return smoothly to the 3-segment Triptych Cover via slow optical defocus (from both Gallery and Info)
  const handleReturnToCover = useCallback(() => {
    clearTimers();
    if (activeView === 'cover') return;

    const exitPhase: TransitionPhase =
      activeView === 'info' ? 'info-to-cover' : 'ribbon-to-cover';

    setTransitionPhase(exitPhase);
    syncBrowserUrl({ activeView: 'cover', category: selectedCategory });

    const t1 = window.setTimeout(() => {
      setActiveView('cover');
      setCurrentIndex(0);
      const t2 = window.setTimeout(() => {
        setTransitionPhase('idle');
      }, 50);
      timersRef.current.push(t2);
    }, 340);
    timersRef.current.push(t1);
  }, [activeView, selectedCategory, clearTimers, syncBrowserUrl]);

  // Enter Info with the same optical defocus transition and immersive EXIT header as the gallery
  const handleToggleInfo = useCallback(() => {
    clearTimers();
    if (activeView === 'info') {
      handleReturnToCover();
      return;
    }

    setTransitionPhase('cover-to-info');
    syncBrowserUrl({ activeView: 'info', category: selectedCategory });
    trackPortfolioEvent('open_info');

    const t1 = window.setTimeout(() => {
      setActiveView('info');
      const t2 = window.setTimeout(() => {
        setTransitionPhase('idle');
      }, 50);
      timersRef.current.push(t2);
    }, 340);
    timersRef.current.push(t1);
  }, [activeView, clearTimers, handleReturnToCover, selectedCategory, syncBrowserUrl]);

  const handleProjectsClick = useCallback(() => {
    trackPortfolioEvent('click_dialogue_telegram');
  }, []);

  const handleContinuousFrameChange = useCallback((floatIndex: number) => {
    const { tensOffsetPx, unitsOffsetPx } = computeFilmCounterWheelOffsets(
      floatIndex,
      FILM_COUNTER_DIGIT_HEIGHT_PX
    );
    if (tensReelRef.current) {
      tensReelRef.current.style.transform = `translate3d(0, ${tensOffsetPx}px, 0)`;
    }
    if (unitsReelRef.current) {
      unitsReelRef.current.style.transform = `translate3d(0, ${unitsOffsetPx}px, 0)`;
    }
  }, []);

  // Escape exits both Info and series ribbon smoothly back to the Triptych Cover
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== 'Escape') return;

      if (activeView === 'info' || activeView === 'gallery') {
        event.preventDefault();
        handleReturnToCover();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView, handleReturnToCover]);

  // Track artwork views after visitor settles on a photograph for 1.2s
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

  const coverOpticalClass =
    transitionPhase === 'cover-entering'
      ? 'optical-layer optical-layer--cover-entering'
      : transitionPhase === 'cover-to-ribbon' ||
          transitionPhase === 'ribbon-to-cover' ||
          transitionPhase === 'cover-to-info' ||
          transitionPhase === 'info-to-cover'
        ? 'optical-layer optical-layer--cover-defocus'
        : 'optical-layer optical-layer--cover-active';

  const ribbonOpticalClass =
    transitionPhase === 'cover-to-ribbon' || transitionPhase === 'ribbon-to-cover'
      ? 'optical-layer optical-layer--ribbon-entering'
      : transitionPhase === 'switching-category'
        ? 'optical-layer optical-layer--ribbon-switching'
        : 'optical-layer optical-layer--ribbon-active';

  const infoOpticalClass =
    transitionPhase === 'cover-to-info' || transitionPhase === 'info-to-cover'
      ? 'optical-layer optical-layer--info-entering'
      : 'optical-layer optical-layer--info-active';

  const isImmersiveExitMode =
    (activeView === 'gallery' && transitionPhase !== 'ribbon-to-cover') ||
    (activeView === 'info' && transitionPhase !== 'info-to-cover') ||
    transitionPhase === 'cover-to-ribbon' ||
    transitionPhase === 'cover-to-info';

  return (
    <div
      data-testid="portfolio-viewport"
      data-view={activeView}
      className="fixed inset-0 z-10 flex flex-col overflow-hidden bg-[#F7F4EF] text-[#2B2522]"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <TopBar
        activeView={activeView}
        isImmersiveGallery={isImmersiveExitMode}
        onToggleInfo={handleToggleInfo}
        onBrandClick={handleReturnToCover}
        onExitGallery={handleReturnToCover}
        onProjectsClick={handleProjectsClick}
      />

      <main
        className={`relative z-10 flex w-full flex-1 flex-col items-center ${
          activeView === 'info'
            ? 'justify-start overflow-y-auto overscroll-contain px-5 pb-4 sm:px-9 sm:pb-6 lg:px-14'
            : 'justify-center overflow-hidden pb-4 sm:pb-6'
        }`}
      >
        <h1 className="sr-only">{routeSeoMeta.heading}</h1>

        {activeView === 'cover' && (
          <div className={`flex w-full flex-col items-center justify-center px-5 sm:px-9 lg:px-14 ${coverOpticalClass}`}>
            <TriptychCover
              onSelectCategory={handleEnterSeriesFromCover}
              chosenCategory={chosenSlice}
              onReady={handleCoverReady}
            />
          </div>
        )}

        {activeView === 'gallery' && (
          <div className={`flex w-full flex-col items-center ${ribbonOpticalClass}`}>
            {/* Strictly fixed-height category bar above the horizontal ribbon */}
            <div className="mb-3 flex h-[36px] w-full shrink-0 items-center justify-center px-5 sm:mb-4">
              <CategoryBar
                activeCategory={selectedCategory}
                onSelectCategory={handleSelectCategory}
              />
            </div>

            {/* Full-width free-momentum horizontal ribbon stage matching single-photo height */}
            <div className="relative h-[50dvh] min-h-[260px] max-h-[540px] w-full shrink-0 sm:h-[55dvh] lg:h-[57dvh]">
              {activeWorks.length > 0 && (
                <RibbonGalleryStage
                  works={activeWorks}
                  categoryKey={selectedCategory}
                  isActive={activeView === 'gallery' && transitionPhase === 'idle'}
                  onActiveIndexChange={setCurrentIndex}
                  onContinuousFrameChange={handleContinuousFrameChange}
                />
              )}
            </div>

            {/* Centered editorial caption + minimalist scroll-coupled analog film frame counter */}
            <div
              data-testid="photo-caption"
              className="mt-4 flex h-[78px] w-full max-w-[640px] shrink-0 flex-col items-center justify-start px-5 text-center sm:mt-5 sm:h-[74px]"
            >
              <div className="flex min-h-[38px] flex-col items-center">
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
                      <span className="font-editorial mt-0.5 line-clamp-1 text-[14px] italic leading-[1.35] text-[#5C534D] sm:text-[15.5px]">
                        {captionSubtitleLine}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <FilmFrameCounter
                key={selectedCategory}
                totalFrames={activeWorks.length}
                activeIndex={currentIndex}
                tensReelRef={tensReelRef}
                unitsReelRef={unitsReelRef}
              />
            </div>
          </div>
        )}

        {activeView === 'info' && (
          <div className={`relative flex min-h-full w-full max-w-[920px] flex-col items-center ${infoOpticalClass}`}>
            <InfoView key="info-mode" />
          </div>
        )}
      </main>
    </div>
  );
}
