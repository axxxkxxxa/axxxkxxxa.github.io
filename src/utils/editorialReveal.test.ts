import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEditorialWordTokens } from './editorialReveal';

test('buildEditorialWordTokens preserves words, spacing, and monotonic delays', () => {
  const { tokens, nextDelayMs } = buildEditorialWordTokens(
    'Karina Aleksandrova is a photographer.',
    { startDelayMs: 40, stepMs: 10 }
  );

  assert.equal(tokens.length, 5);
  assert.deepEqual(
    tokens.map((t) => t.text),
    ['Karina', 'Aleksandrova', 'is', 'a', 'photographer.']
  );
  assert.deepEqual(
    tokens.map((t) => t.delayMs),
    [40, 50, 60, 70, 80]
  );
  assert.equal(tokens[0].trailingSpace, true);
  assert.equal(tokens[4].trailingSpace, false);
  assert.equal(nextDelayMs, 90);
});

test('buildEditorialWordTokens handles empty or whitespace-only text safely', () => {
  const { tokens, nextDelayMs } = buildEditorialWordTokens('   ', {
    startDelayMs: 120,
    stepMs: 12,
  });

  assert.equal(tokens.length, 0);
  assert.equal(nextDelayMs, 120);
});
