export interface EditorialWordToken {
  text: string;
  delayMs: number;
  trailingSpace: boolean;
}

export interface EditorialRevealOptions {
  startDelayMs?: number;
  stepMs?: number;
}

/**
 * Splits editorial copy into word tokens with smooth progressive animation delays
 * so sentences flow onto the canvas in a calm ~1s calligraphic cadence without JS timers.
 */
export function buildEditorialWordTokens(
  text: string,
  options: EditorialRevealOptions = {}
): { tokens: EditorialWordToken[]; nextDelayMs: number } {
  const startDelayMs = options.startDelayMs ?? 0;
  const stepMs = options.stepMs ?? 11;
  const words = text.trim().split(/\s+/).filter(Boolean);

  const tokens: EditorialWordToken[] = words.map((word, index) => ({
    text: word,
    delayMs: Math.round(startDelayMs + index * stepMs),
    trailingSpace: index < words.length - 1,
  }));

  return {
    tokens,
    nextDelayMs: Math.round(startDelayMs + words.length * stepMs),
  };
}
