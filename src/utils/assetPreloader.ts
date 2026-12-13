import { sampleAmbientToneFromImage } from './ambientPaperTone';

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface BrandFlightTransform {
  dx: number;
  dy: number;
  scale: number;
}

export interface PreloadAssetsOptions {
  logoSrc: string;
  photoUrls: string[];
  pinnedUrls?: string[];
  onProgress?: (progress: number) => void;
  safetyTimeoutMs?: number;
}

export interface PreloadSummary {
  totalAssets: number;
  decodedCount: number;
  timedOut: boolean;
}

const MAX_DECODED_IMAGE_CACHE = 24;

/**
 * Bounded LRU cache of decoded Image instances so Safari keeps active frames
 * and category covers hot in memory without ever blowing up VRAM on 100-200+ photo portfolios.
 */
const decodedImageRegistry = new Map<string, HTMLImageElement>();
const pinnedImageUrls = new Set<string>();
const inFlightDecodes = new Map<string, Promise<boolean>>();

function isCrossOriginUrl(src: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const resolved = new URL(src, window.location.href);
    return resolved.origin !== window.location.origin;
  } catch {
    return false;
  }
}

function rememberDecodedImage(
  src: string,
  img: HTMLImageElement,
  pin: boolean
): void {
  if (pin) {
    pinnedImageUrls.add(src);
  }
  // Refresh LRU recency
  decodedImageRegistry.delete(src);
  decodedImageRegistry.set(src, img);

  if (decodedImageRegistry.size <= MAX_DECODED_IMAGE_CACHE) {
    return;
  }

  for (const key of decodedImageRegistry.keys()) {
    if (decodedImageRegistry.size <= MAX_DECODED_IMAGE_CACHE) break;
    if (!pinnedImageUrls.has(key) && key !== src) {
      decodedImageRegistry.delete(key);
    }
  }
}

export function getDecodedImageCount(): number {
  return decodedImageRegistry.size;
}

export function isImageDecoded(src: string): boolean {
  const existing = decodedImageRegistry.get(src);
  return Boolean(existing && existing.complete && existing.naturalWidth > 0);
}

export function computePreloadProgress(completed: number, total: number): number {
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, completed / total));
}

export function formatPreloaderCounter(progress: number): string {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return String(pct).padStart(2, '0');
}

/**
 * Computes exact center-anchored FLIP transform (`translate3d + scale`) from
 * the preloader hero wordmark to the TopBar brand target on any viewport size.
 */
export function computeBrandFlightTransform(
  startRect: RectLike,
  endRect: RectLike
): BrandFlightTransform {
  if (startRect.width <= 0 || endRect.width <= 0) {
    return { dx: 0, dy: 0, scale: 1 };
  }

  const startCenterX = startRect.left + startRect.width / 2;
  const startCenterY = startRect.top + startRect.height / 2;
  const endCenterX = endRect.left + endRect.width / 2;
  const endCenterY = endRect.top + endRect.height / 2;

  return {
    dx: Number((endCenterX - startCenterX).toFixed(2)),
    dy: Number((endCenterY - startCenterY).toFixed(2)),
    scale: Number((endRect.width / startRect.width).toFixed(4)),
  };
}

/**
 * Loads and GPU-decodes an image using the EXACT same same-origin fetch attributes
 * as GalleryStage <img> elements so Safari shares a single unified memory cache
 * and never flashes a blank frame during category or slide transitions.
 */
