import {
  getWorksByCategory,
  PORTFOLIO_CATEGORIES,
  type PhotoWork,
  type PortfolioCategoryId,
} from '../data/portfolio';

export const RIBBON_IMAGE_SIZES = '(max-width: 767px) 82vw, 62vw';

const warmedWorkKeys = new Set<string>();
const inflightPreloads = new Map<string, Promise<void>>();
let avifSupportPromise: Promise<boolean> | null = null;

/**
 * Tiny valid 1x1 AVIF data URI probe so preloading fetches the exact same
 * format (<source type="image/avif"> vs WebP) that <picture> selects.
 */
const AVIF_PROBE_DATA_URI =
  'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAABAA0ABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfJJB8n///8AA=';

export function detectAvifSupport(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }
  if (!avifSupportPromise) {
    avifSupportPromise = new Promise<boolean>((resolve) => {
      const probe = new Image();
      probe.onload = () => resolve(probe.naturalWidth > 0 && probe.naturalHeight > 0);
      probe.onerror = () => resolve(false);
      probe.src = AVIF_PROBE_DATA_URI;
    });
  }
  return avifSupportPromise;
}

/**
 * Selects the responsive srcset matching what <picture> chooses for a ribbon card.
 */
export function selectPreloadSrcSet(
  work: Pick<PhotoWork, 'avifSrcSet' | 'webpSrcSet'>,
  supportsAvif: boolean
): string {
  if (supportsAvif && work.avifSrcSet) return work.avifSrcSet;
  return work.webpSrcSet || work.avifSrcSet || '';
}

/**
 * Builds an interleaved priority order across non-active series so every
 * category's opening frames warm up first before tail images.
 */
export function buildBackgroundWarmupOrder(
  priorityCategory?: PortfolioCategoryId
): PhotoWork[] {
  const orderedCategories = PORTFOLIO_CATEGORIES.map((c) => c.id);
  const categories = priorityCategory
    ? [priorityCategory, ...orderedCategories.filter((id) => id !== priorityCategory)]
    : orderedCategories;

  const lists = categories.map((id) => getWorksByCategory(id));
  const maxLen = lists.reduce((acc, list) => Math.max(acc, list.length), 0);
  const result: PhotoWork[] = [];

  for (let idx = 0; idx < maxLen; idx++) {
    for (const list of lists) {
      if (idx < list.length) {
        result.push(list[idx]);
      }
    }
  }
  return result;
}

function preloadSingleWork(work: PhotoWork, supportsAvif: boolean): Promise<void> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve();
  }
  if (warmedWorkKeys.has(work.key)) {
    return Promise.resolve();
  }
  const existing = inflightPreloads.get(work.key);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.sizes = RIBBON_IMAGE_SIZES;

    const chosenSrcSet = selectPreloadSrcSet(work, supportsAvif);
    if (chosenSrcSet) {
      img.srcset = chosenSrcSet;
    }

    const finalize = () => {
      warmedWorkKeys.add(work.key);
      inflightPreloads.delete(work.key);
      resolve();
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => undefined).finally(finalize);
      } else {
        finalize();
      }
    };
    img.onerror = finalize;
    img.src = work.src;
  });

  inflightPreloads.set(work.key, promise);
  return promise;
}

async function runWorkQueue(works: PhotoWork[], concurrency: number): Promise<void> {
  if (typeof window === 'undefined' || works.length === 0) return;
  const supportsAvif = await detectAvifSupport();
  const pending = works.filter((w) => !warmedWorkKeys.has(w.key));
  if (pending.length === 0) return;

  let cursor = 0;
  const workerCount = Math.min(Math.max(1, concurrency), pending.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < pending.length) {
      const next = pending[cursor++];
      if (next) {
        await preloadSingleWork(next, supportsAvif);
      }
    }
  });
  await Promise.all(workers);
}

/**
 * Immediately warms all images in a specific category so scrolling far right
 * or switching tabs shows crisp decoded photographs without delay.
 */
export function preloadCategoryWorks(category: PortfolioCategoryId): void {
  const works = getWorksByCategory(category);
  void runWorkQueue(works, 4);
}

/**
 * Quietly warms all remaining portfolio photographs in low-concurrency batches
 * once the initial cover has painted.
 */
export function preloadAllPortfolioWorks(priorityCategory?: PortfolioCategoryId): void {
  const ordered = buildBackgroundWarmupOrder(priorityCategory);
  void runWorkQueue(ordered, 3);
}
