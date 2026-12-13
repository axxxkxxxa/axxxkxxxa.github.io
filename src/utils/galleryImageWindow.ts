import type { PortfolioCategoryId } from './photoDiscovery';

/**
 * Returns a deduplicated circular window of indices around `centerIndex`
 * (e.g. radius 2 -> center, +1, -1, +2, -2) so even a 200-photo category
 * mounts at most `2 * radius + 1` decoded <img> nodes in DOM/VRAM at once.
 */
export function computeActiveWindowIndices(
  centerIndex: number,
  total: number,
  radius = 2
): number[] {
  if (total <= 0) return [];
  const safeRadius = Math.max(0, Math.floor(radius));
  const normalizedCenter = ((Math.floor(centerIndex) % total) + total) % total;

  const seen = new Set<number>();
  const ordered: number[] = [];

  const push = (idx: number) => {
    const wrapped = ((idx % total) + total) % total;
    if (!seen.has(wrapped)) {
      seen.add(wrapped);
      ordered.push(wrapped);
    }
  };

  push(normalizedCenter);
  for (let offset = 1; offset <= safeRadius; offset += 1) {
    push(normalizedCenter + offset);
    push(normalizedCenter - offset);
  }

  return ordered;
}

/**
 * Picks the exact bounded set of URLs to decode up front during the preloader:
 * 1. The lead cover photograph of EVERY category (so switching categories is 0ms).
 * 2. The active sliding window around index 0 of the initial category.
 *
 * This stays ultra-fast and memory-safe whether the portfolio holds 20 or 200+ photos.
 */
export function selectInitialPreloadUrls(
  urlsByCategory: Record<PortfolioCategoryId, string[]>,
  initialCategory: PortfolioCategoryId,
  activeWindowRadius = 2
): { preloadUrls: string[]; pinnedCoverUrls: string[] } {
  const pinnedCoverUrls: string[] = [];
  const seen = new Set<string>();
  const preloadUrls: string[] = [];

  const add = (url: string | undefined) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    preloadUrls.push(url);
  };

  // Pin every category's lead photograph so category switches are always instant
  for (const urls of Object.values(urlsByCategory)) {
    const lead = urls[0];
    if (lead) {
      pinnedCoverUrls.push(lead);
      add(lead);
    }
  }

  // Warm the initial active category's immediate sliding window (current ± radius)
  const initialUrls = urlsByCategory[initialCategory] ?? [];
  const windowIndices = computeActiveWindowIndices(
    0,
    initialUrls.length,
    activeWindowRadius
  );
  for (const idx of windowIndices) {
    add(initialUrls[idx]);
  }

  return { preloadUrls, pinnedCoverUrls };
}
