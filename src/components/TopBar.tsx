import type { RefObject } from 'react';
import { AUTHOR_PROFILE } from '../data/portfolio';
import { SplitSliceText } from './SplitSliceText';

export type ActiveView = 'gallery' | 'info';

interface TopBarProps {
  activeView: ActiveView;
  onToggleInfo: () => void;
  onBrandClick: () => void;
  /** Hides the TopBar wordmark while the preloader's flying logo is in transit */
  brandHidden?: boolean;
  /** Ref pointing to the exact wordmark span so the preloader lands pixel-perfectly */
  brandTargetRef?: RefObject<HTMLSpanElement | null>;
  /** Gently reveals INFO and PROJECTS once the preloader launches into flight */
  controlsVisible?: boolean;
}

export function TopBar({
  activeView,
  onToggleInfo,
  onBrandClick,
  brandHidden = false,
  brandTargetRef,
  controlsVisible = true,
}: TopBarProps) {
  const isInfoOpen = activeView === 'info';

  return (
    <header className="relative z-20 flex h-[64px] w-full shrink-0 items-center justify-between px-5 sm:h-[82px] sm:px-9 lg:h-[88px] lg:px-11">
      {/* Left Zone: INFO with split-slice kinetic flip */}
      <button
        type="button"
        onClick={onToggleInfo}
        aria-pressed={isInfoOpen}
        aria-label={
          isInfoOpen
            ? 'Close author info and return to gallery'
            : 'Open author info'
        }
        data-active={isInfoOpen ? 'true' : 'false'}
        className="split-slice-trigger font-dot relative z-10 inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-start px-1 text-[11.5px] font-bold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-[opacity,transform] duration-[780ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[12.5px]"
        style={{
          opacity: controlsVisible ? 1 : 0,
          transform: controlsVisible
            ? 'translate3d(0, 0, 0)'
            : 'translate3d(0, -4px, 0)',
        }}
      >
        <SplitSliceText label="INFO" />
      </button>

      {/* Center Zone: Mathematically locked to exact 50% viewport center on mobile & desktop */}
      <button
        type="button"
        onClick={onBrandClick}
        aria-label={`${AUTHOR_PROFILE.brandName} — Return to gallery`}
        data-testid="brand-button"
        className="absolute top-1/2 left-1/2 z-10 inline-flex h-[40px] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center overflow-visible px-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68]"
      >
        <span
          ref={brandTargetRef}
          data-testid="brand-logo-target"
          className="relative block w-[114px] sm:w-[140px] lg:w-[160px]"
        >
          {/* Preserves exact native PNG aspect ratio & ensures preload consumption */}
          <img
            src={AUTHOR_PROFILE.logoSrc}
            alt={AUTHOR_PROFILE.brandName}
            width={2400}
            height={935}
            decoding="sync"
            fetchPriority="high"
            draggable={false}
            className="pointer-events-none block h-auto w-full opacity-0 select-none"
          />
          {/* Masked dusty-rose periodic daylight shimmer */}
          <span
            aria-hidden="true"
            data-testid="brand-shimmer"
            className="brand-shimmer-surface absolute inset-0 block h-full w-full"
            style={{ opacity: brandHidden ? 0 : 1 }}
          />
        </span>
      </button>

      {/* Right Zone: PROJECTS with matching split-slice kinetic flip -> Telegram */}
      <a
        href={AUTHOR_PROFILE.telegramUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Projects — Open Telegram channel in a new tab"
        className="split-slice-trigger font-dot relative z-10 inline-flex min-h-[40px] items-center justify-end px-1 text-[11.5px] font-bold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 transition-[opacity,transform] duration-[780ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[12.5px]"
        style={{
          opacity: controlsVisible ? 1 : 0,
          transform: controlsVisible
            ? 'translate3d(0, 0, 0)'
            : 'translate3d(0, -4px, 0)',
        }}
      >
        <SplitSliceText label="PROJECTS" />
      </a>
    </header>
  );
}