export function ensureImageDecoded(
  src: string,
  sampleAmbientTone = false,
  pin = false
): Promise<boolean> {
  if (!src || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }

  const existing = decodedImageRegistry.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    rememberDecodedImage(src, existing, pin);
    if (sampleAmbientTone) {
      sampleAmbientToneFromImage(existing, src);
    }
    return Promise.resolve(true);
  }

  const pending = inFlightDecodes.get(src);
  if (pending) {
    if (pin) pinnedImageUrls.add(src);
    return pending;
  }

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    // Only set crossOrigin for external origins so same-origin assets share Safari's main cache
    if (isCrossOriginUrl(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'sync';

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      inFlightDecodes.delete(src);
      if (ok && img.naturalWidth > 0) {
        rememberDecodedImage(src, img, pin);
        if (sampleAmbientTone) {
          sampleAmbientToneFromImage(img, src);
        }
      }
      resolve(ok);
    };

    const decodeAndFinish = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(true));
      } else {
        finish(true);
      }
    };

    img.onload = decodeAndFinish;
    img.onerror = () => finish(false);
    img.src = src;

    if (img.complete && img.naturalWidth > 0) {
      decodeAndFinish();
    }
  });

  inFlightDecodes.set(src, promise);
  return promise;
}

/**
 * Preloads and GPU-decodes the brand mark, pinned category covers, active gallery window,
 * web fonts, and chameleon paper tones before revealing the portfolio.
 */
export function preloadAllPortfolioAssets({
  logoSrc,
  photoUrls,
  pinnedUrls = [],
  onProgress,
  safetyTimeoutMs = 9000,
}: PreloadAssetsOptions): Promise<PreloadSummary> {
  const uniquePhotos = Array.from(new Set(photoUrls.filter(Boolean)));
  const pinSet = new Set(pinnedUrls);
  const hasFonts =
    typeof document !== 'undefined' &&
    'fonts' in document &&
    Boolean(document.fonts?.ready);

  const totalTasks =
    (logoSrc ? 1 : 0) + uniquePhotos.length + (hasFonts ? 1 : 0);

  if (totalTasks === 0) {
    onProgress?.(1);
    return Promise.resolve({
      totalAssets: 0,
      decodedCount: 0,
      timedOut: false,
    });
  }

  let completedTasks = 0;
  let decodedCount = 0;
  let finished = false;

  const markTaskComplete = (wasDecodedImage = false) => {
    completedTasks += 1;
    if (wasDecodedImage) decodedCount += 1;
    if (!finished) {
      onProgress?.(computePreloadProgress(completedTasks, totalTasks));
    }
  };

  const tasks: Promise<void>[] = [];

  if (logoSrc) {
    tasks.push(
      ensureImageDecoded(logoSrc, false, true).then((ok) => markTaskComplete(ok))
    );
  }

  if (hasFonts) {
    const fontLoaders: Promise<unknown>[] = [document.fonts.ready];
    if (typeof document.fonts.load === 'function') {
      fontLoaders.push(
        document.fonts.load('400 18px "Cormorant Garamond"'),
        document.fonts.load('italic 400 16px "Cormorant Garamond"'),
        document.fonts.load('400 12px "Plus Jakarta Sans"'),
        document.fonts.load('500 12px "Plus Jakarta Sans"'),
        document.fonts.load('600 12px "Plus Jakarta Sans"'),
        document.fonts.load('700 14px "Doto"')
      );
    }
    tasks.push(
      Promise.race([
        Promise.allSettled(fontLoaders).then(() => undefined),
        new Promise<void>((resolve) => window.setTimeout(resolve, 2400)),
      ])
        .catch(() => undefined)
        .then(() => markTaskComplete(false))
    );
  }

  for (const url of uniquePhotos) {
    tasks.push(
      ensureImageDecoded(url, true, pinSet.has(url)).then((ok) =>
        markTaskComplete(ok)
      )
    );
  }

  return new Promise<PreloadSummary>((resolve) => {
    const timer =
      typeof window !== 'undefined'
        ? window.setTimeout(() => {
            if (finished) return;
            finished = true;
            onProgress?.(1);
            resolve({
              totalAssets: uniquePhotos.length + (logoSrc ? 1 : 0),
              decodedCount,
              timedOut: true,
            });
          }, safetyTimeoutMs)
        : null;

    Promise.all(tasks).then(() => {
      if (timer !== null) window.clearTimeout(timer);
      if (finished) return;
      finished = true;
      onProgress?.(1);
      resolve({
        totalAssets: uniquePhotos.length + (logoSrc ? 1 : 0),
        decodedCount,
        timedOut: false,
      });
    });
  });
}
