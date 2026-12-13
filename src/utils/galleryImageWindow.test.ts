import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeActiveWindowIndices,
  selectInitialPreloadUrls,
} from './galleryImageWindow';

test('computeActiveWindowIndices caps mounted frames to 2*radius+1 even for 200 photos', () => {
  const windowAtStart = computeActiveWindowIndices(0, 200, 2);
  assert.deepEqual(windowAtStart, [0, 1, 199, 2, 198]);
  assert.equal(windowAtStart.length, 5);

  const windowInMiddle = computeActiveWindowIndices(75, 200, 2);
  assert.deepEqual(windowInMiddle, [75, 76, 74, 77, 73]);
  assert.equal(windowInMiddle.length, 5);
});

test('computeActiveWindowIndices deduplicates cleanly on small categories', () => {
  assert.deepEqual(computeActiveWindowIndices(0, 4, 2), [0, 1, 3, 2]);
  assert.deepEqual(computeActiveWindowIndices(0, 1, 2), [0]);
  assert.deepEqual(computeActiveWindowIndices(0, 0, 2), []);
});

test('selectInitialPreloadUrls pins all category covers and warms active window only', () => {
  const urlsByCategory = {
    'close-focus': Array.from({ length: 80 }, (_, i) => `/cf/${i}.webp`),
    outdoor: Array.from({ length: 60 }, (_, i) => `/out/${i}.webp`),
    fantasy: Array.from({ length: 60 }, (_, i) => `/fan/${i}.webp`),
  };

  const { preloadUrls, pinnedCoverUrls } = selectInitialPreloadUrls(
    urlsByCategory,
    'close-focus',
    2
  );

  // All 3 category covers are pinned
  assert.deepEqual(pinnedCoverUrls, ['/cf/0.webp', '/out/0.webp', '/fan/0.webp']);
  // Out of 200 photos, only 3 covers + 4 neighbors = 7 images decode up front
  assert.equal(preloadUrls.length, 7);
  assert.ok(preloadUrls.includes('/cf/0.webp'));
  assert.ok(preloadUrls.includes('/cf/1.webp'));
  assert.ok(preloadUrls.includes('/cf/79.webp'));
  assert.ok(preloadUrls.includes('/out/0.webp'));
  assert.ok(preloadUrls.includes('/fan/0.webp'));
});
