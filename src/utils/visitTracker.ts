/**
 * Privacy-preserving visitor counter & live presence heartbeat client for «روبوت التعداد — دولة المنصة».
 *
 * Rules:
 *   - Never tracks `#admin`, `#owner`, or `#ops` panels.
 *   - Respects CookieConsent (`getConsent()?.analytics === false` -> skips analytics beacon).
 *   - Never sets cookies or writes identifiers to `localStorage`; uses ephemeral `sessionStorage` for unified session ID.
 *   - Distinguishes real visitors from automated tests/preview runners (`navigator.webdriver`, Cypress, Playwright, localhost).
 *   - Tracks unified session ID (`sessionId`), page views within the session (`pageview`), and active duration (`durationSec`).
 *   - Sends IANA timezone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) to enrich regional fallback,
 *     while Edge/CDN headers & IP resolution on the server provide exact city/governorate entry resolution.
 *   - Maintains a lightweight 45-second visibility-aware heartbeat for «العداد اللحظي» without inflating total visits.
 */
import { apiUrl } from './api';
import { getConsent } from '../components/CookieConsent';
import { sanitizeCensusSection, type CensusDevice } from './platformCensus';

const HEARTBEAT_MS = 45_000;
const SESSION_KEY = 'sham_census_sid';

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let lifecycleBound = false;
let latestParams: { section: string; country?: string; lang?: string } | null = null;
let inMemorySessionId: string | null = null;
let sessionVisitSent = false;
const visitedSections = new Set<string>();
let cachedGeoCoords: { lat: number; lon: number } | null = null;

function tryReadGrantedGeolocation(): void {
  if (typeof navigator === 'undefined' || !navigator.geolocation || !navigator.permissions) return;
  try {
    void navigator.permissions.query({ name: 'geolocation' }).then((status) => {
      if (status.state === 'granted') {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            cachedGeoCoords = {
              lat: Number(pos.coords.latitude.toFixed(5)),
              lon: Number(pos.coords.longitude.toFixed(5)),
            };
          },
          () => { /* ignore */ },
          { maximumAge: 300_000, timeout: 4_000 },
        );
      }
    }).catch(() => { /* ignore */ });
  } catch {
    // ignore
  }
}

// Active visible time tracking
let visibleSinceMs: number | null = typeof document !== 'undefined' && document.visibilityState === 'visible' ? Date.now() : null;
let accumulatedVisibleMs = 0;

function getActiveDurationSec(): number {
  const now = Date.now();
  const currentVisible = visibleSinceMs !== null ? Math.max(0, now - visibleSinceMs) : 0;
  return Math.max(0, Math.round((accumulatedVisibleMs + currentVisible) / 1000));
}

function getUnifiedSessionId(): string {
  if (inMemorySessionId) return inMemorySessionId;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const existing = sessionStorage.getItem(SESSION_KEY);
      if (existing && /^ses_[a-z0-9_-]{6,40}$/i.test(existing)) {
        inMemorySessionId = existing;
        return existing;
      }
      const created = `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_KEY, created);
      inMemorySessionId = created;
      return created;
    }
  } catch {
    // sessionStorage blocked or unavailable
  }
  inMemorySessionId = `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return inMemorySessionId;
}

function detectClientDevice(): CensusDevice {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth || 1280;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function detectClientTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

function isAdminHash(): boolean {
  if (typeof window === 'undefined') return true;
  const hash = window.location.hash || '';
  return /^#\/?(admin|owner|ops)(\/|$|\?)/i.test(hash);
}

function detectTestEnvironment(): boolean {
  if (typeof window === 'undefined') return true;
  const win = window as unknown as Record<string, unknown>;
  if (win.__playwright || win.Cypress || win.__nightmare || win._phantom) return true;
  const host = window.location.hostname || '';
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(host) || host.endsWith('.local')) return true;
  const search = window.location.search || '';
  if (/[?&](__test|test|sham_test)=1\b/i.test(search)) return true;
  return false;
}

type BeaconKind = 'visit' | 'pageview' | 'heartbeat' | 'leave';

function sendBeaconPayload(kind: BeaconKind, info: { section: string; country?: string; lang?: string }): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  const consent = getConsent();
  if (consent && consent.analytics === false) return;
  if (isAdminHash()) return;
  // Automated browsers (our own maneuver/inspection robots, test drivers) are not visitors.
  if (typeof navigator !== 'undefined' && navigator.webdriver === true) return;

  const url = apiUrl('/api/census/visit');
  if (url.startsWith('/') && /\.github\.io$/i.test(window.location.hostname)) return;

  const payload = JSON.stringify({
    kind,
    sessionId: getUnifiedSessionId(),
    section: info.section,
    country: info.country,
    lang: info.lang,
    tz: detectClientTimezone(),
    device: detectClientDevice(),
    durationSec: getActiveDurationSec(),
    pagesCount: Math.max(1, visitedSections.size),
    trafficType: detectTestEnvironment() ? 'test' : 'real',
    ...(cachedGeoCoords ? { lat: cachedGeoCoords.lat, lon: cachedGeoCoords.lon } : {}),
  });

  if (kind === 'leave' && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(url, blob)) return;
    } catch {
      // fall through to fetch keepalive
    }
  }

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    credentials: 'omit',
    keepalive: true,
  }).catch(() => { /* never disrupt visitor experience */ });
}

function ensureLifecycleAndHeartbeat(): void {
  if (typeof window === 'undefined') return;
  if (!cachedGeoCoords) tryReadGrantedGeolocation();
  if (!heartbeatTimer) {
    heartbeatTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (!latestParams || isAdminHash()) return;
      sendBeaconPayload('heartbeat', latestParams);
    }, HEARTBEAT_MS);
  }
  if (!lifecycleBound && typeof document !== 'undefined') {
    lifecycleBound = true;
    document.addEventListener('visibilitychange', () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        if (visibleSinceMs !== null) {
          accumulatedVisibleMs += Math.max(0, now - visibleSinceMs);
          visibleSinceMs = null;
        }
        if (latestParams && sessionVisitSent && !isAdminHash()) {
          sendBeaconPayload('leave', latestParams);
        }
      } else if (document.visibilityState === 'visible') {
        visibleSinceMs = now;
      }
    });
    window.addEventListener('pagehide', () => {
      if (latestParams && sessionVisitSent && !isAdminHash()) {
        sendBeaconPayload('leave', latestParams);
      }
    });
  }
}

export function trackPlatformVisit(params: { section?: string; country?: string; lang?: string }): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  try {
    const consent = getConsent();
    if (consent && consent.analytics === false) return;
    if (isAdminHash()) return;
    const hash = window.location.hash || '';
    const section = sanitizeCensusSection(params.section || hash || 'home');
    if (!section) return;

    latestParams = { section, country: params.country, lang: params.lang };
    ensureLifecycleAndHeartbeat();

    const isNewSection = !visitedSections.has(section);
    visitedSections.add(section);

    if (!sessionVisitSent) {
      sessionVisitSent = true;
      sendBeaconPayload('visit', latestParams);
      return;
    }

    if (isNewSection) {
      sendBeaconPayload('pageview', latestParams);
    }
  } catch {
    // ignore
  }
}
