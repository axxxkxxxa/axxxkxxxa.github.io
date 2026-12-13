import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTransitionVisualState,
  createContinuousScrollEngine,
} from './galleryScrollPhysics';

test('slow trackpad scroll continuously scrubs progress from half to whole without jumping', () => {
  const engine = createContinuousScrollEngine({ wheelSpanPx: 360, snapDelayMs: 140 });

  // Gentle finger scroll of 180px = 0.50 (halfway revealed!)
  engine.applyWheel(0, 60, 0, 100);
  engine.applyWheel(0, 60, 0, 120);
  engine.applyWheel(0, 60, 0, 140);

  assert.equal(Number(engine.getState().target.toFixed(2)), 0.5);

  // Smooth lerp approaches 0.5 gracefully while still within the active scroll window (< 140ms)
  for (let i = 0; i < 6; i++) {
    engine.tick(140 + i * 16, 16);
  }
  const midPos = engine.getState().position;
  assert.ok(midPos > 0.2 && midPos < 0.5, `Expected smooth mid lerp, got ${midPos}`);

  // After idle pause (> 140ms), magnetic snap commits cleanly to 1.0
  engine.tick(340, 16);
  assert.equal(engine.getState().target, 1);
});

test('small gentle scroll below commit threshold magnetically springs back to current frame', () => {
  const engine = createContinuousScrollEngine({
    wheelSpanPx: 400,
    snapDelayMs: 120,
    commitThreshold: 0.2,
  });

  // Only 40px scroll (0.10 < 0.20)
  engine.applyWheel(0, 40, 0, 100);
  assert.equal(Number(engine.getState().target.toFixed(2)), 0.1);

  // After idle pause, snaps back to 0
  engine.tick(260, 16);
  assert.equal(engine.getState().target, 0);
});

test('strong MacBook trackpad flick with long inertia tail advances strictly 1 frame', () => {
  const engine = createContinuousScrollEngine({ wheelSpanPx: 320, snapDelayMs: 130 });

  // Fast initial flick packets
  engine.applyWheel(0, 90, 0, 100);
  engine.applyWheel(0, 110, 0, 116);
  engine.applyWheel(0, 95, 0, 132);
  assert.equal(engine.getState().target, 1);
  assert.equal(engine.getState().snappedForGesture, true);

  // Long decaying macOS inertia tail should NOT push into frame 2
  const inertia = [70, 52, 38, 28, 20, 14, 10, 7, 4];
  let t = 150;
  for (const dy of inertia) {
    engine.applyWheel(0, dy, 0, t);
    t += 40;
  }
  assert.equal(engine.getState().target, 1);

  // After user pauses (> 165ms), a fresh flick smoothly advances to frame 2
  engine.applyWheel(0, 110, 0, t + 220);
  assert.equal(engine.getState().target, 2);
});

test('mobile horizontal touch drag scrubs cleanly and snaps by distance or velocity', () => {
  const engine = createContinuousScrollEngine({ commitThreshold: 0.2 });

  engine.beginTouchDrag();
  engine.updateTouchDrag(-160, 320); // Halfway left -> +0.5
  assert.equal(Number(engine.getState().target.toFixed(2)), 0.5);

  engine.endTouchDrag(-0.1); // Released at 0.5 -> commits to 1
  assert.equal(engine.getState().target, 1);

  // Fast short right flick from frame 1 -> snaps back to 0
  engine.snapImmediately();
  engine.beginTouchDrag();
  engine.updateTouchDrag(36, 320); // ~11% right
  engine.endTouchDrag(0.55); // Fast rightward velocity
  assert.equal(engine.getState().target, 0);
});

test('computeTransitionVisualState keeps desktop height strictly constant while morphing width between portrait and landscape', () => {
  const ratios = [0.75, 1.5]; // Portrait 3:4 -> Landscape 3:2
  const stageH = 560;
  const stageW = 1200;

  const atStart = computeTransitionVisualState(0, 1, ratios, stageH, stageW);
  const atHalf = computeTransitionVisualState(0.5, 1, ratios, stageH, stageW);
  const atEnd = computeTransitionVisualState(1, 1, ratios, stageH, stageW);

  assert.equal(atStart.frame.height, 560);
  assert.equal(atHalf.frame.height, 560);
  assert.equal(atEnd.frame.height, 560);

  assert.equal(atStart.frame.width, 420);
  assert.equal(atEnd.frame.width, 840);
  assert.equal(atHalf.frame.width, 630);
  assert.equal(atHalf.underIndex, 0);
  assert.equal(atHalf.overIndex, 1);
  assert.equal(atHalf.reveal, 0.5);
  assert.equal(atHalf.curtainDirection, 1);
});

test('computeTransitionVisualState reverses curtain cleanly when scrolling upward', () => {
  const ratios = [0.75, 1.5];
  const backwardHalf = computeTransitionVisualState(0.5, -1, ratios, 560, 1200);

  assert.equal(backwardHalf.underIndex, 1);
  assert.equal(backwardHalf.overIndex, 0);
  assert.equal(backwardHalf.reveal, 0.5);
  assert.equal(backwardHalf.curtainDirection, -1);
});

test('resetTo cleanly resets continuous position and gesture state for category switching', () => {
  const engine = createContinuousScrollEngine();
  engine.step(1, 'vertical');
  engine.tick(100, 16);
  engine.resetTo(0);

  assert.equal(engine.getState().position, 0);
  assert.equal(engine.getState().target, 0);
  assert.equal(engine.getState().gestureAnchor, 0);
  assert.equal(engine.getState().snappedForGesture, false);
});

test('subscribe wakes rAF on user input and hasPendingWork returns false once settled', () => {
  const engine = createContinuousScrollEngine({ lerpFactor: 0.4 });
  let wakeCount = 0;
  const unsubscribe = engine.subscribe(() => {
    wakeCount += 1;
  });

  assert.equal(engine.hasPendingWork(), false);

  engine.step(1, 'vertical');
  assert.equal(wakeCount, 1);
  assert.equal(engine.hasPendingWork(), true);

  let now = 100;
  for (let i = 0; i < 60; i += 1) {
    now += 16;
    engine.tick(now, 16);
  }
  assert.equal(engine.getState().position, 1);
  assert.equal(engine.hasPendingWork(), false);

  unsubscribe();
  engine.step(1, 'vertical');
  assert.equal(wakeCount, 1);
});
