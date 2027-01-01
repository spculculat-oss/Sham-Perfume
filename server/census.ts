/**
 * «روبوت التعداد وإحصاء الزيارات — دولة المنصة» (Server Ledger, Exact Entry Pinpoints & Live Real-Time Counter)
 *
 * Counts real platform visits, pinpoints city/governorate entry points inside each country, tracks live active
 * visitors (`العداد اللحظي`), and publishes an aggregated, privacy-preserving ledger:
 *   - POST /api/census/visit   -> records one human visit or live heartbeat (rate-limited, crawler-filtered, admin routes ignored).
 *   - GET  /api/census/public  -> returns the certified «الكشف العلني», `liveNow` counter, & country/place heatmap snapshot.
 *   - GET  /api/admin/census   -> full diagnostic + storage view for the owner inside `#admin`.
 *
 * Privacy & serverless resilience:
 *   - Statically imports `../src/data/live/platform-census.json` so Vercel (`index.cjs`) and EdgeOne (`index.mjs`)
 *     have the baseline embedded without runtime filesystem access.
 *   - Daily unique-visitor & live presence deduplication uses a one-way salted SHA-256 digest in ephemeral memory only;
 *     raw IP addresses, cookies, and personal identifiers are never persisted anywhere.
 */
import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import bundledCensus from '../src/data/live/platform-census.json';
import { geoDetailsFromHeaders, resolveVisitorEntryLocation, type GeoPrecision } from '../src/data/worldEntryGazetteer';
import { countryFromHeaders } from './checkout';
import { RateLimiter, clientKey } from './core/rateLimit';
import type { Store } from './core/store';
import { isCountry } from '../src/utils/pricing';
import {
  COUNTRY_COORDS,
  buildPublicStatement,
  cairoDay,
  countryNameAr,
  countryNameEn,
  mergeCensusReports,
  readCensusReport,
  recordCensusVisit,
  sanitizeCensusSection,
  type CensusDevice,
  type CensusLiveNow,
  type CensusReport,
  type VisitorUsageSummary,
} from '../src/utils/platformCensus';

const BOT_UA_RE = /(?:googlebot|bingbot|yandexbot|duckduckbot|baiduspider|applebot|facebookexternalhit|twitterbot|linkedinbot|discordbot|telegrambot|slackbot|whatsapp|semrushbot|ahrefsbot|mj12bot|dotbot|petalbot|\bbot\b|spider|crawler|slurp|mediapartners|headlesschrome|phantomjs|lighthouse|pagespeed|pingdom|uptimerobot|statuscake|datadog|curl\/|wget\/|python-requests|go-http-client|apache-httpclient|axios\/|node-fetch|undici|playwright|puppeteer|cypress|selenium|jsdom|vitest|jest|postman|insomnia|k6\/|locust|checkly|synthetic|sham-state-census-bot|shammaneuver|sham-robot)/i;

export function isTestTraffic(
  headers: Record<string, string | string[] | undefined>,
  body?: Record<string, unknown>,
): boolean {
  if (body?.trafficType === 'test' || body?.isTest === true) return true;
  if (headers['x-sham-test'] || headers['x-test-run'] || headers['x-playwright'] || headers['x-cypress']) return true;
  const origin = typeof headers.origin === 'string' ? headers.origin : '';
  const referer = typeof headers.referer === 'string' ? headers.referer : '';
  const combined = `${origin} ${referer}`;
  if (/https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\b/i.test(combined)) return true;
  if (/[?&](__test|test|sham_test)=1\b/i.test(combined)) return true;
  return false;
}

export function maskIpAddress(rawIp: string): string {
  const ip = (rawIp || '').trim().replace(/^::ffff:/i, '');
  if (!ip || ip === 'unknown') return 'unknown';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.x.x`;
  }
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}:${parts[1]}::x`;
  }
  return 'masked';
}

/**
 * One-time, publicly documented corrections of the stored ledger. `2026-11-04-own-robots`: once the database was
 * connected (11-04) the site's own «مناورة» robot (GitHub Actions, iPhone UA tagged `ShamManeuver`) was counted as
 * 106 US «visits». Those numbers are not real visitors, so the ledger restarts from the bundled baseline once, and the
 * robots are now ignored (UA tag above + `navigator.webdriver` in the browser tracker).
 */
