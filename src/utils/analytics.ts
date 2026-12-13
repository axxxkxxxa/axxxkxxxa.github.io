export type PortfolioAnalyticsEvent =
  | 'select_category'
  | 'view_artwork'
  | 'open_info'
  | 'click_dialogue_telegram'
  | 'click_contact_email'
  | 'click_info_telegram';

type GtagCommand =
  | ['js', Date]
  | ['config', string, Record<string, unknown>?]
  | ['event', string, Record<string, unknown>?];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: GtagCommand) => void;
  }
}

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{6,16}$/i;

let activeMeasurementId: string | null = null;
let initialized = false;

/**
 * Validates a Google Analytics 4 Measurement ID (e.g. "G-AB12CD34EF").
 */
export function isValidGaMeasurementId(value: string | undefined | null): boolean {
  if (!value) return false;
  return GA_MEASUREMENT_ID_PATTERN.test(value.trim());
}

/**
 * Normalizes event parameters so only clean primitive values are sent to GA4.
 */
export function sanitizeAnalyticsParams(
  params?: Record<string, string | number | undefined>
): Record<string, string | number> {
  if (!params) return {};
  const clean: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) clean[key] = trimmed.slice(0, 120);
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Initializes Google Analytics 4 (gtag.js) once when a valid Measurement ID is provided.
 * Safely no-ops when unconfigured so development and preview stay silent with zero network errors.
 */
export function initAnalytics(measurementId: string): boolean {
  const cleanId = measurementId.trim();
  if (!isValidGaMeasurementId(cleanId)) {
    return false;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (initialized && activeMeasurementId === cleanId) {
    return true;
  }

  activeMeasurementId = cleanId;
  initialized = true;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: GtagCommand) {
      window.dataLayer?.push(args);
    };
  }

  window.gtag('js', new Date());
  // Disable automatic initial page_view so SPA route changes send exact deduplicated views
  window.gtag('config', cleanId, {
    send_page_view: false,
  });

  const scriptId = 'ga4-gtag-script';
  const injectGtagScript = () => {
    const existingGtagScript =
      document.getElementById(scriptId) ||
      document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
    if (existingGtagScript) return;
    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`;
    document.head.appendChild(script);
  };

  // Defer third-party analytics out of the critical path (load + 2.5s OR first user interaction)
  let scriptScheduled = false;
  let timerId: number | null = null;
  const triggerOnce = () => {
    if (scriptScheduled) return;
    scriptScheduled = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    window.removeEventListener('pointerdown', triggerOnce);
    window.removeEventListener('keydown', triggerOnce);
    window.removeEventListener('wheel', triggerOnce);
    window.removeEventListener('touchstart', triggerOnce);
    injectGtagScript();
  };

  window.addEventListener('pointerdown', triggerOnce, { once: true, passive: true });
  window.addEventListener('keydown', triggerOnce, { once: true, passive: true });
  window.addEventListener('wheel', triggerOnce, { once: true, passive: true });
  window.addEventListener('touchstart', triggerOnce, { once: true, passive: true });

  const scheduleAfterLoad = () => {
    if (scriptScheduled) return;
    timerId = window.setTimeout(triggerOnce, 2500);
  };

  if (document.readyState === 'complete') {
    scheduleAfterLoad();
  } else {
    window.addEventListener('load', scheduleAfterLoad, { once: true });
  }

  return true;
}

/**
 * Sends a clean SPA virtual pageview whenever the visitor switches between
 * /, /close-focus, /outdoor, /fantasy, and /info.
 */
export function trackPageView(path: string, title: string): void {
  if (!initialized || !activeMeasurementId || typeof window === 'undefined') {
    return;
  }
  window.gtag?.('event', 'page_view', {
    page_path: path,
    page_title: title,
    page_location: window.location.href,
    send_to: activeMeasurementId,
  });
}

/**
 * Sends meaningful photographer portfolio engagement events to GA4.
 */
export function trackPortfolioEvent(
  eventName: PortfolioAnalyticsEvent,
  params?: Record<string, string | number | undefined>
): void {
  if (!initialized || !activeMeasurementId || typeof window === 'undefined') {
    return;
  }
  window.gtag?.('event', eventName, {
    ...sanitizeAnalyticsParams(params),
    send_to: activeMeasurementId,
  });
}
