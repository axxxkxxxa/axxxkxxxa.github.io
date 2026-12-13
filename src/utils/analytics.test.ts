import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidGaMeasurementId,
  sanitizeAnalyticsParams,
} from './analytics';

test('isValidGaMeasurementId accepts real GA4 IDs and rejects empty or malformed values', () => {
  assert.equal(isValidGaMeasurementId('G-1234ABCD56'), true);
  assert.equal(isValidGaMeasurementId('  G-9XYZ8877  '), true);
  assert.equal(isValidGaMeasurementId(''), false);
  assert.equal(isValidGaMeasurementId('UA-123456-1'), false);
  assert.equal(isValidGaMeasurementId('G-12'), false);
  assert.equal(isValidGaMeasurementId(undefined), false);
});

test('sanitizeAnalyticsParams drops empty/invalid values and trims long strings cleanly', () => {
  const result = sanitizeAnalyticsParams({
    category: '  close-focus  ',
    artwork_title: 'SOLAR BREAK',
    frame_index: 3,
    empty: '   ',
    missing: undefined,
    badNum: Number.NaN,
  });

  assert.deepEqual(result, {
    category: 'close-focus',
    artwork_title: 'SOLAR BREAK',
    frame_index: 3,
  });
});