export const CENSUS_CORRECTIONS: readonly { id: string; noteAr: string }[] = [
  { id: '2026-11-04-own-robots', noteAr: 'تصفير مرة واحدة: زيارات روبوت المناورة بتاع الموقع نفسه اتحسبت كزوّار بعد ربط قاعدة البيانات' },
];
const CORRECTION_IDS = CENSUS_CORRECTIONS.map((c) => c.id);

export function needsCensusCorrection(saved: unknown): boolean {
  if (!saved || typeof saved !== 'object') return false;
  const applied = (saved as { corrections?: unknown }).corrections;
  const list = Array.isArray(applied) ? applied.filter((x): x is string => typeof x === 'string') : [];
  return CORRECTION_IDS.some((id) => !list.includes(id));
}

const ACTIVE_WINDOW_MS = 120_000; // 2 minutes for live online counter
const FIVE_MIN_MS = 5 * 60_000;
const SIXTY_MIN_MS = 60 * 60_000;

export function isBotUserAgent(ua: string | undefined): boolean {
  if (!ua) return false;
  return BOT_UA_RE.test(ua);
}

export function detectDeviceFromUa(ua: string | undefined, hint?: unknown): CensusDevice {
  if (hint === 'mobile' || hint === 'tablet' || hint === 'desktop') return hint;
  const s = (ua || '').toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/.test(s)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/.test(s)) return 'mobile';
  return 'desktop';
}

export interface CensusServiceOptions {
  store: Store;
  baseline?: unknown;
  now?: () => Date;
}

interface ActivePresenceRow {
  seenMs: number;
  startedMs: number;
  sessionId: string;
  ipAddress: string;
  ipMasked: string;
  ipTag: string;
  country: string;
  placeId: string;
  cityAr: string;
  cityEn: string;
  lat: number;
  lon: number;
  precision: GeoPrecision;
  durationSec: number;
  pagesCount: number;
  currentSection: string;
}

