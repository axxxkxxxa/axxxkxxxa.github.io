import { memo } from 'react';
import {
  PORTFOLIO_CATEGORIES,
  type PortfolioCategoryId,
} from '../data/portfolio';
import { preloadCategoryWorks } from '../utils/preloadPortfolio';
import { SplitSliceText } from './SplitSliceText';

interface CategoryBarProps {
  activeCategory: PortfolioCategoryId;
  onSelectCategory: (category: PortfolioCategoryId) => void;
}

/**
 * Geometrically centered horizontal category strip so the entire three-label group
 * sits with identical left and right margins above the photograph on both mobile
 * and desktop, using the exact same split-slice kinetic flip as INFO and PROJECTS.
 */
export const CategoryBar = memo(function CategoryBar({
  activeCategory,
  onSelectCategory,
}: CategoryBarProps) {
  return (
    <nav
      aria-label="Photography categories"
      data-testid="category-bar"
      className="flex w-full items-center justify-center gap-6 sm:gap-10"
    >
      {PORTFOLIO_CATEGORIES.map((category) => {
        const isActive = category.id === activeCategory;

        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelectCategory(category.id)}
            onPointerEnter={() => preloadCategoryWorks(category.id)}
            onFocus={() => preloadCategoryWorks(category.id)}
            aria-pressed={isActive}
            data-active={isActive ? 'true' : 'false'}
            className="split-slice-trigger split-slice-category inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center px-1 text-[9px] font-medium uppercase tracking-[0.19em] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B87B68] sm:text-[9.5px]"
          >
            <SplitSliceText label={category.label} />
          </button>
        );
      })}
    </nav>
  );
});
