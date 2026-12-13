export interface AmbientPaperPalette {
  /** Primary archival paper background color (hex, high-lightness museum corridor) */
  paperHex: string;
  /** Ultra-soft ambient atmospheric glow (CSS rgb triplet "r, g, b") */
  auraRgb: string;
  /** Subtle aura opacity (0 for pure default ivory, ~0.16-0.28 for active photos) */
  auraOpacity: number;
  /** Semantic mood label for diagnostics/testing */
  mood: 'default' | 'monochrome' | 'warm' | 'cool' | 'botanical' | 'neutral';
}

export const DEFAULT_PAPER_RGB = { r: 247, g: 244, b: 239 } as const;

export const DEFAULT_PAPER_PALETTE: AmbientPaperPalette = {
  paperHex: '#F7F4EF',
  auraRgb: '247, 244, 239',
  auraOpacity: 0,
  mood: 'default',
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(
  r: number,
  g: number,
  b: number
): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta > 0.0001) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return { h, s, l };
}

export function hslToRgb(
  h: number,
  s: number,
  l: number
): { r: number; g: number; b: number } {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hh = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hh >= 0 && hh < 1) {
    r1 = c;
    g1 = x;
  } else if (hh >= 1 && hh < 2) {
    r1 = x;
    g1 = c;
  } else if (hh >= 2 && hh < 3) {
    g1 = c;
    b1 = x;
  } else if (hh >= 3 && hh < 4) {
    g1 = x;
    b1 = c;
  } else if (hh >= 4 && hh < 5) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  const m = l - c / 2;
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function classifyMood(
  h: number,
  isMonochrome: boolean
): AmbientPaperPalette['mood'] {
  if (isMonochrome) return 'monochrome';
  if ((h >= 0 && h < 68) || h >= 330) return 'warm';
  if (h >= 68 && h < 165) return 'botanical';
  if (h >= 165 && h < 330) return 'cool';
  return 'neutral';
}

/**
 * Extracts a refined, museum-archival "chameleon paper" palette directly in perceptual HSL
 * so cool, lilac, sage, and warm photographs each impart an unmistakable yet ultra-delicate
 * paper temperature without cancelling out into neutral gray or forming harsh spotlights.
 *
 * Guarantees:
 * - Paper ground always stays in the bright archival range (lightness ~92.5%-95.6%)
 *   so charcoal typography (#2B2522) and dusty-rose AxxxKxxxA (#CE9D8C) stay effortlessly crisp.
 * - True B&W / monochrome frames shift gracefully to cool gallery silver-stone.
 * - Chromatic frames breathe softly in their real hue (warm parchment, misty blue, pale lilac, sage).
 */