export function createCensusService(options: CensusServiceOptions) {
  const { store } = options;
  const nowFn = options.now || (() => new Date());
  const baseline = readCensusReport(options.baseline ?? bundledCensus, nowFn());
  const visitLimiter = new RateLimiter(45, 60_000);

  // Ephemeral, daily-rotated salted visitor set — never written to disk or DB.
  let saltDay = cairoDay(nowFn());
  let dailySalt = randomBytes(16).toString('hex');
  const seenToday = new Set<string>();
  const seenCountryToday = new Set<string>();
  const seenPlaceToday = new Set<string>();
  const recordedSessionIds = new Set<string>();

  // Ephemeral live real-time presence («العداد اللحظي») — in-memory only, never persisted.
  const activePresence = new Map<string, ActivePresenceRow>();
  const recentVisitTimestamps: number[] = [];
  let filteredTestVisits = 0;
  let filteredBotVisits = 0;
  let totalPageViews = 0;
  const sessionDurations = new Map<string, number>();
  const visitorUsageMap = new Map<
    string,
    VisitorUsageSummary & { sessionIds: Set<string>; sessionMaxDur: Map<string, number> }
  >();

  const pruneLiveMemory = (nowMs: number) => {
    for (const [k, row] of activePresence.entries()) {
      if (nowMs - row.seenMs > ACTIVE_WINDOW_MS) activePresence.delete(k);
    }
    while (recentVisitTimestamps.length > 0 && nowMs - recentVisitTimestamps[0]! > SIXTY_MIN_MS) {
      recentVisitTimestamps.shift();
    }
  };

  const visitorDigest = (fingerprintSource: string, today: string) => {
    if (today !== saltDay) {
      saltDay = today;
      dailySalt = randomBytes(16).toString('hex');
      seenToday.clear();
      seenCountryToday.clear();
      seenPlaceToday.clear();
    }
    return createHash('sha256').update(`${dailySalt}|${fingerprintSource}`).digest('hex').slice(0, 16);
  };

  const checkDailyUnique = (digest: string, country: string, placeId: string) => {
    const isUniqueToday = !seenToday.has(digest);
    if (isUniqueToday && seenToday.size < 50_000) seenToday.add(digest);
    const countryDigest = `${country}:${digest}`;
    const isUniqueForCountry = !seenCountryToday.has(countryDigest);
    if (isUniqueForCountry && seenCountryToday.size < 60_000) seenCountryToday.add(countryDigest);
    const placeDigest = `${placeId}:${digest}`;
    const isUniquePlace = !seenPlaceToday.has(placeDigest);
    if (isUniquePlace && seenPlaceToday.size < 80_000) seenPlaceToday.add(placeDigest);
    return { isUniqueToday, isUniqueForCountry, isUniquePlace };
  };

  function liveNow(): CensusLiveNow {
    const now = nowFn();
    const nowMs = now.getTime();
    pruneLiveMemory(nowMs);

    const countryCounts = new Map<string, number>();
    const placeCounts = new Map<string, { placeId: string; country: string; cityAr: string; cityEn: string; lat: number; lon: number; count: number }>();

    for (const row of activePresence.values()) {
      if (row.country && row.country !== 'UN') {
        countryCounts.set(row.country, (countryCounts.get(row.country) || 0) + 1);
        const existingP = placeCounts.get(row.placeId);
        if (existingP) existingP.count += 1;
        else {
          placeCounts.set(row.placeId, {
            placeId: row.placeId,
            country: row.country,
            cityAr: row.cityAr,
            cityEn: row.cityEn,
            lat: row.lat,
            lon: row.lon,
            count: 1,
          });
        }
      }
    }

    const last5mVisits = recentVisitTimestamps.filter((t) => nowMs - t <= FIVE_MIN_MS).length;
    const last60mVisits = recentVisitTimestamps.length;

    return {
      asOf: now.toISOString(),
      activeVisitors: activePresence.size,
      last5mVisits,
      last60mVisits,
      activeCountries: [...countryCounts.entries()]
        .map(([code, count]) => ({ code, count }))
        .sort((a, b) => b.count - a.count),
      activePlaces: [...placeCounts.values()].sort((a, b) => b.count - a.count).slice(0, 25),
      activeSessions: [...activePresence.values()]
        .sort((a, b) => b.seenMs - a.seenMs)
        .slice(0, 20)
        .map((row) => ({
          sessionId: row.sessionId,
          ipAddress: row.ipAddress,
          ipMasked: row.ipMasked,
          ipTag: row.ipTag,
          country: row.country,
          cityAr: row.cityAr,
          cityEn: row.cityEn,
          precision: row.precision,
          durationSec: Math.max(row.durationSec, Math.round((nowMs - row.startedMs) / 1000)),
          pagesCount: row.pagesCount,
          currentSection: row.currentSection,
        })),
    };
  }

  let mutating: Promise<unknown> = Promise.resolve();
  const serialize = <T>(work: () => Promise<T>): Promise<T> => {
    const op = mutating.catch(() => {}).then(work);
    mutating = op.catch(() => {});
    return op;
  };

  function computeDurationStats() {
    let totalDurationSec = 0;
    let maxDurationSec = 0;
    const durationBuckets = { bounce: 0, short: 0, medium: 0, long: 0 };
    for (const sec of sessionDurations.values()) {
      totalDurationSec += sec;
      if (sec > maxDurationSec) maxDurationSec = sec;
      if (sec < 15) durationBuckets.bounce += 1;
      else if (sec < 60) durationBuckets.short += 1;
      else if (sec < 300) durationBuckets.medium += 1;
      else durationBuckets.long += 1;
    }
    const durationSessionsCount = sessionDurations.size;
    const avgDurationSec = durationSessionsCount > 0 ? Math.round(totalDurationSec / durationSessionsCount) : 0;
    return { totalDurationSec, maxDurationSec, avgDurationSec, durationSessionsCount, durationBuckets };
  }

  function enrichReportMetrics(report: CensusReport): CensusReport {
    const dur = computeDurationStats();
    const rankedVisitors: VisitorUsageSummary[] = [...visitorUsageMap.values()]
      .map(({ sessionIds: _s, sessionMaxDur: _d, ...summary }) => summary)
      .sort((a, b) => (b.totalDurationSec - a.totalDurationSec) || (b.pagesCount - a.pagesCount));
    const mostActiveVisitor = rankedVisitors[0];
    const leastActiveVisitor = rankedVisitors.length > 0 ? rankedVisitors[rankedVisitors.length - 1] : undefined;
    return {
      ...report,
      totals: {
        ...report.totals,
        pageViews: Math.max(report.totals.visits, totalPageViews || report.totals.visits),
        filteredTestVisits,
        filteredBotVisits,
        avgDurationSec: dur.avgDurationSec || report.totals.avgDurationSec || 0,
        maxDurationSec: dur.maxDurationSec || report.totals.maxDurationSec || 0,
        totalDurationSec: dur.totalDurationSec || report.totals.totalDurationSec || 0,
        durationSessionsCount: dur.durationSessionsCount || report.totals.durationSessionsCount || 0,
        durationBuckets: dur.durationSessionsCount > 0 ? dur.durationBuckets : report.totals.durationBuckets,
        ...(mostActiveVisitor ? { mostActiveVisitor } : {}),
        ...(leastActiveVisitor ? { leastActiveVisitor } : {}),
        ...(rankedVisitors.length > 0 ? { visitorUsageRanking: rankedVisitors.slice(0, 10) } : {}),
      },
    };
  }

  async function load(): Promise<CensusReport> {
    const now = nowFn();
    let saved: unknown = await store.get('census', 'state');
    if (needsCensusCorrection(saved)) {
      const restart = readCensusReport(baseline, now);
      await store.put('census', 'state', { ...restart, id: 'state', corrections: [...CORRECTION_IDS] });
      console.warn(`[Census] applied ledger corrections: ${CORRECTION_IDS.join(', ')}`);
      saved = restart;
    }
    const storedReport = saved ? readCensusReport(saved, now) : readCensusReport(baseline, now);
    return enrichReportMetrics(mergeCensusReports(readCensusReport(baseline, now), storedReport, now));
  }

  async function record(input: {
    headers: Record<string, string | string[] | undefined>;
    ipKey: string;
    body?: Record<string, unknown>;
  }): Promise<{ recorded: boolean; ignoredReason?: string; country?: string; placeId?: string; cityAr?: string; report: CensusReport; liveNow: CensusLiveNow }> {
    const ua = typeof input.headers['user-agent'] === 'string' ? input.headers['user-agent'] : undefined;
    if (isBotUserAgent(ua)) {
      filteredBotVisits += 1;
      return { recorded: false, ignoredReason: 'bot', report: await load(), liveNow: liveNow() };
    }
    if (isTestTraffic(input.headers, input.body)) {
      filteredTestVisits += 1;
      return { recorded: false, ignoredReason: 'test', report: await load(), liveNow: liveNow() };
    }
    const rawSection = typeof input.body?.section === 'string' ? input.body.section : 'home';
    const section = sanitizeCensusSection(rawSection);
    if (!section) {
      return { recorded: false, ignoredReason: 'admin_route', report: await load(), liveNow: liveNow() };
    }

    const edgeCountry = countryFromHeaders(input.headers);
    const bodyCountry = typeof input.body?.country === 'string' && isCountry(input.body.country.trim().toUpperCase())
      ? input.body.country.trim().toUpperCase()
      : undefined;
    const geoHeaders = geoDetailsFromHeaders(input.headers);
    const clientTz = typeof input.body?.tz === 'string' ? input.body.tz.trim().slice(0, 48) : undefined;
    const initialCountry = edgeCountry || bodyCountry;

    const bodyLat = typeof input.body?.lat === 'number' && Number.isFinite(input.body.lat) ? input.body.lat : undefined;
    const bodyLon = typeof input.body?.lon === 'number' && Number.isFinite(input.body.lon) ? input.body.lon : undefined;

    const resolvedLoc = resolveVisitorEntryLocation({
      country: initialCountry,
      cityHeader: geoHeaders.city,
      regionHeader: geoHeaders.region,
      latHeader: bodyLat ?? geoHeaders.lat,
      lonHeader: bodyLon ?? geoHeaders.lon,
      timezone: geoHeaders.timezone || clientTz,
      fallbackCoords: initialCountry ? COUNTRY_COORDS[initialCountry] : undefined,
      countryNameAr: initialCountry ? countryNameAr(initialCountry) : undefined,
      countryNameEn: initialCountry ? countryNameEn(initialCountry) : undefined,
    });

    const country = resolvedLoc.country || initialCountry || 'UN';
    const now = nowFn();
    const nowMs = now.getTime();
    const today = cairoDay(now);
    const digest = visitorDigest(`${input.ipKey}|${(ua || '').slice(0, 80)}`, today);
    const cleanIp = (input.ipKey || '').trim().replace(/^::ffff:/i, '') || 'unknown';
    const ipMasked = maskIpAddress(cleanIp);
    const ipTag = `ip-${createHash('sha256').update(`${dailySalt}|${cleanIp}`).digest('hex').slice(0, 6)}`;
    const rawSid = typeof input.body?.sessionId === 'string' && /^ses_[a-z0-9_-]{6,40}$/i.test(input.body.sessionId)
      ? input.body.sessionId
      : `ses_${digest}`;
    const durationSec = typeof input.body?.durationSec === 'number' && Number.isFinite(input.body.durationSec)
      ? Math.max(0, Math.round(input.body.durationSec))
      : 0;
    const pagesCount = typeof input.body?.pagesCount === 'number' && Number.isFinite(input.body.pagesCount)
      ? Math.max(1, Math.round(input.body.pagesCount))
      : 1;

    if (durationSec > 0 || sessionDurations.has(rawSid)) {
      const prevDur = sessionDurations.get(rawSid) || 0;
      if (sessionDurations.size < 50_000) {
        sessionDurations.set(rawSid, Math.max(prevDur, durationSec));
      }
    }

    // Update per-IP visitor usage ranking (most/least active visitor & continuous browsing duration)
    if (visitorUsageMap.size < 10_000 || visitorUsageMap.has(cleanIp)) {
      const existingUsage = visitorUsageMap.get(cleanIp);
      if (existingUsage) {
        existingUsage.sessionIds.add(rawSid);
        const prevSidDur = existingUsage.sessionMaxDur.get(rawSid) || 0;
        if (durationSec > prevSidDur) existingUsage.sessionMaxDur.set(rawSid, durationSec);
        let sumDur = 0;
        for (const d of existingUsage.sessionMaxDur.values()) sumDur += d;
        existingUsage.totalDurationSec = sumDur;
        existingUsage.sessionsCount = existingUsage.sessionIds.size;
        existingUsage.pagesCount = Math.max(existingUsage.pagesCount, pagesCount);
        existingUsage.lastSeenAt = now.toISOString();
        existingUsage.cityAr = resolvedLoc.cityAr;
        existingUsage.cityEn = resolvedLoc.cityEn;
        existingUsage.lat = resolvedLoc.lat;
        existingUsage.lon = resolvedLoc.lon;
      } else {
        const sessionIds = new Set<string>([rawSid]);
        const sessionMaxDur = new Map<string, number>([[rawSid, durationSec]]);
        visitorUsageMap.set(cleanIp, {
          ipAddress: cleanIp,
          ipTag,
          country,
          cityAr: resolvedLoc.cityAr,
          cityEn: resolvedLoc.cityEn,
          lat: resolvedLoc.lat,
          lon: resolvedLoc.lon,
          totalDurationSec: durationSec,
          sessionsCount: 1,
          pagesCount,
          lastSeenAt: now.toISOString(),
          sessionIds,
          sessionMaxDur,
        });
      }
    }

    // Refresh ephemeral real-time presence («العداد اللحظي»)
    pruneLiveMemory(nowMs);
    const existingPresence = activePresence.get(rawSid);
    if (activePresence.size < 25_000 || existingPresence) {
      activePresence.set(rawSid, {
        seenMs: nowMs,
        startedMs: existingPresence?.startedMs ?? nowMs,
        sessionId: rawSid,
        ipAddress: cleanIp,
        ipMasked,
        ipTag,
        country,
        placeId: resolvedLoc.placeId,
        cityAr: resolvedLoc.cityAr,
        cityEn: resolvedLoc.cityEn,
        lat: resolvedLoc.lat,
        lon: resolvedLoc.lon,
        precision: resolvedLoc.precision,
        durationSec: Math.max(existingPresence?.durationSec ?? 0, durationSec),
        pagesCount: Math.max(existingPresence?.pagesCount ?? 1, pagesCount),
        currentSection: section,
      });
    }

    const kind = typeof input.body?.kind === 'string' ? input.body.kind : 'visit';

    // Heartbeat & leave refresh live presence & duration without incrementing cumulative visit counters
    if (kind === 'heartbeat' || kind === 'leave') {
      if (kind === 'leave') {
        activePresence.delete(rawSid);
      }
      return {
        recorded: false,
        ignoredReason: kind,
        country,
        placeId: resolvedLoc.placeId,
        cityAr: resolvedLoc.cityAr,
        report: await load(),
        liveNow: liveNow(),
      };
    }

    // Unified session: if this sessionId was already counted as a visit, treat subsequent navigations as pageviews
    if (kind === 'pageview' || recordedSessionIds.has(rawSid)) {
      totalPageViews += 1;
      return {
        recorded: false,
        ignoredReason: 'pageview',
        country,
        placeId: resolvedLoc.placeId,
        cityAr: resolvedLoc.cityAr,
        report: await load(),
        liveNow: liveNow(),
      };
    }

    if (recordedSessionIds.size < 50_000) {
      recordedSessionIds.add(rawSid);
    }
    totalPageViews += 1;

    const device = detectDeviceFromUa(ua, input.body?.device);
    const acceptLang = typeof input.headers['accept-language'] === 'string'
      ? input.headers['accept-language'].split(',')[0]?.split(';')[0]?.trim()
      : undefined;
    const lang = typeof input.body?.lang === 'string' && input.body.lang.trim() ? input.body.lang.trim() : (acceptLang || 'ar');

    return serialize(async () => {
      const current = await load();
      const visitNow = nowFn();
      const visitDay = cairoDay(visitNow);
      const { isUniqueToday, isUniqueForCountry, isUniquePlace } = checkDailyUnique(digest, country, resolvedLoc.placeId);
      const updated = recordCensusVisit(current, {
        country,
        city: geoHeaders.city,
        region: geoHeaders.region,
        lat: bodyLat ?? geoHeaders.lat,
        lon: bodyLon ?? geoHeaders.lon,
        timezone: geoHeaders.timezone || clientTz,
        section,
        device,
        lang,
        isUniqueToday,
        isUniqueEver: isUniqueToday && isUniqueForCountry,
        isUniquePlace,
        at: visitNow,
        sessionId: rawSid,
        ipAddress: cleanIp,
        ipMasked,
        ipTag,
        durationSec,
        pagesCount,
      });
      if (recentVisitTimestamps.length < 50_000) {
        recentVisitTimestamps.push(visitNow.getTime());
      }
      void visitDay;
      await store.put('census', 'state', { ...updated, id: 'state', corrections: [...CORRECTION_IDS] });
      return {
        recorded: true,
        country,
        placeId: resolvedLoc.placeId,
        cityAr: resolvedLoc.cityAr,
        report: enrichReportMetrics(updated),
        liveNow: liveNow(),
      };
    });
  }

  const router = express.Router();
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.get('/public', async (_req, res) => {
    try {
      const now = nowFn();
      const report = await load();
      res.json({
        ok: true,
        report,
        liveNow: liveNow(),
        statement: buildPublicStatement(report, now),
        storage: { kind: store.kind, persistent: store.persistent },
      });
    } catch (error) {
      console.error('[Census] GET /public failed:', error instanceof Error ? error.message : error);
      res.status(500).json({ ok: false, error: 'Census unavailable' });
    }
  });

  router.post('/visit', async (req, res) => {
    try {
      const key = clientKey(req);
      if (!visitLimiter.allow(key)) {
        res.status(429).json({ ok: false, recorded: false, code: 'RATE_LIMITED' });
        return;
      }
      const out = await record({
        headers: req.headers as Record<string, string | string[] | undefined>,
        ipKey: key,
        body: req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {},
      });
      res.status(out.recorded ? 201 : 200).json({
        ok: true,
        recorded: out.recorded,
        ...(out.ignoredReason ? { reason: out.ignoredReason } : {}),
        ...(out.country ? { country: out.country } : {}),
        ...(out.placeId ? { placeId: out.placeId } : {}),
        ...(out.cityAr ? { cityAr: out.cityAr } : {}),
        totals: out.report.totals,
        liveNow: out.liveNow,
      });
    } catch (error) {
      console.error('[Census] POST /visit failed:', error instanceof Error ? error.message : error);
      res.status(500).json({ ok: false, error: 'Could not record visit' });
    }
  });

  return { load, record, liveNow, router, store };
}
