import { useCallback, useEffect, useRef, useState } from 'react';
import { AUTHOR_PROFILE } from '../data/portfolio';
import { DOT_RGB_BURST_DURATION_MS } from '../utils/dotMatrixRgb';
import { DotMatrixRgbText } from './DotMatrixRgbText';

import type { PortfolioView } from '../utils/seoRouting';

export type ActiveView = PortfolioView;

interface TopBarProps {
  activeView: ActiveView;
  isImmersiveGallery: boolean;
  onToggleInfo: () => void;
  onBrandClick: () => void;
  onExitGallery: () => void;
  onProjectsClick?: () => void;
}

interface DotRgbBurstController {
  isBursting: boolean;
  isHoverSuppressed: boolean;
  triggerBurst: () => void;
  handlePointerLeave: () => void;
}

function useDotRgbBurst(): DotRgbBurstController {
  const [isBursting, setIsBursting] = useState(false);
  const [isHoverSuppressed, setIsHoverSuppressed] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearBurstTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearBurstTimer, [clearBurstTimer]);

  const triggerBurst = useCallback(() => {
    clearBurstTimer();
    setIsBursting(true);
    setIsHoverSuppressed(true);
    timerRef.current = window.setTimeout(() => {
      setIsBursting(false);
      timerRef.current = null;
    }, DOT_RGB_BURST_DURATION_MS);
  }, [clearBurstTimer]);

  const handlePointerLeave = useCallback(() => {
    setIsHoverSuppressed(false);
  }, []);

  return {
    isBursting,
    isHoverSuppressed,
    triggerBurst,
    handlePointerLeave,
  };
}

export function TopBar({
  activeView,
  isImmersiveGallery,
  onToggleInfo,
  onBrandClick,
  onExitGallery,
  onProjectsClick,
}: TopBarProps) {
  const isInfoOpen = activeView === 'info';
  const infoRgb = useDotRgbBurst();
  const projectsRgb = useDotRgbBurst();
  const exitRgb = useDotRgbBurst();

  const handleInfoClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    infoRgb.triggerBurst();
    onToggleInfo();
  };

  const handleProjectsClick = () => {
    projectsRgb.triggerBurst();
    onProjectsClick?.();
  };

  const handleExitClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    exitRgb.triggerBurst();
    onExitGallery();
  };

  return (
    <header className="relative z-20 flex h-[64px] w-full shrink-0 items-center justify-center px-5 sm:h-[82px] sm:px-9 lg:h-[88px] lg:px-11">
      {/* Primary Cover Navigation: smoothly fades out when entering a series ribbon or Info */}
      <div
        data-testid="topbar-primary-layer"
        data-hidden={isImmersiveGallery ? 'true' : 'false'}
        aria-hidden={isImmersiveGallery}
        className="topbar-primary-layer relative flex h-full w-full items-center justify-between"
      >
        {/* Left Zone: INFO with organic per-letter RGB matrix */}
        <button
          type="button"
          tabIndex={isImmersiveGallery ? -1 : 0}
          onClick={handleInfoClick}
          onPointerLeave={infoRgb.handlePointerLeave}
          aria-pressed={isInfoOpen}
          aria-label={
            isInfoOpen
              ? 'Close author info and return to cover'
              : 'Open author info'
          }
          data-active={isInfoOpen ? 'true' : 'false'}
          data-rgb-burst={infoRgb.isBursting ? 'true' : 'false'}
          data-rgb-suppress-hover={infoRgb.isHoverSuppressed ? 'true' : 'false'}
          data-testid="nav-info-button"
          className="dot-rgb-trigger font-dot relative z-10 inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-start px-1 text-[11.5px] font-bold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[12.5px]"
        >
          <DotMatrixRgbText label="INFO" />
        </button>

        {/* Center Zone: Mathematically locked to exact 50% viewport center */}
        <button
          type="button"
          tabIndex={isImmersiveGallery ? -1 : 0}
          onClick={onBrandClick}
          aria-label={`${AUTHOR_PROFILE.brandName} — Return to cover`}
          data-testid="brand-button"
          className="absolute top-1/2 left-1/2 z-10 inline-flex h-[40px] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center overflow-visible px-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68]"
        >
          <span
            data-testid="brand-logo-target"
            className="relative block w-[114px] sm:w-[140px] lg:w-[160px]"
          >
            <img
              src={AUTHOR_PROFILE.logoSrc}
              alt={AUTHOR_PROFILE.brandName}
              width={AUTHOR_PROFILE.logoWidth}
              height={AUTHOR_PROFILE.logoHeight}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              draggable={false}
              className="pointer-events-none block h-auto w-full select-none"
            />
            <span
              aria-hidden="true"
              data-testid="brand-shimmer"
              className="brand-shimmer-surface absolute inset-0 block h-full w-full"
            />
          </span>
        </button>

        {/* Right Zone: DIALOGUE -> Telegram */}
        <a
          href={AUTHOR_PROFILE.telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={isImmersiveGallery ? -1 : 0}
          onClick={handleProjectsClick}
          onPointerLeave={projectsRgb.handlePointerLeave}
          aria-label="Dialogue — Open Telegram in a new tab"
          data-rgb-burst={projectsRgb.isBursting ? 'true' : 'false'}
          data-rgb-suppress-hover={projectsRgb.isHoverSuppressed ? 'true' : 'false'}
          data-testid="nav-dialogue-link"
          className="dot-rgb-trigger font-dot relative z-10 inline-flex min-h-[40px] items-center justify-end px-1 text-[11.5px] font-bold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[12.5px]"
        >
          <DotMatrixRgbText label="DIALOGUE" />
        </a>
      </div>

      {/* Immersive Gallery & Info Mode: single sculpted pixel-font EXIT with ultra-subtle autonomous RGB breath */}
      <div
        data-testid="topbar-exit-layer"
        data-visible={isImmersiveGallery ? 'true' : 'false'}
        aria-hidden={!isImmersiveGallery}
        className="topbar-exit-layer pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <button
          type="button"
          tabIndex={isImmersiveGallery ? 0 : -1}
          onClick={handleExitClick}
          onPointerLeave={exitRgb.handlePointerLeave}
          aria-label="Exit and return to cover"
          data-rgb-burst={exitRgb.isBursting ? 'true' : 'false'}
          data-rgb-suppress-hover={exitRgb.isHoverSuppressed ? 'true' : 'false'}
          data-testid="gallery-exit-button"
          className="exit-rgb-trigger font-dot inline-flex min-h-[44px] min-w-[68px] cursor-pointer items-center justify-center px-3 text-[16px] font-bold uppercase tracking-[0.24em] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[18px] lg:text-[19px]"
        >
          <DotMatrixRgbText label="EXIT" />
        </button>
      </div>
    </header>
  );
}
