import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackgroundWarmupOrder,
  selectPreloadSrcSet,
} from './preloadPortfolio';

test('selectPreloadSrcSet prefers AVIF when supported and falls back to WebP', () => {
  const sample = {
    avifSrcSet: '/media/a-800.avif 800w',
    webpSrcSet: '/media/a-800.webp 800w',
  };
  assert.equal(selectPreloadSrcSet(sample, true), sample.avifSrcSet);
  assert.equal(selectPreloadSrcSet(sample, false), sample.webpSrcSet);
});

test('buildBackgroundWarmupOrder interleaves opening frames across all categories without duplicates', () => {
  const order = buildBackgroundWarmupOrder('fantasy');
  assert.ok(order.length >= 10, 'expected all portfolio works in warmup order');
  assert.equal(order[0].category, 'fantasy');

  const firstThreeCategories = new Set(order.slice(0, 3).map((w) => w.category));
  assert.equal(firstThreeCategories.size, 3, 'expected first 3 warmed works to cover all 3 categories');

  const uniqueKeys = new Set(order.map((w) => w.key));
  assert.equal(uniqueKeys.size, order.length, 'expected no duplicate work keys');
});
