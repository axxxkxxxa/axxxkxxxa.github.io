import { useMemo } from 'react';
import { buildDotMatrixRgbCells } from '../utils/dotMatrixRgb';

interface DotMatrixRgbTextProps {
  label: string;
}

/**
 * Renders miniature dot-matrix typography with an organic, asynchronous
 * per-character RGB LED matrix shimmer (no linear marquee scroll).
 * Letters stay locked rock-steady with zero layout shift.
 */
export function DotMatrixRgbText({ label }: DotMatrixRgbTextProps) {
  const cells = useMemo(() => buildDotMatrixRgbCells(label), [label]);

  return (
    <span className="dot-rgb-root">
      {/* Preserves natural layout footprint & calm solid ink/rose resting state */}
      <span className="dot-rgb-base">{label}</span>

      {/* Per-character asynchronous RGB micro-LED matrix layer */}
      <span aria-hidden="true" className="dot-rgb-matrix">
        {cells.map((cell) => (
          <span
            key={cell.index}
            className={`dot-rgb-char dot-rgb-char-v${cell.variant}`}
            style={{
              animationDuration: `${cell.durationMs}ms`,
              animationDelay: `${cell.delayMs}ms`,
            }}
          >
            {cell.char === ' ' ? '\u00A0' : cell.char}
          </span>
        ))}
      </span>
    </span>
  );
}
