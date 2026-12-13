export type PortfolioCategoryId = 'close-focus' | 'outdoor' | 'fantasy';

export interface PhotoCaptionMeta {
  title: string;
  subtitle?: string;
  location?: string;
  year?: string;
  alt?: string;
  /** Optional initial aspect ratio hint before image metadata loads */
  aspectRatio?: number;
}

export interface DiscoveredPhotoWork {
  id: string;
  key: string;
  category: PortfolioCategoryId;
  orderKey: string;
  title: string;
  subtitle: string;
  year: string;
  location: string;
  aspectRatio: number;
  src: string;
  alt: string;
}

const VALID_CATEGORIES = new Set<PortfolioCategoryId>([
  'close-focus',
  'outdoor',
  'fantasy',
]);

const CATEGORY_DEFAULT_LABELS: Record<PortfolioCategoryId, string> = {
  'close-focus': 'Close Focus',
  outdoor: 'Outdoor',
  fantasy: 'Fantasy',
};

/**
 * Parses a Vite glob path like "/src/photos/close-focus/10.jpg"
 * into `{ category: 'close-focus', stem: '10', key: 'close-focus/10' }`.
 */
export function parsePhotoFilePath(filePath: string): {
  category: PortfolioCategoryId;
  stem: string;
  key: string;
} | null {
  const normalized = filePath.replace(/\\/g, '/');
  const match = normalized.match(/\/photos\/([^/]+)\/([^/]+)\.[^.]+$/i);
  if (!match) return null;

  const category = match[1].toLowerCase() as PortfolioCategoryId;
  if (!VALID_CATEGORIES.has(category)) return null;

  const stem = match[2];
  return {
    category,
    stem,
    key: `${category}/${stem}`,
  };
}

/**
 * Natural numeric comparator so "1.jpg, 2.jpg, ..., 10.jpg" sorts cleanly
 * as 1 -> 2 -> ... -> 10 (never alphabetically 1 -> 10 -> 2).
 */
export function comparePhotoStems(a: string, b: string): number {
  const numA = /^\d+$/.test(a) ? Number(a) : null;
  const numB = /^\d+$/.test(b) ? Number(b) : null;

  if (numA !== null && numB !== null) {
    return numA - numB;
  }
  if (numA !== null) return -1;
  if (numB !== null) return 1;

  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Converts a Vite `import.meta.glob` map into naturally sorted works per category,
 * merging optional captions from `captionsMap`.
 */
export function buildWorksFromGlob(
  globEntries: Record<string, string>,
  captionsMap: Record<string, PhotoCaptionMeta>
): Record<PortfolioCategoryId, DiscoveredPhotoWork[]> {
  const grouped: Record<PortfolioCategoryId, DiscoveredPhotoWork[]> = {
    'close-focus': [],
    outdoor: [],
    fantasy: [],
  };

  for (const [filePath, src] of Object.entries(globEntries)) {
    const parsed = parsePhotoFilePath(filePath);
    if (!parsed) continue;

    const meta = captionsMap[parsed.key];
    const categoryLabel = CATEGORY_DEFAULT_LABELS[parsed.category];

    grouped[parsed.category].push({
      id: `${parsed.category}-${parsed.stem}`,
      key: parsed.key,
      category: parsed.category,
      orderKey: parsed.stem,
      title: meta?.title ?? '',
      subtitle: meta?.subtitle ?? '',
      location: meta?.location ?? '',
      year: meta?.year ?? '',
      aspectRatio: meta?.aspectRatio ?? 0.75,
      src,
      alt:
        meta?.alt ??
        `${categoryLabel} photograph ${parsed.stem} by Karina Aleksandrova`,
    });
  }

  for (const category of Object.keys(grouped) as PortfolioCategoryId[]) {
    grouped[category].sort((a, b) => comparePhotoStems(a.orderKey, b.orderKey));
  }

  return grouped;
}
