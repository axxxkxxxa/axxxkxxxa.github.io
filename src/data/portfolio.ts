import {
  buildWorksFromGlob,
  type DiscoveredPhotoWork,
  type PortfolioCategoryId,
} from '../utils/photoDiscovery';
import { PHOTO_CAPTIONS } from './captions';

export type { PortfolioCategoryId };
export type PhotoWork = DiscoveredPhotoWork;

export interface PortfolioCategory {
  id: PortfolioCategoryId;
  label: string;
}

export interface AuthorProfile {
  fullName: string;
  brandName: string;
  siteUrl: string;
  logoSrc: string;
  telegramUrl: string;
  telegramHandle: string;
  email: string;
}

export const PORTFOLIO_CATEGORIES: PortfolioCategory[] = [
  { id: 'close-focus', label: 'CLOSE FOCUS' },
  { id: 'outdoor', label: 'OUTDOOR' },
  { id: 'fantasy', label: 'FANTASY' },
];

// Automatically discovers all photos dropped into:
//   src/photos/close-focus/
//   src/photos/outdoor/
//   src/photos/fantasy/
const photoModules = import.meta.glob<string>(
  '/src/photos/**/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  {
    eager: true,
    import: 'default',
  }
);

const WORKS_BY_CATEGORY = buildWorksFromGlob(photoModules, PHOTO_CAPTIONS);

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
  telegramUrl: 'https://t.me/axxxkxxxa',
  telegramHandle: '@axxxkxxxa',
  email: 'axxxkxxxa@gmail.com',
};
