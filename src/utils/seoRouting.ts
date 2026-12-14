import type { PortfolioCategoryId } from './photoDiscovery';

export type PortfolioView = 'cover' | 'gallery' | 'info';

export interface PortfolioRouteState {
  activeView: PortfolioView;
  category: PortfolioCategoryId;
}

export interface RouteSeoMetadata {
  path: string;
  canonicalUrl: string;
  title: string;
  description: string;
  heading: string;
}

export const SITE_CANONICAL_ORIGIN = 'https://axxxkxxxa.com';

const ROUTE_SEO_TABLE: Record<string, Omit<RouteSeoMetadata, 'canonicalUrl'>> = {
  '/': {
    path: '/',
    title: 'AxxxKxxxA — Karina Aleksandrova, Fine Art Photographer',
    description:
      'Still life, food, abstract & fine art photographer Karina Aleksandrova (AxxxKxxxA). Featured in PhotoVogue, 1x.com, VSCO, Apple & ZEISS. Commissions, prints & licensing.',
    heading:
      'Karina Aleksandrova (AxxxKxxxA) — Still Life, Outdoor & Fine Art Photography Portfolio',
  },
  '/close-focus': {
    path: '/close-focus',
    title: 'Close Focus — Still Life & Food Photography | AxxxKxxxA',
    description:
      'Close Focus still life, food, botanical, and abstract macro photography by Karina Aleksandrova (AxxxKxxxA). Archival prints, editorial commissions & licensing worldwide.',
    heading:
      'Close Focus — Still Life, Food & Botanical Fine Art Photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  '/outdoor': {
    path: '/outdoor',
    title: 'Outdoor — Fine Art & Monochrome Photography | AxxxKxxxA',
    description:
      'Outdoor fine art, architectural geometry, and black-and-white editorial photography by Karina Aleksandrova (AxxxKxxxA). Archival prints & licensing worldwide.',
    heading:
      'Outdoor — Monochrome, Architectural & Fine Art Photography by Karina Aleksandrova (AxxxKxxxA)',
  },
  '/fantasy': {
    path: '/fantasy',
    title: 'Fantasy — Conceptual & Surreal Visual Art | AxxxKxxxA',
    description:
      'Conceptual, surreal, and experimental visual art by Karina Aleksandrova (AxxxKxxxA). Featured in PhotoVogue, 1x.com, VSCO, Apple & ZEISS.',
    heading:
      'Fantasy — Conceptual & Surreal Visual Art by Karina Aleksandrova (AxxxKxxxA)',
  },
  '/info': {
    path: '/info',
    title: 'Info, Recognition & Prints — Karina Aleksandrova (AxxxKxxxA)',
    description:
      'About still life & fine art photographer Karina Aleksandrova (AxxxKxxxA). Featured in PhotoVogue, 1x.com, VSCO, Apple & ZEISS. Worldwide commissions, prints & licensing.',
    heading:
      'About Karina Aleksandrova (AxxxKxxxA) — Biography, Recognition, Commissions & Prints',
  },
};

function normalizePathname(pathname: string): string {
  const cleaned = pathname.trim().toLowerCase().replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

/**
 * Parses a browser URL pathname into the matching portfolio view & category.
 * Root `/` opens the triptych cover; `/close-focus`, `/outdoor`, `/fantasy` open directly into their series.
 */
export function parsePortfolioRoute(pathname: string): PortfolioRouteState {
  const normalized = normalizePathname(pathname);

  if (normalized === '/info') {
    return { activeView: 'info', category: 'close-focus' };
  }
  if (normalized === '/outdoor') {
    return { activeView: 'gallery', category: 'outdoor' };
  }
  if (normalized === '/fantasy') {
    return { activeView: 'gallery', category: 'fantasy' };
  }
  if (normalized === '/close-focus') {
    return { activeView: 'gallery', category: 'close-focus' };
  }
  return { activeView: 'cover', category: 'close-focus' };
}

/**
 * Builds the single canonical path for a given portfolio state.
 * Keeps 5 clean canonical URLs: /, /close-focus, /outdoor, /fantasy, /info.
 */
export function buildPortfolioPath(state: PortfolioRouteState): string {
  if (state.activeView === 'info') return '/info';
  if (state.activeView === 'cover') return '/';
  return `/${state.category}`;
}

/**
 * Resolves tailored SEO metadata (title, description, heading, canonical URL)
 * for any portfolio route state.
 */
export function resolveRouteSeoMetadata(
  state: PortfolioRouteState,
  origin: string = SITE_CANONICAL_ORIGIN
): RouteSeoMetadata {
  const path = buildPortfolioPath(state);
  const entry = ROUTE_SEO_TABLE[path] ?? ROUTE_SEO_TABLE['/'];
  const cleanOrigin = origin.replace(/\/+$/, '');
  const canonicalUrl =
    entry.path === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${entry.path}`;

  return {
    ...entry,
    canonicalUrl,
  };
}

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let meta = document.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attrName, attrValue);
    document.head.appendChild(meta);
  }
  meta.content = content;
}

/**
 * Syncs <title>, meta description, OpenGraph, Twitter tags, and canonical link
 * as the visitor moves across gallery series and the Info monograph view.
 */
export function applyRouteSeoMetadata(meta: RouteSeoMetadata): void {
  if (typeof document === 'undefined') return;

  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);

  let canonical = document.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = meta.canonicalUrl;
}
