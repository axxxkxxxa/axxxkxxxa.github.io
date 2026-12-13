export const DOT_RGB_BURST_DURATION_MS = 2000;

export type DotMatrixRgbVariant = 0 | 1 | 2 | 3;

export interface DotMatrixRgbCharCell {
  char: string;
  index: number;
  variant: DotMatrixRgbVariant;
  durationMs: number;
  delayMs: number;
}

/**
 * Mutually incommensurate (non-harmonic) foil-drift durations & scrambled
 * negative phases so holographic iridescent glints catch individual dot-matrix
 * characters asynchronously at independent diagonal angles (never a linear sweep).
 */
const COPRIME_DURATIONS_MS = [1480, 2140, 1730, 2390, 1890, 1590, 2270, 1970] as const;
const SCRAMBLED_PHASES = [0.67, 0.19, 0.89, 0.43, 0.11, 0.74, 0.51, 0.29] as const;
const VARIANT_PATTERN: readonly DotMatrixRgbVariant[] = [2, 0, 3, 1, 0, 2, 1, 3];

export function buildDotMatrixRgbCells(label: string): DotMatrixRgbCharCell[] {
  let seed = 17;
  for (let i = 0; i < label.length; i += 1) {
    seed = (seed * 31 + label.charCodeAt(i)) % 997;
  }

  const chars = Array.from(label);
  const cells: DotMatrixRgbCharCell[] = [];

  for (let index = 0; index < chars.length; index += 1) {
    const slot = (index * 3 + seed) % COPRIME_DURATIONS_MS.length;
    const durationMs = COPRIME_DURATIONS_MS[slot];
    const phase = SCRAMBLED_PHASES[(index * 5 + seed) % SCRAMBLED_PHASES.length];
    const delayMs = -Math.round(durationMs * phase);

    let variant = VARIANT_PATTERN[(index + seed) % VARIANT_PATTERN.length];
    if (index > 0 && cells[index - 1].variant === variant) {
      variant = (((variant + 1) % 4) as DotMatrixRgbVariant);
    }

    cells.push({
      char: chars[index],
      index,
      variant,
      durationMs,
      delayMs,
    });
  }

  return cells;
}
