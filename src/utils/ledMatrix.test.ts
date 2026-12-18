import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLedMessageColumns,
  LED_MATRIX_GLYPH_ROWS,
  wrapLedColumnIndex,
} from './ledMatrix';

test('buildLedMessageColumns encodes glyphs into 7-row binary columns with 1-col kerning', () => {
  // 'A' is 5 cols + 1 kerning col = 6 cols; ' ' is 3 cols + 1 kerning col = 4 cols
  const cols = buildLedMessageColumns('a ');
  assert.equal(cols.length, 10);
  for (const col of cols) {
    assert.equal(col.length, LED_MATRIX_GLYPH_ROWS);
  }
  // Kerning column after 'A' (index 5) must be blank
  assert.deepEqual(cols[5], [0, 0, 0, 0, 0, 0, 0]);
  // Middle bar of 'A' (row 3) is lit across all 5 glyph columns
  assert.deepEqual(
    cols.slice(0, 5).map((c) => c[3]),
    [1, 1, 1, 1, 1]
  );
});

test('buildLedMessageColumns falls back cleanly to space for unsupported glyphs', () => {
  const cols = buildLedMessageColumns('?');
  assert.equal(cols.length, 4);
  assert.ok(cols.every((col) => col.every((bit) => bit === 0)));
});

test('wrapLedColumnIndex handles positive and negative offsets safely', () => {
  assert.equal(wrapLedColumnIndex(0, 120), 0);
  assert.equal(wrapLedColumnIndex(125, 120), 5);
  assert.equal(wrapLedColumnIndex(-1, 120), 119);
  assert.equal(wrapLedColumnIndex(10, 0), 0);
});
