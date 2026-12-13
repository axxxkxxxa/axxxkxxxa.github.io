interface SplitSliceTextProps {
  label: string;
}

/**
 * Renders pure single-layer text on touch devices (zero clip-path seams or jitter
 * during mobile photo swipes) and the staggered two-half kinetic split-slice flip
 * exclusively on hover-capable fine-pointer desktop devices.
 */
export function SplitSliceText({ label }: SplitSliceTextProps) {
  return (
    <>
      <span className="sr-only">{label}</span>

      {/* Touch-only pure single-layer text (shown via @media (hover: none), (pointer: coarse)) */}
      <span className="split-slice-plain" aria-hidden="true">
        {label}
      </span>

      {/* Desktop mouse-only split-slice kinetic flip */}
      <span className="split-slice-root" aria-hidden="true">
        {/* Sizing ghost keeps exact inline dimensions with zero layout shift */}
        <span className="invisible select-none">{label}</span>

        {/* Upper horizontal slice (leads) */}
        <span className="split-slice-band split-slice-top">
          <span className="split-slice-face split-slice-front">{label}</span>
          <span className="split-slice-face split-slice-back">{label}</span>
        </span>

        {/* Lower horizontal slice (follows with counter-twist stagger) */}
        <span className="split-slice-band split-slice-bottom">
          <span className="split-slice-face split-slice-front">{label}</span>
          <span className="split-slice-face split-slice-back">{label}</span>
        </span>
      </span>
    </>
  );
}
