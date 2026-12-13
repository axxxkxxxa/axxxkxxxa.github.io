import type { PortfolioCategoryId } from '../utils/photoDiscovery';
import type { AmbientPaperPalette } from '../utils/ambientPaperTone';
import { PHOTO_CAPTIONS } from './captions';
import { GENERATED_MEDIA_LIST } from './generatedMedia';

export type { PortfolioCategoryId };

export interface PhotoWork {
  id: string;
  key: string;
  category: PortfolioCategoryId;
  orderKey: string;
  title: string;
  subtitle: string;
  year: string;
  location: string;
  width: number;
  height: number;
  aspectRatio: number;
  /** Canonical SEO URL (/photos/<slug>.webp) */
  src: string;
  webpSrcSet: string;
  avifSrcSet: string;
  /** 24px inline WebP base64 placeholder (visible at 0ms, prevents blank rectangles) */
  lqip: string;
  /** Build-time precomputed archival wall palette (zero runtime canvas sampling) */
  palette: AmbientPaperPalette;
  alt: string;
}

export interface PortfolioCategory {
  id: PortfolioCategoryId;
  label: string;
}

export interface AuthorProfile {
  fullName: string;
  brandName: string;
  siteUrl: string;
  logoSrc: string;
  logoWidth: number;
  logoHeight: number;
  telegramUrl: string;
  telegramHandle: string;
  email: string;
}

export const PORTFOLIO_CATEGORIES: PortfolioCategory[] = [
  { id: 'close-focus', label: 'CLOSE FOCUS' },
  { id: 'outdoor', label: 'OUTDOOR' },
  { id: 'fantasy', label: 'FANTASY' },
];

const CATEGORY_DEFAULT_LABELS: Record<PortfolioCategoryId, string> = {
  'close-focus': 'Close Focus',
  outdoor: 'Outdoor',
  fantasy: 'Fantasy',
};

const WORKS_BY_CATEGORY: Record<PortfolioCategoryId, PhotoWork[]> = {
  'close-focus': [],
  outdoor: [],
  fantasy: [],
};

for (const media of GENERATED_MEDIA_LIST) {
  const meta = PHOTO_CAPTIONS[media.key];
  const categoryLabel = CATEGORY_DEFAULT_LABELS[media.category];
  WORKS_BY_CATEGORY[media.category].push({
    id: `${media.category}-${media.stem}`,
    key: media.key,
    category: media.category,
    orderKey: media.stem,
    title: meta?.title ?? '',
    subtitle: meta?.subtitle ?? '',
    location: meta?.location ?? '',
    year: meta?.year ?? '',
    width: media.width,
    height: media.height,
    aspectRatio: media.aspectRatio,
    src: media.canonicalSrc,
    webpSrcSet: media.webpSrcSet,
    avifSrcSet: media.avifSrcSet,
    lqip: media.lqip,
    palette: media.palette,
    alt:
      meta?.alt ??
      `${categoryLabel} photograph ${media.stem} by Karina Aleksandrova`,
  });
}

export function getWorksByCategory(category: PortfolioCategoryId): PhotoWork[] {
  return WORKS_BY_CATEGORY[category] ?? [];
}

export function getAllPortfolioWorks(): PhotoWork[] {
  return PORTFOLIO_CATEGORIES.flatMap(
    (category) => WORKS_BY_CATEGORY[category.id] ?? []
  );
}

export const AUTHOR_PROFILE: AuthorProfile = {
  fullName: 'Karina Aleksandrova',
  brandName: 'AxxxKxxxA',
  siteUrl: 'https://axxxkxxxa.com',
  logoSrc: '/logo-axxxkxxxa.png',
  logoWidth: 480,
  logoHeight: 187,
  telegramUrl: 'https://t.me/axxxkxxxa',
  telegramHandle: '@axxxkxxxa',
  email: 'axxxkxxxa@gmail.com',
};
