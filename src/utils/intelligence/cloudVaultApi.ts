/**
 * SHAM FORMULA INTELLIGENCE — عميل الخزنة السحابية المعزولة وأرصدة بنك شام / WorldFirst.
 *
 * جميع الطلبات المملوكة تستخدم رمز الجلسة الموحد (`getSessionToken()`).
 * لا يُرسل أو يُخزَّن أي مفتاح سري أو IBAN أو رقم حساب خام في المتصفح.
 */
import { getSessionToken } from '../../community/api';
import type { WorldFirstCurrency, WorldFirstReceivingRegion } from '../../bank/worldFirstRail';
import { apiUrl, isStaticHosting } from '../api';

export class CloudIntelligenceError extends Error {
  constructor(public status: number, public code: string, message?: string) {
    super(message || code);
    this.name = 'CloudIntelligenceError';
  }
}

export interface WorldFirstPlanQuote {
  id: 'starter_15' | 'atelier_60' | 'master_250' | 'studio_monthly';
  kind: 'credits' | 'monthly';
  baseUsd: number;
  creditsGranted: number;
  durationDays: number;
  monthlyCap?: number;
  badge?: 'popular' | 'best_space';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  currency: WorldFirstCurrency;
  amountMinor: number;
  amountMajor: string;
}

export interface WorldFirstCatalogResponse {
  ok: true;
  visibleBank: 'sham';
  settlementInstitution: 'worldfirst';
  sendsExternal: false;
  transmission: 'blocked';
  freeWelcomeCredits: number;
  currency: WorldFirstCurrency;
  supportedCurrencies: WorldFirstCurrency[];
  receivingRegions: Array<{ id: WorldFirstReceivingRegion; ar: string; en: string }>;
  plans: WorldFirstPlanQuote[];
}

