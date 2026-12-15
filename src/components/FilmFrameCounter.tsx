import { memo, useMemo, type RefObject } from 'react';

interface FilmFrameCounterProps {
  totalFrames: number;
  activeIndex: number;
  tensReelRef: RefObject<HTMLDivElement | null>;
  unitsReelRef: RefObject<HTMLDivElement | null>;
}

/**
 * Minimalist analog camera film-frame counter (01, 02, 03...) gliding inside
 * an invisible feathered vertical aperture in real-time lockstep with the
 * horizontal ribbon scroll — zero progress line, zero "/ total" suffix.
 */
export const FilmFrameCounter = memo(function FilmFrameCounter({
  totalFrames,
  activeIndex,
  tensReelRef,
  unitsReelRef,
}: FilmFrameCounterProps) {
  const safeTotal = Math.max(1, totalFrames);

  const { tensDigits, unitsDigits } = useMemo(() => {
    const maxTens = Math.floor(safeTotal / 10);
    const tens = Array.from({ length: maxTens + 1 }, (_, i) => String(i));
    const units = Array.from({ length: safeTotal }, (_, i) => String((i + 1) % 10));
    return { tensDigits: tens, unitsDigits: units };
  }, [safeTotal]);

  const formattedCurrent = String(
    Math.min(safeTotal, Math.max(1, activeIndex + 1))
  ).padStart(2, '0');

  return (
    <div
      data-testid="ribbon-counter"
      data-frame={formattedCurrent}
      aria-live="polite"
      aria-label={`Frame ${formattedCurrent}`}
      className="film-counter-wrap mt-2.5 inline-flex items-center justify-center select-none"
    >
      <span className="sr-only">{formattedCurrent}</span>
      <div aria-hidden="true" className="film-aperture">
        <div
          ref={tensReelRef}
          data-testid="film-reel-tens"
          className="film-digit-reel film-digit-reel--tens"
          style={{ transform: 'translate3d(0, 0px, 0)' }}
        >
          {tensDigits.map((digit, i) => (
            <span key={`t-${i}`} className="film-digit-cell">
              {digit}
            </span>
          ))}
        </div>
        <div
          ref={unitsReelRef}
          data-testid="film-reel-units"
          className="film-digit-reel"
          style={{ transform: 'translate3d(0, 0px, 0)' }}
        >
          {unitsDigits.map((digit, i) => (
            <span key={`u-${i}`} className="film-digit-cell">
              {digit}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
});
