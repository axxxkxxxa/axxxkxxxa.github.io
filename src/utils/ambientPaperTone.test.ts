import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PAPER_PALETTE,
  extractAmbientMoodFromPixels,
  rgbToHsl,
} from './ambientPaperTone.ts';

function makeSolidPixels(r: number, g: number, b: number, count = 64): Uint8ClampedArray {
  const arr = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    arr[i * 4] = r;
    arr[i * 4 + 1] = g;
    arr[i * 4 + 2] = b;
    arr[i * 4 + 3] = 255;
  }
  return arr;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

test('returns default ivory palette for empty pixel buffers', () => {
  const res = extractAmbientMoodFromPixels(new Uint8ClampedArray(0));
  assert.deepEqual(res, DEFAULT_PAPER_PALETTE);
});

test('shifts monochrome / B&W photography toward cool gallery silver-stone paper', () => {
  const bw = makeSolidPixels(92, 92, 92);
  const res = extractAmbientMoodFromPixels(bw);

  assert.equal(res.mood, 'monochrome');
  assert.notEqual(res.paperHex, DEFAULT_PAPER_PALETTE.paperHex);
  const rgb = hexToRgb(res.paperHex);
  const { l, s } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  assert.ok(l >= 0.91 && l <= 0.97, `expected high archival lightness, got ${l}`);
  assert.ok(s <= 0.1, `expected quiet monochrome saturation, got ${s}`);
});

test('extracts warm archival honey-parchment whisper from amber / yolk tones', () => {
  const warmAmber = makeSolidPixels(224, 138, 28);
  const res = extractAmbientMoodFromPixels(warmAmber);

  assert.equal(res.mood, 'warm');
  const rgb = hexToRgb(res.paperHex);
  const { l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  assert.ok(rgb.r > rgb.b, `warm mood paper should have R > B, got ${res.paperHex}`);
  assert.ok(l >= 0.91 && l <= 0.97, `paper must stay in bright archival corridor, got ${l}`);
});

test('extracts cool misty pearl paper from teal-blue condensation tones', () => {
  const coolBlue = makeSolidPixels(68, 128, 152);
  const res = extractAmbientMoodFromPixels(coolBlue);

  assert.equal(res.mood, 'cool');
  const rgb = hexToRgb(res.paperHex);
  const { l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  assert.ok(rgb.b >= rgb.r, `cool mood paper should lean cool (B >= R), got ${res.paperHex}`);
  assert.ok(l >= 0.91 && l <= 0.97, `paper must stay bright archival, got ${l}`);
});

test('extracts subtle lilac tint from botanical purple frames without oversaturating', () => {
  const lilac = makeSolidPixels(142, 108, 178);
  const res = extractAmbientMoodFromPixels(lilac);

  assert.equal(res.mood, 'cool');
  const rgb = hexToRgb(res.paperHex);
  const { l, s } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  assert.ok(rgb.b > rgb.g, `lilac mood should retain gentle violet warmth, got ${res.paperHex}`);
  assert.ok(l >= 0.91 && l <= 0.97, `paper lightness must stay bright, got ${l}`);
  assert.ok(s <= 0.35, `paper saturation must remain ultra-refined, got ${s}`);
});
