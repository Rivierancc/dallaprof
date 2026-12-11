import type { PaymentDiscountType, PaymentLineSelection, PaymentSplitMode } from '@/lib/cash-payment';

export type SumupAirConfig = {
  enabled: boolean;
  affiliateKey: string;
  appId: string;
};

export type PendingSumupAirTx = {
  foreignTxId: string;
  tabId: string;
  revision: number;
  reference: string;
  amount: number;
  splitMode: PaymentSplitMode;
  selections: PaymentLineSelection[];
  romanaPeople: number;
  romanaShares: number;
  discountType: PaymentDiscountType;
  discountValue: number;
  fee: number;
  note: string;
  startedAt: number;
  /** Pagamento avviato sul Solo: foreignTxId contiene il client_transaction_id di SumUp. */
  solo?: boolean;
  txCode?: string;
};

export type SumupAirCallback =
  | { status: 'success'; txCode: string | null; foreignTxId: string | null; message: string | null }
  | { status: 'failed'; txCode: string | null; foreignTxId: string | null; message: string };

export const DEFAULT_SUMUP_AIR_APP_ID = 'com.apple.mobilesafari';
export const DEFAULT_SUMUP_AIR_CONFIG: SumupAirConfig = {
  enabled: false,
  affiliateKey: '',
  appId: DEFAULT_SUMUP_AIR_APP_ID,
};

const PENDING_MAX_AGE_MS = 30 * 60 * 1000;

function venueScope(pathname: string): string {
  const first = pathname.split('/').filter(Boolean)[0] ?? '';
  const known = new Set([
    'cassa-banco', 'back-office', 'cassa', 'cucina', 'display', 'menu', 'admin',
    'manuale', 'scorte', 'sala', 'superadmin', 'presentazione', 'report-riordino',
  ]);
  return first && !known.has(first) ? first : 'default';
}

export function sumupAirConfigKey(pathname = '/cassa-banco'): string {
  return `sumup-air-cfg-${venueScope(pathname)}`;
}

export function sumupAirPendingKey(pathname = '/cassa-banco'): string {
  return `sumup-air-pending-${venueScope(pathname)}`;
}

export function cleanSumupAirConfig(raw: Partial<SumupAirConfig> | null | undefined): SumupAirConfig {
  const affiliateKey = typeof raw?.affiliateKey === 'string' ? raw.affiliateKey.trim() : '';
  const appId = typeof raw?.appId === 'string' && raw.appId.trim() ? raw.appId.trim() : DEFAULT_SUMUP_AIR_APP_ID;
  const enabled = Boolean(raw?.enabled);
  return { enabled, affiliateKey, appId };
}

export function readSumupAirConfig(raw: string | null): SumupAirConfig {
  if (!raw) return { ...DEFAULT_SUMUP_AIR_CONFIG };
  try {
    return cleanSumupAirConfig(JSON.parse(raw) as Partial<SumupAirConfig>);
  } catch {
    return { ...DEFAULT_SUMUP_AIR_CONFIG };
  }
}

export function loadSumupAirConfig(): SumupAirConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_SUMUP_AIR_CONFIG };
  return readSumupAirConfig(localStorage.getItem(sumupAirConfigKey(window.location.pathname)));
}

export function saveSumupAirConfig(cfg: SumupAirConfig): SumupAirConfig {
  const clean = cleanSumupAirConfig(cfg);
  if (typeof window !== 'undefined') {
    localStorage.setItem(sumupAirConfigKey(window.location.pathname), JSON.stringify(clean));
  }
  return clean;
}

export function isSumupAirReady(cfg: SumupAirConfig): boolean {
  return cfg.enabled && cfg.affiliateKey.trim().length > 0;
}

export function readPendingSumupAirTx(raw: string | null, now = Date.now()): PendingSumupAirTx | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingSumupAirTx>;
    if (!parsed || typeof parsed.foreignTxId !== 'string' || typeof parsed.tabId !== 'string') return null;
    if (typeof parsed.startedAt !== 'number' || now - parsed.startedAt > PENDING_MAX_AGE_MS) return null;
    return parsed as PendingSumupAirTx;
  } catch {
    return null;
  }
}

export function loadPendingSumupAirTx(): PendingSumupAirTx | null {
  if (typeof window === 'undefined') return null;
  return readPendingSumupAirTx(localStorage.getItem(sumupAirPendingKey(window.location.pathname)));
}

export function savePendingSumupAirTx(tx: PendingSumupAirTx): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(sumupAirPendingKey(window.location.pathname), JSON.stringify(tx));
}

export function clearPendingSumupAirTx(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(sumupAirPendingKey(window.location.pathname));
}

export function buildSumupAirLaunchUrl(params: {
  amount: number;
  title: string;
  foreignTxId: string;
  affiliateKey: string;
  appId?: string;
  returnUrlBase: string;
  currency?: string;
}): string {
  const amount = Math.max(0.01, Math.round(params.amount * 100) / 100).toFixed(2);
  const cleanBase = params.returnUrlBase.split('?')[0]?.split('#')[0] ?? params.returnUrlBase;
  const callbackSuccess = `${cleanBase}?sumup_cb=success`;
  const callbackFail = `${cleanBase}?sumup_cb=fail`;

  const q = new URLSearchParams();
  q.set('amount', amount);
  q.set('currency', params.currency ?? 'EUR');
  q.set('affiliate-key', params.affiliateKey.trim());
  if (params.appId?.trim()) q.set('app-id', params.appId.trim());
  if (params.title.trim()) q.set('title', params.title.trim().slice(0, 80));
  q.set('foreign-tx-id', params.foreignTxId);
  q.set('callbacksuccess', callbackSuccess);
  q.set('callbackfail', callbackFail);
  q.set('skip-screen-success', 'true');
  return `sumupmerchant://pay/1.0?${q.toString()}`;
}

export function parseSumupAirCallback(search: string): SumupAirCallback | null {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const cb = q.get('sumup_cb')?.toLowerCase() ?? '';
  const smpStatus = q.get('smp-status')?.toLowerCase() ?? '';
  if (!cb && !smpStatus) return null;

  const txCode = q.get('smp-tx-code')?.trim() || null;
  const foreignTxId = q.get('foreign-tx-id')?.trim() || null;
  const rawMessage = q.get('smp-message')?.trim() || null;

  if (smpStatus === 'success' || (cb === 'success' && smpStatus !== 'failed')) {
    return { status: 'success', txCode, foreignTxId, message: rawMessage };
  }

  return {
    status: 'failed',
    txCode,
    foreignTxId,
    message: translateSumupMessage(rawMessage),
  };
}

export function translateSumupMessage(raw: string | null): string {
  if (!raw) return 'Operazione annullata o carta rifiutata dal POS SumUp.';
  const lower = raw.toLowerCase();
  if (lower.includes('cancel')) return 'Pagamento annullato sul POS SumUp.';
  if (lower.includes('declin') || lower.includes('refus')) return 'Carta rifiutata dal circuito bancario.';
  if (lower.includes('timeout')) return 'Tempo scaduto in attesa della carta sul POS.';
  if (lower.includes('not logged') || lower.includes('login')) return 'Accedi prima all’app SumUp sull’iPad.';
  if (lower.includes('affiliate') || lower.includes('invalid')) return 'Chiave affiliato SumUp non valida: controllala nel Back Office.';
  return raw;
}