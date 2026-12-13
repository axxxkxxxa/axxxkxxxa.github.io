import type { PortfolioCategoryId } from './photoDiscovery';

export type PortfolioView = 'gallery' | 'info';

export interface PortfolioRouteState {
  activeView: PortfolioView;
  category: PortfolioCategoryId;
}

export interface RouteSeoMetadata {
  path: string;
  canonicalUrl: string;
  title: string;
  description: string;
}

export const SITE_CANONICAL_ORIGIN = 'https://axxxkxxxa.com';

const ROUTE_SEO_TABLE: Record<string, Omit<RouteSeoMetadata, 'canonicalUrl'>> = {
  '/': {
    path: '/',
    title: 'AxxxKxxxA — Karina Aleksandrova, Award-Winning Photographer',
    description:
      'Award-winning still life, food, abstract & fine art photographer Karina Aleksandrova (AxxxKxxxA). Published in Vogue, 1x & 35AWARDS. Prints & remote shoots.',
  },
  '/close-focus': {
    path: '/close-focus',
    title: 'Close Focus — Still Life & Food Photography | AxxxKxxxA',
    description:
      'Close Focus still life, food, botanical, and abstract photography by Karina Aleksandrova (AxxxKxxxA). Commercial product shoots, fine art prints & interior art licensing.',
  },
  '/outdoor': {
    path: '/outdoor',
    title: 'Outdoor — Fine Art & Monochrome Photography | AxxxKxxxA',
    description:
      'Outdoor fine art, architectural abstract, and black-and-white editorial photography by Karina Aleksandrova (AxxxKxxxA). Archival prints & digital licensing worldwide.',
  },
  '/fantasy': {
    path: '/fantasy',
    title: 'Fantasy — Conceptual & Surreal Fine Art | AxxxKxxxA',
    description:
      'Conceptual, surreal, and editorial fine art photography by award-winning artist Karina Aleksandrova (AxxxKxxxA). Published in Vogue, 1x.com, 35AWARDS & VSCO.',
  },
  '/info': {
    path: '/info',
    title: 'Info & Prints — Karina Aleksandrova (AxxxKxxxA)',
    description:
      'About award-winning photographer Karina Aleksandrova (AxxxKxxxA). Remote still life, food & packaging shoots, plus fine art prints & digital art for luxury interiors.',
  },
};

function normalizePathname(pathname: string): string {
  const cleaned = pathname.trim().toLowerCase().replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

/**
 * Parses a browser URL pathname into the matching portfolio view & category.
 * Unknown paths fall back gracefully to the primary Close Focus gallery.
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
  return { activeView: 'gallery', category: 'close-focus' };
}

/**
 * Builds the clean canonical path for a given portfolio state.
 * Root `/` is preserved for the initial landing state unless the user
 * explicitly navigates to a specific category section.
 */
export function buildPortfolioPath(
  state: PortfolioRouteState,
  preferRootForDefault = false
): string {
  if (state.activeView === 'info') return '/info';
  if (state.category === 'close-focus' && preferRootForDefault) return '/';
  return `/${state.category}`;
}

/**
 * Resolves tailored SEO metadata (title, description, canonical URL)
 * for any portfolio route state.
 */
export function resolveRouteSeoMetadata(
  state: PortfolioRouteState,
  preferRootForDefault = false,
  origin: string = SITE_CANONICAL_ORIGIN
): RouteSeoMetadata {
  const path = buildPortfolioPath(state, preferRootForDefault);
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
