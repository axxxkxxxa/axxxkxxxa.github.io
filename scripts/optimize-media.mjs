import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT_DIR = process.cwd();
const SRC_PHOTOS_DIR = path.join(ROOT_DIR, 'src/photos');
const PUBLIC_PHOTOS_DIR = path.join(ROOT_DIR, 'public/photos');
const GENERATED_MEDIA_PATH = path.join(ROOT_DIR, 'src/data/generatedMedia.ts');

const CATEGORIES = ['close-focus', 'outdoor', 'fantasy'];
const BREAKPOINTS = [640, 1200, 1920];
const MAX_CANONICAL_BYTES = 230 * 1024;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function rgbToHex(r, g, b) {
  const toHex = (n) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r, g, b) {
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

function hslToRgb(h, s, l) {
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

function classifyMood(h, isMonochrome) {
  if (isMonochrome) return 'monochrome';
  if ((h >= 0 && h < 68) || h >= 330) return 'warm';
  if (h >= 68 && h < 165) return 'botanical';
  if (h >= 165 && h < 330) return 'cool';
  return 'neutral';
}

function extractAmbientMoodFromPixels(pixels) {
  const totalPixels = Math.floor(pixels.length / 4);
  if (totalPixels === 0) {
    return {
      paperHex: '#F7F4EF',
      auraRgb: '247, 244, 239',
      auraOpacity: 0,
      mood: 'default',
    };
  }

  let weightedR = 0;
  let weightedG = 0;
  let weightedB = 0;
  let totalWeight = 0;
  let satSum = 0;
  let lumSum = 0;
  let visibleCount = 0;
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
    return {
      paperHex: '#F7F4EF',
      auraRgb: '247, 244, 239',
      auraOpacity: 0,
      mood: 'default',
    };
  }

  const avgSat = satSum / visibleCount;
  const avgLum = lumSum / visibleCount;
  const meanR = weightedR / totalWeight;
  const meanG = weightedG / totalWeight;
  const meanB = weightedB / totalWeight;
  const meanHsl = rgbToHsl(meanR, meanG, meanB);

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

  let dominantHue = meanHsl.h;
  if (chromaWeightSum > 0.0005) {
    const vectorMag = Math.hypot(sinHueSum, cosHueSum) / chromaWeightSum;
    if (vectorMag > 0.12) {
      dominantHue =
        ((Math.atan2(sinHueSum, cosHueSum) * 180) / Math.PI + 360) % 360;
    }
  }

  const moodStrength = clamp(avgSat * 1.35 + meanHsl.s * 0.7, 0.16, 1);
  const paperL = clamp(0.93 + avgLum * 0.02, 0.928, 0.952);
  const paperS = clamp(0.11 + moodStrength * 0.16, 0.11, 0.27);
  const paperRgb = hslToRgb(dominantHue, paperS, paperL);

  const auraL = clamp(paperL - 0.036, 0.885, 0.918);
  const auraS = clamp(paperS + 0.09, 0.18, 0.36);
  const auraRgb = hslToRgb(dominantHue, auraS, auraL);
  const auraOpacity = Number(
    clamp(0.2 + moodStrength * 0.12, 0.2, 0.32).toFixed(3)
  );

  return {
    paperHex: rgbToHex(paperRgb.r, paperRgb.g, paperRgb.b),
    auraRgb: `${auraRgb.r}, ${auraRgb.g}, ${auraRgb.b}`,
    auraOpacity,
    mood: classifyMood(dominantHue, false),
  };
}

function comparePhotoStems(a, b) {
  const numA = /^\d+$/.test(a) ? Number(a) : null;
  const numB = /^\d+$/.test(b) ? Number(b) : null;
  if (numA !== null && numB !== null) return numA - numB;
  if (numA !== null) return -1;
  if (numB !== null) return 1;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

async function encodeWebpWithinBudget(pipeline, maxBytes, startQuality = 82) {
  let quality = startQuality;
  let buffer = await pipeline.clone().webp({ quality, effort: 4 }).toBuffer();
  while (buffer.length > maxBytes && quality > 50) {
    quality -= 6;
    buffer = await pipeline.clone().webp({ quality, effort: 4 }).toBuffer();
  }
  return buffer;
}

async function optimizeLogo() {
  const srcLogo = path.join(ROOT_DIR, 'public/logo-axxxkxxxa.png');
  const outLogoWebp = path.join(ROOT_DIR, 'public/logo-axxxkxxxa.webp');
  if (!fs.existsSync(srcLogo)) return;

  const meta = await sharp(srcLogo).metadata();
  const resized = sharp(srcLogo).resize({
    width: 480,
    withoutEnlargement: true,
  });

  const webpBuf = await resized
    .clone()
    .webp({ quality: 84, alphaQuality: 85, effort: 4 })
    .toBuffer();
  fs.writeFileSync(outLogoWebp, webpBuf);

  if ((meta.width ?? 0) > 480) {
    const pngBuf = await resized
      .clone()
      .png({ compressionLevel: 9, palette: true, quality: 88 })
      .toBuffer();
    fs.writeFileSync(srcLogo, pngBuf);
  }

  console.log(
    `Logo optimized: logo-axxxkxxxa.webp = ${(webpBuf.length / 1024).toFixed(1)} KB`
  );
}

async function optimizePhotos() {
  fs.mkdirSync(PUBLIC_PHOTOS_DIR, { recursive: true });
  for (const bp of BREAKPOINTS) {
    fs.mkdirSync(path.join(PUBLIC_PHOTOS_DIR, String(bp)), { recursive: true });
  }

  const entries = [];
  let total640Webp = 0;
  let total1200Webp = 0;
  let totalCanonical = 0;

  for (const category of CATEGORIES) {
    const dir = path.join(SRC_PHOTOS_DIR, category);
    if (!fs.existsSync(dir)) continue;

    const files = fs
      .readdirSync(dir)
      .filter((f) => /\.(webp|jpe?g|png|avif)$/i.test(f))
      .sort((a, b) =>
        comparePhotoStems(a.replace(/\.[^.]+$/, ''), b.replace(/\.[^.]+$/, ''))
      );

    for (const filename of files) {
      const stem = filename.replace(/\.[^.]+$/, '');
      const key = `${category}/${stem}`;
      const inputPath = path.join(dir, filename);

      // Cap long edge strictly at 1920px so decoded RAM never explodes (eliminates 3584x4800)
      const base1920 = sharp(inputPath).rotate().resize({
        width: 1920,
        height: 1920,
        fit: 'inside',
        withoutEnlargement: true,
      });

      const canonicalBuf = await encodeWebpWithinBudget(
        base1920,
        MAX_CANONICAL_BYTES,
        80
      );
      const canonicalOut = path.join(PUBLIC_PHOTOS_DIR, `${stem}.webp`);
      fs.writeFileSync(canonicalOut, canonicalBuf);
      totalCanonical += canonicalBuf.length;

      const canonicalMeta = await sharp(canonicalBuf).metadata();
      const width = canonicalMeta.width ?? 1800;
      const height = canonicalMeta.height ?? 1350;
      const aspectRatio = Number((width / height).toFixed(4));

      // Responsive 640w / 1200w / 1920w in AVIF + WebP
      const webpCandidates = [];
      const avifCandidates = [];

      for (const bp of BREAKPOINTS) {
        const bpPipe = sharp(inputPath).rotate().resize({
          width: bp,
          height: bp,
          fit: 'inside',
          withoutEnlargement: true,
        });

        const bpBudget =
          bp === 640 ? 52 * 1024 : bp === 1200 ? 120 * 1024 : MAX_CANONICAL_BYTES;
        const bpWebp = await encodeWebpWithinBudget(
          bpPipe,
          bpBudget,
          bp === 640 ? 78 : bp === 1200 ? 80 : 80
        );
        const bpMeta = await sharp(bpWebp).metadata();
        const actualW = bpMeta.width ?? Math.min(bp, width);

        const webpPath = path.join(PUBLIC_PHOTOS_DIR, String(bp), `${stem}.webp`);
        fs.writeFileSync(webpPath, bpWebp);

        const avifQuality = bp === 640 ? 50 : bp === 1200 ? 54 : 56;
        const bpAvif = await bpPipe
          .clone()
          .avif({ quality: avifQuality, effort: 2 })
          .toBuffer();
        const avifPath = path.join(PUBLIC_PHOTOS_DIR, String(bp), `${stem}.avif`);
        fs.writeFileSync(avifPath, bpAvif);

        if (bp === 640) total640Webp += bpWebp.length;
        if (bp === 1200) total1200Webp += bpWebp.length;

        webpCandidates.push({ w: actualW, url: `/photos/${bp}/${stem}.webp` });
        avifCandidates.push({ w: actualW, url: `/photos/${bp}/${stem}.avif` });
      }

      // Deduplicate identical widths (e.g. when original width < 1920)
      const dedupeSrcSet = (list) => {
        const seen = new Map();
        for (const item of list) {
          seen.set(item.w, item.url);
        }
        return Array.from(seen.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([w, url]) => `${url} ${w}w`)
          .join(', ');
      };

      // 24px inline WebP LQIP (~350-500 bytes) for instant 0ms blurred backdrop
      const lqipBuf = await sharp(canonicalBuf)
        .resize({ width: 24, height: 24, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 36, effort: 5 })
        .toBuffer();
      const lqip = `data:image/webp;base64,${lqipBuf.toString('base64')}`;

      // Build-time chameleon paper mood (zero runtime <canvas> getImageData!)
      const { data: rawPixels } = await sharp(canonicalBuf)
        .resize(24, 24, { fit: 'fill' })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const palette = extractAmbientMoodFromPixels(new Uint8ClampedArray(rawPixels));

      entries.push({
        key,
        category,
        stem,
        canonicalSrc: `/photos/${stem}.webp`,
        mobileSrc: `/photos/640/${stem}.webp`,
        webpSrcSet: dedupeSrcSet(webpCandidates),
        avifSrcSet: dedupeSrcSet(avifCandidates),
        width,
        height,
        aspectRatio,
        lqip,
        paperHex: palette.paperHex,
        auraRgb: palette.auraRgb,
        auraOpacity: palette.auraOpacity,
        mood: palette.mood,
      });

      console.log(
        `  ${key.slice(0, 42).padEnd(42)} ${width}x${height} | canonical=${(canonicalBuf.length / 1024).toFixed(0)}KB | lqip=${lqipBuf.length}B | ${palette.paperHex} (${palette.mood})`
      );
    }
  }

  const tsLines = [
    `// AUTO-GENERATED by scripts/optimize-media.mjs — do not edit manually.`,
    `import type { PortfolioCategoryId } from '../utils/photoDiscovery';`,
    `import type { AmbientPaperPalette } from '../utils/ambientPaperTone';`,
    ``,
    `export interface GeneratedPhotoMedia {`,
    `  key: string;`,
    `  category: PortfolioCategoryId;`,
    `  stem: string;`,
    `  canonicalSrc: string;`,
    `  mobileSrc: string;`,
    `  webpSrcSet: string;`,
    `  avifSrcSet: string;`,
    `  width: number;`,
    `  height: number;`,
    `  aspectRatio: number;`,
    `  lqip: string;`,
    `  palette: AmbientPaperPalette;`,
    `}`,
    ``,
    `export const GENERATED_MEDIA_LIST: readonly GeneratedPhotoMedia[] = [`,
  ];

  for (const e of entries) {
    tsLines.push(
      `  {`,
      `    key: ${JSON.stringify(e.key)},`,
      `    category: ${JSON.stringify(e.category)},`,
      `    stem: ${JSON.stringify(e.stem)},`,
      `    canonicalSrc: ${JSON.stringify(e.canonicalSrc)},`,
      `    mobileSrc: ${JSON.stringify(e.mobileSrc)},`,
      `    webpSrcSet: ${JSON.stringify(e.webpSrcSet)},`,
      `    avifSrcSet: ${JSON.stringify(e.avifSrcSet)},`,
      `    width: ${e.width},`,
      `    height: ${e.height},`,
      `    aspectRatio: ${e.aspectRatio},`,
      `    lqip: ${JSON.stringify(e.lqip)},`,
      `    palette: {`,
      `      paperHex: ${JSON.stringify(e.paperHex)},`,
      `      auraRgb: ${JSON.stringify(e.auraRgb)},`,
      `      auraOpacity: ${e.auraOpacity},`,
      `      mood: ${JSON.stringify(e.mood)},`,
      `    },`,
      `  },`
    );
  }

  tsLines.push(`] as const;`, ``);
  fs.writeFileSync(GENERATED_MEDIA_PATH, tsLines.join('\n'), 'utf8');

  console.log(
    `\nSummary (${entries.length} photos): canonical=${(totalCanonical / 1024).toFixed(0)}KB | 1200w=${(total1200Webp / 1024).toFixed(0)}KB | 640w=${(total640Webp / 1024).toFixed(0)}KB`
  );
}

async function main() {
  await optimizeLogo();
  await optimizePhotos();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
