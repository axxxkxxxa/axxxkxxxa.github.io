interface DotMatrixRgbTextProps {
  label: string;
}

/**
 * Renders miniature dot-matrix typography with a crisp LED-matrix RGB
 * chromatic scan wave that sweeps left-to-right across the dots on hover.
 * Letters stay locked rock-steady (zero scroll or vertical jump).
 */
export function DotMatrixRgbText({ label }: DotMatrixRgbTextProps) {
  return (
    <span className="dot-rgb-root">
      {/* Preserves natural layout footprint & accessible text */}
      <span className="dot-rgb-base">{label}</span>

      {/* Subtle optical subpixel R / B micro-fringe for authentic LED-matrix feel */}
      <span aria-hidden="true" className="dot-rgb-echo dot-rgb-echo-r">
        {label}
      </span>
      <span aria-hidden="true" className="dot-rgb-echo dot-rgb-echo-b">
        {label}
      </span>

      {/* Primary sweeping RGB LED chromatic scan wave masked strictly to the dot glyphs */}
      <span aria-hidden="true" className="dot-rgb-wave">
        {label}
      </span>
    </span>
  );
}
