import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryBar } from './components/CategoryBar';
import { GalleryStage } from './components/GalleryStage';
import { InfoView } from './components/InfoView';
import { PreloaderOverlay } from './components/PreloaderOverlay';
import { TopBar, type ActiveView } from './components/TopBar';
import {
  AUTHOR_PROFILE,
  PORTFOLIO_CATEGORIES,
  getWorksByCategory,
  type PortfolioCategoryId,
} from './data/portfolio';
import { createContinuousScrollEngine } from './utils/galleryScrollPhysics';
import {
  DEFAULT_PAPER_PALETTE,
  sampleAmbientToneFromUrl,
  type AmbientPaperPalette,
} from './utils/ambientPaperTone';
import {
  ensureImageDecoded,
  getDecodedImageCount,
  preloadAllPortfolioAssets,
} from './utils/assetPreloader';
import { computeActiveWindowIndices } from './utils/galleryImageWindow';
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

interface TouchDragTracker {
  startX: number;
  startY: number;
  lastX: number;
  lastTime: number;
  velocityPxPerMs: number;
  isHorizontalLocked: boolean;
}

export default function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parsePortfolioRoute(window.location.pathname)
        : { activeView: 'gallery' as ActiveView, category: 'close-focus' as PortfolioCategoryId },
    []
  );
  const [activeView, setActiveView] = useState<ActiveView>(initialRoute.activeView);
  const [selectedCategory, setSelectedCategory] = useState<PortfolioCategoryId>(
    initialRoute.category
  );
  const [displayedCategory, setDisplayedCategory] = useState<PortfolioCategoryId>(
    initialRoute.category
  );
  const [isCategoryFading, setIsCategoryFading] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [warmCategoryCovers, setWarmCategoryCovers] = useState<boolean>(false);
  const skipIntroOnBoot = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return true;
      return window.sessionStorage.getItem('axxxkxxxa_intro_seen') === '1';
    } catch {
      return false;
    }
  }, []);
  const [preloadPhase, setPreloadPhase] = useState<
    'loading' | 'flying' | 'ready'
  >(skipIntroOnBoot ? 'ready' : 'loading');
  const [preloadProgress, setPreloadProgress] = useState<number>(0);
  const [isAssetsReady, setIsAssetsReady] = useState<boolean>(false);
  const [decodedAssetsCount, setDecodedAssetsCount] = useState<number>(0);

  const [ambientPalette, setAmbientPalette] = useState<AmbientPaperPalette>(
    DEFAULT_PAPER_PALETTE
  );
  // Dual-layer aura buffer for silky GPU opacity cross-dissolve between photo moods
  const [auraLayers, setAuraLayers] = useState<
    [AmbientPaperPalette, AmbientPaperPalette]
  >([DEFAULT_PAPER_PALETTE, DEFAULT_PAPER_PALETTE]);
  const [activeAuraLayer, setActiveAuraLayer] = useState<0 | 1>(0);

  const engineRef = useRef(
    createContinuousScrollEngine({
      wheelSpanPx: 340,
      lerpFactor: 0.11,
      snapDelayMs: 135,
      commitThreshold: 0.18,
    })
  );
  const categoryTimerRef = useRef<number | null>(null);
  const categorySwitchSeqRef = useRef<number>(0);
  const touchRef = useRef<TouchDragTracker | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const brandTargetRef = useRef<HTMLSpanElement | null>(null);
  const lastPaletteRef = useRef<AmbientPaperPalette>(DEFAULT_PAPER_PALETTE);
  const auraSlotRef = useRef<0 | 1>(0);

  // Pin only the 3 category lead covers (1 per series) so switching categories is 0ms even at 200+ photos
  const categoryCoverUrls = useMemo(
    () =>
      PORTFOLIO_CATEGORIES.map((c) => getWorksByCategory(c.id)[0]?.src).filter(
        (src): src is string => Boolean(src)
      ),
    []
  );

  // Lean initial preload: decodes logo + all 6 font weights + active hero frame (+ next frame)
  // so mobile 4G never downloads all 10-20 photos simultaneously during first paint.
  useEffect(() => {
    let cancelled = false;
    const initialWorks = getWorksByCategory(initialRoute.category);
    const bootPhotoUrls =
      initialRoute.activeView === 'info'
        ? []
        : [initialWorks[0]?.src, initialWorks[1]?.src].filter(
            (src): src is string => Boolean(src)
          );
    const pinnedBootUrls = initialWorks[0]?.src ? [initialWorks[0].src] : [];

    preloadAllPortfolioAssets({
      logoSrc: AUTHOR_PROFILE.logoSrc,
      photoUrls: bootPhotoUrls,
      pinnedUrls: pinnedBootUrls,
      onProgress: (ratio) => {
        if (!cancelled) setPreloadProgress(ratio);
      },
    }).then(() => {
      if (cancelled) return;
      setDecodedAssetsCount(getDecodedImageCount());
      setIsAssetsReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [initialRoute.activeView, initialRoute.category]);

  // Gently warm the 2 off-category lead covers after first paint so category switches stay 0ms in Safari
  useEffect(() => {
    if (preloadPhase !== 'ready') return;
    const timer = window.setTimeout(() => {
      setWarmCategoryCovers(true);
      for (const url of categoryCoverUrls) {
        void ensureImageDecoded(url, false, true);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [preloadPhase, categoryCoverUrls]);

  const getTargetLogoRect = useCallback(() => {
    return brandTargetRef.current?.getBoundingClientRect() ?? null;
  }, []);

  const handlePreloaderFlightStart = useCallback(() => {
    setPreloadPhase('flying');
  }, []);

  const handlePreloaderComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem('axxxkxxxa_intro_seen', '1');
    } catch {
      // Ignore private-mode storage restrictions
    }
    setPreloadPhase('ready');
  }, []);

  const activeWorks = useMemo(
    () => getWorksByCategory(displayedCategory),
    [displayedCategory]
  );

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

  // Initialize Google Analytics 4 once (safe no-op until GA_MEASUREMENT_ID is set)
  useEffect(() => {
    initAnalytics(GA_MEASUREMENT_ID);
  }, []);

  const routeSeoMeta = useMemo(
    () => resolveRouteSeoMetadata({ activeView, category: selectedCategory }),
    [activeView, selectedCategory]
  );

  // Keep <title>, description, OpenGraph, canonical URL, and GA4 SPA pageview synced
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
        engineRef.current.resetTo(0);
        setSelectedCategory(parsed.category);
        setDisplayedCategory(parsed.category);
        setCurrentIndex(0);
        setIsCategoryFading(false);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [selectedCategory]);

  // Decode-gated category cross-dissolve: fades out cleanly and reveals next series ONLY after
  // its lead photograph is 100% GPU-decoded (eliminates Safari blank-frame flashes at any scale)
  const handleSelectCategory = useCallback(
    (nextCategory: PortfolioCategoryId) => {
      if (nextCategory === selectedCategory && activeView === 'gallery') return;

      setSelectedCategory(nextCategory);
      setActiveView('gallery');
      syncBrowserUrl({ activeView: 'gallery', category: nextCategory });
      trackPortfolioEvent('select_category', { category: nextCategory });

      if (categoryTimerRef.current !== null) {
        window.clearTimeout(categoryTimerRef.current);
        categoryTimerRef.current = null;
      }

      const switchSeq = ++categorySwitchSeqRef.current;
      const nextWorks = getWorksByCategory(nextCategory);
      const nextLeadSrc = nextWorks[0]?.src;

      setIsCategoryFading(true);

      const fadeWait = new Promise<void>((resolve) => {
        categoryTimerRef.current = window.setTimeout(() => {
          categoryTimerRef.current = null;
          resolve();
        }, 230);
      });

      const leadDecode = nextLeadSrc
        ? Promise.race([
            ensureImageDecoded(nextLeadSrc, true, true),
            new Promise<boolean>((resolve) =>
              window.setTimeout(() => resolve(false), 1800)
            ),
          ])
        : Promise.resolve(true);

      // Silently warm immediate neighbors of the incoming category in parallel
      const neighborIndices = computeActiveWindowIndices(0, nextWorks.length, 2);
      for (const idx of neighborIndices) {
        if (idx !== 0 && nextWorks[idx]?.src) {
          void ensureImageDecoded(nextWorks[idx].src, false, false);
        }
      }

      Promise.all([fadeWait, leadDecode]).then(() => {
        if (categorySwitchSeqRef.current !== switchSeq) return;
        engineRef.current.resetTo(0);
        setDisplayedCategory(nextCategory);
        setCurrentIndex(0);
        setDecodedAssetsCount(getDecodedImageCount());
        // Reveal on next animation frame after DOM commits with sync-decoded cover
        window.requestAnimationFrame(() => {
          if (categorySwitchSeqRef.current !== switchSeq) return;
          setIsCategoryFading(false);
        });
      });
    },
    [selectedCategory, activeView, syncBrowserUrl]
  );

  // Silently keep immediate ±1 neighbors decoded as the viewer scrolls (lean on 4G, 0ms smooth)
  useEffect(() => {
    if (preloadPhase !== 'ready' || activeView !== 'gallery' || activeWorks.length <= 1) {
      return;
    }
    const indices = computeActiveWindowIndices(currentIndex, activeWorks.length, 1);
    for (const idx of indices) {
      const work = activeWorks[idx];
      if (work?.src) {
        void ensureImageDecoded(work.src, idx === currentIndex, idx === 0);
      }
    }
  }, [preloadPhase, activeView, activeWorks, currentIndex]);

  useEffect(() => {
    return () => {
      if (categoryTimerRef.current !== null) {
        window.clearTimeout(categoryTimerRef.current);
      }
    };
  }, []);

  const handleNext = useCallback(() => {
    if (isCategoryFading || activeWorks.length <= 1) return;
    engineRef.current.step(1, 'vertical');
  }, [isCategoryFading, activeWorks.length]);

  const handlePrev = useCallback(() => {
    if (isCategoryFading || activeWorks.length <= 1) return;
    engineRef.current.step(-1, 'vertical');
  }, [isCategoryFading, activeWorks.length]);

  const handleToggleInfo = useCallback(() => {
    setActiveView((prev) => {
      if (prev === 'gallery') {
        engineRef.current.snapImmediately();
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

  // Desktop MacBook trackpad & mouse wheel -> continuous silky virtual scroll
  useEffect(() => {
    if (
      preloadPhase !== 'ready' ||
      activeView !== 'gallery' ||
      isCategoryFading ||
      activeWorks.length <= 1
    ) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      engineRef.current.applyWheel(
        event.deltaX,
        event.deltaY,
        event.deltaMode,
        performance.now()
      );
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [preloadPhase, activeView, isCategoryFading, activeWorks.length]);

  // Keyboard accessibility: arrows glide through current category, Escape exits Info
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (preloadPhase !== 'ready') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Escape' && activeView === 'info') {
        event.preventDefault();
        setActiveView('gallery');
        syncBrowserUrl({ activeView: 'gallery', category: selectedCategory });
        return;
      }

      if (activeView !== 'gallery' || isCategoryFading || activeWorks.length <= 1) {
        return;
      }

      if (event.key === 'ArrowDown' || event.key === 'PageDown') {
        event.preventDefault();
        engineRef.current.step(1, 'vertical');
      } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
        event.preventDefault();
        engineRef.current.step(-1, 'vertical');
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        engineRef.current.step(1, 'horizontal');
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        engineRef.current.step(-1, 'horizontal');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    preloadPhase,
    activeView,
    isCategoryFading,
    activeWorks.length,
    selectedCategory,
    syncBrowserUrl,
  ]);

  // Mobile horizontal touch drag -> live thumb-driven half-to-whole curtain inside container
  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    if (
      preloadPhase !== 'ready' ||
      activeView !== 'gallery' ||
      isCategoryFading ||
      activeWorks.length <= 1 ||
      event.touches.length !== 1
    ) {
      return;
    }
    const touch = event.touches[0];
    touchRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      lastX: touch.clientX,
      lastTime: performance.now(),
      velocityPxPerMs: 0,
      isHorizontalLocked: false,
    };
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLElement>) => {
    if (
      activeView !== 'gallery' ||
      isCategoryFading ||
      !touchRef.current ||
      event.touches.length !== 1
    ) {
      return;
    }

    const touch = event.touches[0];
    const now = performance.now();
    const dx = touch.clientX - touchRef.current.startX;
    const dy = touch.clientY - touchRef.current.startY;

    if (!touchRef.current.isHorizontalLocked) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        touchRef.current.isHorizontalLocked = true;
        engineRef.current.beginTouchDrag();
      } else if (Math.abs(dy) > 16) {
        touchRef.current = null;
        return;
      }
    }

    if (touchRef.current?.isHorizontalLocked) {
      const dt = Math.max(now - touchRef.current.lastTime, 8);
      const instantVelocity = (touch.clientX - touchRef.current.lastX) / dt;
      touchRef.current.velocityPxPerMs =
        touchRef.current.velocityPxPerMs * 0.5 + instantVelocity * 0.5;
      touchRef.current.lastX = touch.clientX;
      touchRef.current.lastTime = now;

      const stageWidth = mainRef.current?.clientWidth ?? window.innerWidth;
      engineRef.current.updateTouchDrag(dx, Math.max(stageWidth * 0.72, 220));
    }
  };

  const handleTouchEnd = () => {
    if (activeView !== 'gallery' || !touchRef.current) return;
    if (touchRef.current.isHorizontalLocked) {
      engineRef.current.endTouchDrag(touchRef.current.velocityPxPerMs);
    }
    touchRef.current = null;
  };

  const activeWork = activeWorks[currentIndex] ?? activeWorks[0];

  // Track artwork views after the visitor rests on a frame for 1.2s (ignores fast scrubbing)
  useEffect(() => {
    if (preloadPhase !== 'ready' || activeView !== 'gallery' || !activeWork) {
      return;
    }
    const viewTimer = window.setTimeout(() => {
      trackPortfolioEvent('view_artwork', {
        artwork_title: activeWork.title || activeWork.orderKey,
        category: displayedCategory,
        frame_index: currentIndex + 1,
      });
    }, 1200);
    return () => window.clearTimeout(viewTimer);
  }, [preloadPhase, activeView, activeWork, displayedCategory, currentIndex]);

  // Experimental chameleon paper: slowly adapts the gallery wall & subtle aura
  // to the chromatic mood of the photograph the viewer settles on
  useEffect(() => {
    let cancelled = false;

    const commitPalette = (nextPalette: AmbientPaperPalette) => {
      if (cancelled) return;
      const prev = lastPaletteRef.current;
      if (
        prev.paperHex === nextPalette.paperHex &&
        prev.auraRgb === nextPalette.auraRgb &&
        prev.auraOpacity === nextPalette.auraOpacity
      ) {
        return;
      }
      lastPaletteRef.current = nextPalette;
      const nextSlot: 0 | 1 = auraSlotRef.current === 0 ? 1 : 0;
      auraSlotRef.current = nextSlot;
      setAmbientPalette(nextPalette);
      setAuraLayers((layers) =>
        nextSlot === 0 ? [nextPalette, layers[1]] : [layers[0], nextPalette]
      );
      setActiveAuraLayer(nextSlot);
    };

    if (preloadPhase === 'loading' || activeView !== 'gallery' || !activeWork) {
      commitPalette(DEFAULT_PAPER_PALETTE);
      return () => {
        cancelled = true;
      };
    }

    // Gentle settling breath so rapid scrubbing never jitters; wall adapts as the eye rests
    const settleTimer = window.setTimeout(() => {
      sampleAmbientToneFromUrl(activeWork.src).then(commitPalette);

      // Silently warm adjacent frames in cache for seamless next/prev adaptation
      if (activeWorks.length > 1) {
        const nextWork = activeWorks[(currentIndex + 1) % activeWorks.length];
        const prevWork =
          activeWorks[(currentIndex - 1 + activeWorks.length) % activeWorks.length];
        if (nextWork) void sampleAmbientToneFromUrl(nextWork.src);
        if (prevWork) void sampleAmbientToneFromUrl(prevWork.src);
      }
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(settleTimer);
    };
  }, [preloadPhase, activeView, activeWork, activeWorks, currentIndex]);

  // Smoothly animate full-bleed backdrop, <html>, <body>, and <meta name="theme-color"> via rAF
  // so the color physically extends 160px behind iOS Safari's top status bar & bottom toolbar
  const renderedBgHexRef = useRef<string>(DEFAULT_PAPER_PALETTE.paperHex);
  const bleedBackdropRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const parseHex = (hex: string): [number, number, number] => {
      const c = hex.replace('#', '');
      return [
        parseInt(c.slice(0, 2), 16),
        parseInt(c.slice(2, 4), 16),
        parseInt(c.slice(4, 6), 16),
      ];
    };
    const toHex = (r: number, g: number, b: number) =>
      `#${[r, g, b]
        .map((v) => Math.round(v).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()}`;

    const applyColorToChrome = (hex: string, refreshMeta: boolean) => {
      renderedBgHexRef.current = hex;
      document.documentElement.style.setProperty('--bg-canvas', hex);
      document.documentElement.style.backgroundColor = hex;
      document.body.style.backgroundColor = hex;
      if (bleedBackdropRef.current) {
        bleedBackdropRef.current.style.backgroundColor = hex;
      }

      if (refreshMeta) {
        const oldMeta = document.querySelector('meta[name="theme-color"]');
        if (oldMeta) oldMeta.remove();
        const nextMeta = document.createElement('meta');
        nextMeta.name = 'theme-color';
        nextMeta.content = hex;
        document.head.appendChild(nextMeta);
      }
    };

    const from = parseHex(renderedBgHexRef.current);
    const to = parseHex(ambientPalette.paperHex);
    if (from[0] === to[0] && from[1] === to[1] && from[2] === to[2]) {
      applyColorToChrome(ambientPalette.paperHex, true);
      return;
    }

    const durationMs = 1400;
    const startTime = performance.now();
    let rafId = 0;
    let lastMetaAt = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const hex = toHex(
        from[0] + (to[0] - from[0]) * eased,
        from[1] + (to[1] - from[1]) * eased,
        from[2] + (to[2] - from[2]) * eased
      );

      // Refresh theme-color at a calm cadence + on final frame so Safari smoothly matches
      const shouldRefreshMeta = t >= 1 || now - lastMetaAt > 220;
      if (shouldRefreshMeta) lastMetaAt = now;
      applyColorToChrome(hex, shouldRefreshMeta);

      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [ambientPalette.paperHex]);

  const captionSubtitleLine = activeWork
    ? [
        activeWork.subtitle,
        [activeWork.location, activeWork.year].filter(Boolean).join(', '),
      ]
        .filter(Boolean)
        .join(' — ')
    : '';

  const isStageRevealed = preloadPhase !== 'loading';

  return (
    <>
      {/* Unclipped oversized full-bleed chameleon canvas extending 160px past top & bottom Safari bars */}
      <div
        ref={bleedBackdropRef}
        aria-hidden="true"
        className="pointer-events-none fixed -inset-x-6 -top-[160px] -bottom-[160px] z-0"
        style={{ backgroundColor: DEFAULT_PAPER_PALETTE.paperHex }}
      />

      {/* Edge-safe ambient daylight aura fading to 0% well before top/bottom system chrome */}
      {auraLayers.map((layer, idx) => {
        const isLayerActive = activeAuraLayer === idx;
        return (
          <div
            key={idx}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-[1900ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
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
        data-preload-phase={preloadPhase}
        data-decoded-assets={decodedAssetsCount}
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
          brandHidden={preloadPhase !== 'ready'}
          brandTargetRef={brandTargetRef}
          controlsVisible={isStageRevealed}
        />

      {/* Centered exhibition axis with strictly locked heights so labels NEVER jump across portrait & landscape */}
      <main
        ref={mainRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative z-10 flex w-full flex-1 flex-col items-center px-5 pb-4 transition-[opacity,transform] duration-[920ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-9 sm:pb-6 lg:px-14 ${
          activeView === 'gallery'
            ? 'justify-center overflow-hidden touch-none'
            : 'justify-start overflow-y-auto overscroll-contain'
        } ${preloadPhase !== 'ready' ? 'pointer-events-none' : ''}`}
        style={{
          opacity: isStageRevealed ? 1 : 0,
          transform: isStageRevealed
            ? 'translate3d(0, 0, 0)'
            : 'translate3d(0, 12px, 0)',
          transitionDelay: preloadPhase === 'flying' ? '140ms' : '0ms',
        }}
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

            {/* Strictly fixed-height central exhibition stage with silky category cross-dissolve */}
            <div
              className="relative h-[50dvh] min-h-[260px] max-h-[560px] w-full shrink-0 transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:h-[55dvh] lg:h-[58dvh]"
              style={{
                opacity: isCategoryFading ? 0 : 1,
                transform: isCategoryFading ? 'scale(0.985)' : 'scale(1)',
                filter: isCategoryFading ? 'blur(2px)' : 'blur(0px)',
              }}
            >
              {activeWorks.length > 0 && (
                <GalleryStage
                  works={activeWorks}
                  categoryKey={displayedCategory}
                  engine={engineRef.current}
                  onDominantIndexChange={setCurrentIndex}
                  onNext={handleNext}
                  onPrev={handlePrev}
                />
              )}
            </div>

            {/* Strictly fixed-height centered caption directly beneath the photograph (zero vertical jump on 1-line vs 2-line mobile captions) */}
            <div
              data-testid="photo-caption"
              className="mt-4 flex h-[62px] w-full max-w-[640px] shrink-0 flex-col items-center justify-start overflow-hidden text-center transition-opacity duration-300 sm:mt-5 sm:h-[48px]"
              style={{ opacity: isCategoryFading ? 0 : 1 }}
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

      {/* Keeps the 3 category lead covers warm in Safari's compositor after initial paint */}
      {warmCategoryCovers && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-0 left-0 h-px w-px overflow-hidden opacity-0"
        >
          {categoryCoverUrls.map((url) => (
            <img
              key={url}
              src={url}
              alt=""
              decoding="async"
              fetchPriority="low"
              width={1}
              height={1}
            />
          ))}
        </div>
      )}

      {preloadPhase !== 'ready' && (
        <PreloaderOverlay
          progress={preloadProgress}
          isAssetsReady={isAssetsReady}
          getTargetLogoRect={getTargetLogoRect}
          onFlightStart={handlePreloaderFlightStart}
          onComplete={handlePreloaderComplete}
        />
      )}
    </>
  );
}