export function extractAmbientMoodFromPixels(
  pixels: Uint8ClampedArray
): AmbientPaperPalette {
  const totalPixels = Math.floor(pixels.length / 4);
  if (totalPixels === 0) return DEFAULT_PAPER_PALETTE;

  let weightedR = 0;
  let weightedG = 0;
  let weightedB = 0;
  let totalWeight = 0;

  let satSum = 0;
  let lumSum = 0;
  let visibleCount = 0;

  // Circular hue accumulator strongly weighted by chroma so expressive color accents
  // (lilac petals, condensation teal, yolk amber, sage tile) register clearly
  let sinHueSum = 0;
  let cosHueSum = 0;
  let chromaWeightSum = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if (a < 128) continue;

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const { h, s, l } = rgbToHsl(r, g, b);

    lumSum += l;
    satSum += s;
    visibleCount += 1;

    // Emphasize expressive midtones while softening crushed shadows & blown highlights
    const lumWeight = clamp(1 - Math.abs(l - 0.48) * 1.4, 0.14, 1);
    const satWeight = 0.2 + Math.pow(s, 1.45) * 2.6;
    const weight = lumWeight * satWeight;

    weightedR += r * weight;
    weightedG += g * weight;
    weightedB += b * weight;
    totalWeight += weight;

    if (s > 0.06 && l > 0.06 && l < 0.94) {
      const chromaW = Math.pow(s, 1.75) * lumWeight;
      const rad = (h * Math.PI) / 180;
      sinHueSum += Math.sin(rad) * chromaW;
      cosHueSum += Math.cos(rad) * chromaW;
      chromaWeightSum += chromaW;
    }
  }

  if (visibleCount === 0 || totalWeight <= 0) {
    return DEFAULT_PAPER_PALETTE;
  }

  const avgSat = satSum / visibleCount;
  const avgLum = lumSum / visibleCount;
  const meanR = weightedR / totalWeight;
  const meanG = weightedG / totalWeight;
  const meanB = weightedB / totalWeight;
  const meanHsl = rgbToHsl(meanR, meanG, meanB);

  // Strict monochrome detector so true B&W frames enter gallery silver-stone,
  // while muted color-graded scenes (like weathered sage plaster) keep their subtle tint
  const isMonochrome = avgSat < 0.055 && chromaWeightSum / visibleCount < 0.01;

  if (isMonochrome) {
    const targetL = clamp(0.928 + avgLum * 0.024, 0.928, 0.952);
    const paperRgb = hslToRgb(210, 0.04, targetL);
    const auraRgb = hslToRgb(210, 0.05, clamp(targetL - 0.032, 0.89, 0.92));

    return {
      paperHex: rgbToHex(paperRgb.r, paperRgb.g, paperRgb.b),
      auraRgb: `${auraRgb.r}, ${auraRgb.g}, ${auraRgb.b}`,
      auraOpacity: 0.22,
      mood: 'monochrome',
    };
  }

  // Extract dominant chromatic hue without warm-ivory cancellation
  let dominantHue = meanHsl.h;
  if (chromaWeightSum > 0.0005) {
    const vectorMag = Math.hypot(sinHueSum, cosHueSum) / chromaWeightSum;
    if (vectorMag > 0.12) {
      dominantHue = ((Math.atan2(sinHueSum, cosHueSum) * 180) / Math.PI + 360) % 360;
    }
  }

  const moodStrength = clamp(avgSat * 1.35 + meanHsl.s * 0.7, 0.16, 1);

  // Archival paper corridor in true hue:
  // Keeps lightness strictly bright (92.8% - 95.2%) and saturation delicately nuanced (12% - 26%)
  const paperL = clamp(0.93 + avgLum * 0.02, 0.928, 0.952);
  const paperS = clamp(0.11 + moodStrength * 0.16, 0.11, 0.27);
  const paperRgb = hslToRgb(dominantHue, paperS, paperL);

  // Gentle seamless room-light tint (only ~3-4% deeper than paper so it NEVER reads as a gray oval)
  const auraL = clamp(paperL - 0.036, 0.885, 0.918);
  const auraS = clamp(paperS + 0.09, 0.18, 0.36);
  const auraRgb = hslToRgb(dominantHue, auraS, auraL);
  const auraOpacity = Number(clamp(0.2 + moodStrength * 0.12, 0.2, 0.32).toFixed(3));

  return {
    paperHex: rgbToHex(paperRgb.r, paperRgb.g, paperRgb.b),
    auraRgb: `${auraRgb.r}, ${auraRgb.g}, ${auraRgb.b}`,
    auraOpacity,
    mood: classifyMood(dominantHue, false),
  };
}

const paletteCache = new Map<string, AmbientPaperPalette>();
const inFlightCache = new Map<string, Promise<AmbientPaperPalette>>();

/**
 * Synchronously extracts and caches the chameleon archival palette from an
 * already-loaded HTMLImageElement (used by the asset preloader to avoid double-fetching).
 */
export function sampleAmbientToneFromImage(
  img: HTMLImageElement,
  cacheKey?: string
): AmbientPaperPalette {
  const key = cacheKey || img.currentSrc || img.src;
  if (key) {
    const cached = paletteCache.get(key);
    if (cached) return cached;
  }

  if (typeof document === 'undefined' || img.naturalWidth === 0) {
    return DEFAULT_PAPER_PALETTE;
  }

  try {
    const size = 24;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return DEFAULT_PAPER_PALETTE;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    const palette = extractAmbientMoodFromPixels(data);
    if (key) paletteCache.set(key, palette);
    return palette;
  } catch {
    return DEFAULT_PAPER_PALETTE;
  }
}

/**
 * Samples an image URL onto a tiny 24x24 offscreen canvas and extracts its
 * archival chameleon paper palette. Results are memoized per URL.
 */
export function sampleAmbientToneFromUrl(
  src: string
): Promise<AmbientPaperPalette> {
  if (!src) return Promise.resolve(DEFAULT_PAPER_PALETTE);

  const cached = paletteCache.get(src);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightCache.get(src);
  if (pending) return pending;

  const promise = new Promise<AmbientPaperPalette>((resolve) => {
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      resolve(DEFAULT_PAPER_PALETTE);
      return;
    }

    const img = new Image();
    try {
      const resolved = new URL(src, window.location.href);
      if (resolved.origin !== window.location.origin) {
        img.crossOrigin = 'anonymous';
      }
    } catch {
      // Ignore relative URL parse edge cases
    }
    img.decoding = 'async';

    img.onload = () => {
      const palette = sampleAmbientToneFromImage(img, src);
      inFlightCache.delete(src);
      resolve(palette);
    };

    img.onerror = () => {
      inFlightCache.delete(src);
      resolve(DEFAULT_PAPER_PALETTE);
    };

    img.src = src;
  });

  inFlightCache.set(src, promise);
  return promise;
}
