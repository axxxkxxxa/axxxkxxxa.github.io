import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDotMatrixRgbCells,
  DOT_RGB_BURST_DURATION_MS,
} from './dotMatrixRgb';

test('DOT_RGB_BURST_DURATION_MS is a finite ~2 second burst', () => {
  assert.equal(DOT_RGB_BURST_DURATION_MS, 2000);
});

test('buildDotMatrixRgbCells preserves exact label characters and count', () => {
  const infoCells = buildDotMatrixRgbCells('INFO');
  assert.equal(infoCells.map((c) => c.char).join(''), 'INFO');
  assert.equal(infoCells.length, 4);

  const dialogueCells = buildDotMatrixRgbCells('DIALOGUE');
  assert.equal(dialogueCells.map((c) => c.char).join(''), 'DIALOGUE');
  assert.equal(dialogueCells.length, 8);
});

test('adjacent characters use distinct holographic variants and non-monotonic delays (no linear sweep)', () => {
  for (const label of ['INFO', 'DIALOGUE']) {
    const cells = buildDotMatrixRgbCells(label);

    for (let i = 1; i < cells.length; i += 1) {
      assert.notEqual(
        cells[i].variant,
        cells[i - 1].variant,
        `${label}[${i}] must not repeat neighbor variant`,
      );
      assert.notEqual(
        cells[i].durationMs,
        cells[i - 1].durationMs,
        `${label}[${i}] must not share neighbor duration`,
      );
    }

    const delays = cells.map((c) => c.delayMs);
    const isStrictlyAscending = delays.every(
      (value, idx) => idx === 0 || value > delays[idx - 1],
    );
    const isStrictlyDescending = delays.every(
      (value, idx) => idx === 0 || value < delays[idx - 1],
    );

    assert.equal(isStrictlyAscending, false, `${label} delays should not be linear ascending`);
    assert.equal(isStrictlyDescending, false, `${label} delays should not be linear descending`);
  }
});

test('buildDotMatrixRgbCells is deterministic for identical labels', () => {
  assert.deepEqual(
    buildDotMatrixRgbCells('INFO'),
    buildDotMatrixRgbCells('INFO'),
  );
  assert.deepEqual(
    buildDotMatrixRgbCells('DIALOGUE'),
    buildDotMatrixRgbCells('DIALOGUE'),
  );
});
