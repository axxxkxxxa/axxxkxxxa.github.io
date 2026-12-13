import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeBrandFlightTransform,
  computePreloadProgress,
  formatPreloaderCounter,
} from './assetPreloader.ts';

test('computePreloadProgress clamps cleanly between 0 and 1', () => {
  assert.equal(computePreloadProgress(0, 20), 0);
  assert.equal(computePreloadProgress(10, 20), 0.5);
  assert.equal(computePreloadProgress(20, 20), 1);
  assert.equal(computePreloadProgress(25, 20), 1);
  assert.equal(computePreloadProgress(0, 0), 1);
});

test('formatPreloaderCounter zero-pads 00..99 and formats 100 cleanly', () => {
  assert.equal(formatPreloaderCounter(0), '00');
  assert.equal(formatPreloaderCounter(0.07), '07');
  assert.equal(formatPreloaderCounter(0.486), '49');
  assert.equal(formatPreloaderCounter(1), '100');
  assert.equal(formatPreloaderCounter(1.4), '100');
});

test('computeBrandFlightTransform maps center-to-center translation and exact scale', () => {
  // Desktop centered hero wordmark (340x132.45) flying to TopBar target (160x62.33)
  const start = { left: 550, top: 384, width: 340, height: 132.45 };
  const end = { left: 640, top: 12.83, width: 160, height: 62.33 };

  const flight = computeBrandFlightTransform(start, end);
  assert.equal(flight.dx, 0);
  assert.ok(flight.dy < -400 && flight.dy > -420, `expected upward flight dy, got ${flight.dy}`);
  assert.equal(flight.scale, Number((160 / 340).toFixed(4)));
});

test('computeBrandFlightTransform returns identity transform for empty rects', () => {
  const flight = computeBrandFlightTransform(
    { left: 0, top: 0, width: 0, height: 0 },
    { left: 100, top: 20, width: 140, height: 54 }
  );
  assert.deepEqual(flight, { dx: 0, dy: 0, scale: 1 });
});
