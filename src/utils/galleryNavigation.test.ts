import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFrameDimensions,
  createTrackpadWheelController,
  evaluateHorizontalSwipe,
  formatFrameNumber,
  wrapIndex,
} from './galleryNavigation';

test('wrapIndex wraps smoothly in both directions', () => {
  assert.equal(wrapIndex(0, 1, 6), 1);
  assert.equal(wrapIndex(5, 1, 6), 0);
  assert.equal(wrapIndex(0, -1, 6), 5);
  assert.equal(wrapIndex(3, -1, 6), 2);
});

test('formatFrameNumber zero-pads single digits', () => {
  assert.equal(formatFrameNumber(0), '01');
  assert.equal(formatFrameNumber(5), '06');
  assert.equal(formatFrameNumber(9), '10');
});

test('computeFrameDimensions locks height across portrait and landscape on desktop', () => {
  const portrait = computeFrameDimensions(560, 1180, 3 / 4);
  const landscape = computeFrameDimensions(560, 1180, 3 / 2);

  assert.equal(portrait.height, 560);
  assert.equal(landscape.height, 560);
  assert.equal(portrait.isHeightLocked, true);
  assert.equal(landscape.isHeightLocked, true);
  assert.equal(portrait.width, 420);
  assert.equal(landscape.width, 840);
});

test('computeFrameDimensions safely constrains wide photo on narrow mobile width', () => {
  const mobileLandscape = computeFrameDimensions(450, 340, 3 / 2);
  assert.equal(mobileLandscape.width, 340);
  assert.equal(mobileLandscape.height, 227);
  assert.equal(mobileLandscape.isHeightLocked, false);
});

test('MacBook trackpad inertia tail does not trigger double-skip', () => {
  const ctrl = createTrackpadWheelController({
    threshold: 44,
    cooldownMs: 500,
    gestureGapMs: 150,
  });

  // Initial flick ramp-up -> triggers exactly once
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 20, timestamp: 100 }), 0);
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 32, timestamp: 116 }), 1);

  // Events during cooldown
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 28, timestamp: 140 }), 0);
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 16, timestamp: 300 }), 0);
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 10, timestamp: 500 }), 0);

  // Decaying inertia tail AFTER cooldown expires (within 150ms of previous packet)
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 9, timestamp: 620 }), 0);
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 7, timestamp: 660 }), 0);
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 5, timestamp: 700 }), 0);

  // Clear pause (> 150ms), then second intentional flick -> triggers cleanly
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 50, timestamp: 920 }), 1);
});

test('MacBook trackpad immediate re-acceleration after cooldown triggers next frame', () => {
  const ctrl = createTrackpadWheelController({
    threshold: 44,
    cooldownMs: 400,
    gestureGapMs: 150,
  });

  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 55, timestamp: 100 }), 1);
  // Decaying tail inside cooldown
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 6, timestamp: 450 }), 0);
  // Fresh strong flick right after cooldown without waiting full gap
  assert.equal(ctrl.handleWheel({ deltaX: 0, deltaY: 48, timestamp: 530 }), 1);
});

test('evaluateHorizontalSwipe recognizes left/right mobile swipes and rejects vertical jitter', () => {
  // Left swipe -> next (+1)
  assert.deepEqual(evaluateHorizontalSwipe(280, 400, 190, 412, 180), {
    direction: 1,
    isHorizontalIntent: true,
  });

  // Right swipe -> prev (-1)
  assert.deepEqual(evaluateHorizontalSwipe(120, 400, 210, 395, 200), {
    direction: -1,
    isHorizontalIntent: true,
  });

  // Fast short flick -> still triggers via velocity
  assert.deepEqual(evaluateHorizontalSwipe(200, 400, 170, 402, 60), {
    direction: 1,
    isHorizontalIntent: true,
  });

  // Predominantly vertical drag -> rejected
  assert.deepEqual(evaluateHorizontalSwipe(200, 400, 215, 310, 160), {
    direction: 0,
    isHorizontalIntent: false,
  });
});