export interface WorldFirstOrderItem {
  id: string;
  planId: string;
  planKind: 'credits' | 'monthly';
  creditsGranted: number;
  durationDays: number;
  currency: WorldFirstCurrency;
  amountMinor: number;
  amountMajor: string;
  visibleBank: 'sham';
  settlementInstitution: 'worldfirst';
  receivingRegion: WorldFirstReceivingRegion;
  state: 'awaiting_transfer' | 'claimed' | 'confirmed' | 'rejected' | 'cancelled';
  payerName: string | null;
  transferRef: string | null;
  paidAt: string | null;
  claimedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string;
  worldfirstSettlementId: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface WalletSummaryResponse {
  ok: true;
  visibleBank: 'sham';
  settlementInstitution: 'worldfirst';
  sendsExternal: false;
  plan: string;
  creditsRemaining: number;
  creditsTotalPurchased: number;
  monthlyActive: boolean;
  monthlyEndsAt: string | null;
  monthlyUsed: number;
  monthlyCap: number;
  lastWorldFirstRef: string | null;
  supportedCurrencies: WorldFirstCurrency[];
  orders: WorldFirstOrderItem[];
  ledger: Array<{
    id: string;
    delta: number;
    balanceAfter: number;
    reason: string;
    refId: string;
    createdAt: string;
  }>;
}

export interface CloudFormulaSummary {
  id: string;
  rootFormulaId: string;
  title: string;
  privacy: 'private' | 'shared_link';
  version: number;
  versionCount: number;
  lineCount: number;
  shareToken: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudFormulaDetail {
  id: string;
  rootFormulaId: string;
  title: string;
  privacy: 'private' | 'shared_link';
  version: number;
  parentVersionId: string | null;
  shareToken: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  lines: Array<{
    id: string;
    lineNo: number;
    materialId: string | null;
    name: string;
    percentage: number;
    role: string;
    dilutionFactor: number | null;
    costPerGram?: number;
  }>;
  versions: Array<{
    id: string;
    title: string;
    version: number;
    privacy: string;
    hasShareLink: boolean;
    createdAt: string;
  }>;
}

export interface SharedFormulaView {
  title: string;
  version: number;
  notes: string;
  updatedAt: string;
  readOnly: true;
  lines: Array<{
    id: string;
    lineNo: number;
    name: string;
    percentage: number;
    role: string;
  }>;
  disclaimerAr: string;
  disclaimerEn: string;
}

async function callIntel<T>(
  path: string,
  init: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  if (isStaticHosting) throw new CloudIntelligenceError(503, 'STATIC_HOSTING');
  const token = init.auth === false ? '' : getSessionToken();
  const res = await fetch(apiUrl(`/api/intelligence${path}` as `/api/${string}`), {
    method: init.method || (init.body !== undefined ? 'POST' : 'GET'),
    headers: {
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new CloudIntelligenceError(res.status, data?.code || 'HTTP_ERROR', data?.error);
  }
  return data as T;
}

export const fetchWorldFirstPlans = (currency = 'USD') =>
  callIntel<WorldFirstCatalogResponse>(`/billing/plans?currency=${encodeURIComponent(currency)}`, { auth: false });

export const fetchWalletSummary = () =>
  callIntel<WalletSummaryResponse>('/billing/wallet');

export const createWorldFirstCreditOrder = (
  planId: string,
  currency: WorldFirstCurrency,
  receivingRegion: WorldFirstReceivingRegion = 'SG',
) => callIntel<{ ok: true; order: WorldFirstOrderItem; instructionsAr: string; instructionsEn: string }>(
  '/billing/orders',
  { body: { planId, currency, receivingRegion } },
);

export const claimWorldFirstCreditOrder = (
  orderId: string,
  payload: { payerName: string; transferRef: string; paidAt?: string },
) => callIntel<{ ok: true; order: WorldFirstOrderItem; messageAr: string }>(
  `/billing/orders/${encodeURIComponent(orderId)}/claim`,
  { body: payload },
);

export const cancelWorldFirstCreditOrder = (orderId: string) =>
  callIntel<{ ok: true; order: WorldFirstOrderItem }>(
    `/billing/orders/${encodeURIComponent(orderId)}/cancel`,
    { body: {} },
  );

export const listCloudFormulas = () =>
  callIntel<{ ok: true; items: CloudFormulaSummary[] }>('/formulas');

export const getCloudFormula = (id: string) =>
  callIntel<{ ok: true; item: CloudFormulaDetail }>(`/formulas/${encodeURIComponent(id)}`);

export const createCloudFormulaApi = (payload: {
  title: string;
  notes?: string;
  lines: Array<{ name: string; percentage: number; costPerGram?: number; role?: string }>;
}) => callIntel<{ ok: true; item: CloudFormulaDetail }>('/formulas', { body: payload });

export const saveCloudFormulaVersionApi = (
  id: string,
  payload: {
    title: string;
    notes?: string;
    lines: Array<{ name: string; percentage: number; costPerGram?: number; role?: string }>;
  },
) => callIntel<{ ok: true; item: CloudFormulaDetail }>(`/formulas/${encodeURIComponent(id)}/versions`, { body: payload });

export const setCloudFormulaShareApi = (id: string, enabled: boolean) =>
  callIntel<{ ok: true; id: string; privacy: 'private' | 'shared_link'; shareToken: string | null }>(
    `/formulas/${encodeURIComponent(id)}/share`,
    { body: { enabled } },
  );

export const deleteCloudFormulaApi = (id: string) =>
  callIntel<{ ok: true; deleted: boolean }>(`/formulas/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const fetchSharedFormulaByToken = (token: string) =>
  callIntel<{ ok: true; shared: SharedFormulaView }>(`/shared/${encodeURIComponent(token)}`, { auth: false });

const CLOUD_SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,64}$/;

/** Build a public deep link that opens the app's read-only cloud-share preview. */
export function buildCloudFormulaShareUrl(token: string, baseUrl?: string): string {
  const clean = typeof token === 'string' ? token.trim() : '';
  if (!CLOUD_SHARE_TOKEN_PATTERN.test(clean)) return '';

  const currentUrl = baseUrl || (typeof window !== 'undefined' ? window.location.href : '');
  if (!currentUrl) return '';

  const url = new URL(currentUrl);
  url.search = '';
  url.hash = `formula_intelligence?cloudShare=${encodeURIComponent(clean)}`;
  return url.toString();
}

/** Read a validated cloud-share token from the app hash route. */
export function cloudFormulaShareTokenFromHash(hash: string): string {
  const [route, query = ''] = String(hash || '').replace(/^#/, '').split('?');
  if (route !== 'formula_intelligence') return '';
  const token = new URLSearchParams(query).get('cloudShare')?.trim() || '';
  return CLOUD_SHARE_TOKEN_PATTERN.test(token) ? token : '';
}
