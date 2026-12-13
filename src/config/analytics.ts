/**
 * Google Analytics 4 Measurement ID (format: "G-XXXXXXXXXX").
 *
 * Get your free ID in 1 minute at https://analytics.google.com:
 *   Admin -> Data Streams -> Web -> copy "Measurement ID" (starts with G-)
 *
 * You can either paste it directly into DEFAULT_GA_MEASUREMENT_ID below
 * or set VITE_GA_MEASUREMENT_ID in your build environment / GitHub Actions.
 */
const DEFAULT_GA_MEASUREMENT_ID = 'G-N5FFTTWL3V';

export const GA_MEASUREMENT_ID: string =
  (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() ||
  DEFAULT_GA_MEASUREMENT_ID;
