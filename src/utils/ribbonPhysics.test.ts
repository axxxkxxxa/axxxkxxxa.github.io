import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampValue,
  computeCoverFrameSize,
  computeParallaxShiftPx,
  computeRibbonCardSize,
  computeThrowDistance,
  findClosestCardIndex,
  stepRibbonMotion,
} from './ribbonPhysics';

test('computeCoverFrameSize produces restrained horizontal 3:2 proportions on both desktop and mobile', () => {
  const desktop = computeCoverFrameSize(1440, 900);
  assert.equal(desktop.isMobileLayout, false);
  assert.ok(desktop.width <= 820, `expected desktop width <= 820, got ${desktop.width}`);
  assert.ok(desktop.height <= 520, `expected desktop height <= 520, got ${desktop.height}`);
  assert.ok(Math.abs(desktop.width / desktop.height - 1.5) < 0.03);

  const mobile = computeCoverFrameSize(390, 844);
  assert.equal(mobile.isMobileLayout, true);
  assert.ok(mobile.width > mobile.height, `expected horizontal mobile frame, got ${mobile.width}x${mobile.height}`);
  assert.ok(mobile.width <= 362, `expected mobile width <= 362, got ${mobile.width}`);
  assert.ok(Math.abs(mobile.width / mobile.height - 1.5) < 0.03);
});

test('computeRibbonCardSize respects natural aspect ratios and viewport bounds', () => {
  const landscape = computeRibbonCardSize(1.5, 1440, 900, 500);
  assert.ok(landscape.width > landscape.height);
  assert.ok(landscape.height <= 520);
  assert.ok(landscape.width <= 1440 * 0.62 + 1);

  const portrait = computeRibbonCardSize(0.75, 390, 844, 420);
  assert.ok(portrait.height > portrait.width);
  assert.ok(portrait.width <= 390 * 0.8 + 1);
});

test('stepRibbonMotion approaches target smoothly and settles cleanly', () => {
  const step1 = stepRibbonMotion(0, 500, 0.1, 0.1);
  assert.equal(step1.settled, false);
  assert.equal(step1.nextX, 50);

  const settled = stepRibbonMotion(499.95, 500, 0.1, 0.1);
  assert.equal(settled.settled, true);
  assert.equal(settled.nextX, 500);
});

test('computeThrowDistance bounds rapid gesture inertia safely', () => {
  assert.equal(computeThrowDistance(0), 0);
  assert.equal(computeThrowDistance(10, 270, 880), 880);
  assert.equal(computeThrowDistance(-10, 270, 880), -880);
  assert.equal(computeThrowDistance(Number.NaN), 0);
});

test('findClosestCardIndex identifies the centered photograph accurately', () => {
  const centers = [300, 920, 1540, 2100];
  assert.equal(findClosestCardIndex(centers, 280), 0);
  assert.equal(findClosestCardIndex(centers, 950), 1);
  assert.equal(findClosestCardIndex(centers, 1980), 3);
  assert.equal(findClosestCardIndex([], 500), 0);
});

test('computeParallaxShiftPx stays bounded and zero at viewport center', () => {
  assert.equal(computeParallaxShiftPx(720, 720, 1440, 22), 0);
  assert.ok(computeParallaxShiftPx(1440, 720, 1440, 22) < 0);
  assert.ok(computeParallaxShiftPx(0, 720, 1440, 22) > 0);
  assert.equal(clampValue(10, 20, 5), 20);
});
