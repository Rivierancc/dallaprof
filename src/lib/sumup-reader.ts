import { parseSumupReaders, type SumupReader } from '@/lib/sumup';

export function cleanPairingCode(value: string): string {
  const code = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{8,9}$/.test(code)) throw new Error('Inserisci il codice di 8 o 9 caratteri mostrato dal Solo.');
  return code;
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export async function pairSolo(key: string, merchant: string, code: string, request: typeof fetch = fetch): Promise<Result<SumupReader>> {
  const pairingCode = cleanPairingCode(code);
  try {
    const response = await request(`https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchant)}/readers`, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ pairing_code: pairingCode, name: 'Solo banco' }),
    });
    if (!response.ok) return { ok: false, error: response.status === 401 || response.status === 403
      ? 'La chiave SumUp non autorizza l’abbinamento. Controlla i permessi della chiave.'
      : 'Abbinamento non riuscito. Genera un nuovo codice sul Solo e riprova.' };
    const reader = parseSumupReaders({ items: [await response.json()] })[0];
    if (!reader) return { ok: false, error: 'Risposta inattesa da SumUp. Premi Verifica collegamento prima di riprovare.' };
    return { ok: true, value: reader };
  } catch {
    return { ok: false, error: 'SumUp non risponde. Premi Verifica collegamento prima di riprovare l’abbinamento.' };
  }
}

export type SoloStatus = { online: boolean; state: string; battery: number | null; lastActivity: string | null };

export async function readSoloStatus(key: string, merchant: string, reader: string, request: typeof fetch = fetch): Promise<Result<SoloStatus>> {
  try {
    const response = await request(`https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchant)}/readers/${encodeURIComponent(reader)}/status`, {
      method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    });
    if (!response.ok) return { ok: false, error: 'Stato Solo non disponibile. Controlla connessione, aggiornamenti e permessi della chiave SumUp.' };
    const body: unknown = await response.json();
    const data = body && typeof body === 'object' && 'data' in body ? body.data : null;
    if (!data || typeof data !== 'object' || !('status' in data) || (data.status !== 'ONLINE' && data.status !== 'OFFLINE')) {
      return { ok: false, error: 'SumUp non ha restituito uno stato valido del Solo.' };
    }
    return { ok: true, value: {
      online: data.status === 'ONLINE',
      state: 'state' in data && typeof data.state === 'string' ? data.state : '',
      battery: 'battery_level' in data && typeof data.battery_level === 'number' ? data.battery_level : null,
      lastActivity: 'last_activity' in data && typeof data.last_activity === 'string' ? data.last_activity : null,
    } };
  } catch { return { ok: false, error: 'Impossibile controllare il Solo in questo momento. Riprova.' }; }
}

/* ── Pagamento con carta dalla Cassa sul Solo ── */
const readerUrl = (merchant: string, reader: string, action: string) =>
  `https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchant)}/readers/${encodeURIComponent(reader)}/${action}`;

/** Accende il Solo con l'importo. Non registra nulla: l'incasso nasce solo a pagamento confermato. */
export async function startSoloCheckout(
  key: string, merchant: string, reader: string,
  payment: { amount: number; currency: string; description: string },
  request: typeof fetch = fetch,
): Promise<Result<{ clientTxId: string }>> {
  const cents = Math.round(payment.amount * 100);
  if (!Number.isInteger(cents) || cents < 1 || cents > 9_999_999) return { ok: false, error: 'Importo non valido per il POS.' };
  try {
    const response = await request(readerUrl(merchant, reader, 'checkout'), {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ total_amount: { currency: payment.currency || 'EUR', value: cents, minor_unit: 2 }, description: payment.description.slice(0, 80) }),
    });
    if (!response.ok) return { ok: false, error: response.status === 401 || response.status === 403
      ? 'La chiave SumUp non autorizza i pagamenti sul Solo. Controlla i permessi in Back Office → Terminale POS.'
      : 'Il Solo non ha accettato il pagamento: controlla che sia acceso, collegato e libero, poi riprova.' };
    const body: unknown = await response.json();
    const data = body && typeof body === 'object' && 'data' in body ? body.data : null;
    const id = data && typeof data === 'object' && 'client_transaction_id' in data ? data.client_transaction_id : null;
    if (typeof id !== 'string' || !id) return { ok: false, error: 'Risposta inattesa da SumUp: guarda sul Solo se il pagamento è partito.' };
    return { ok: true, value: { clientTxId: id } };
  } catch {
    return { ok: false, error: 'SumUp non risponde: guarda sul Solo se il pagamento è partito prima di riprovare.' };
  }
}

/** Chiede al Solo di interrompere il pagamento in corso. SumUp non conferma l'annullo: l'esito si legge con readSoloPoll. */
export async function terminateSoloCheckout(key: string, merchant: string, reader: string, request: typeof fetch = fetch): Promise<Result<true>> {
  try {
    const response = await request(readerUrl(merchant, reader, 'terminate'), {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    });
    return response.ok ? { ok: true, value: true } : { ok: false, error: 'Il Solo non ha accettato l’annullo: premi la X sul lettore.' };
  } catch {
    return { ok: false, error: 'SumUp non risponde: premi la X sul lettore per annullare.' };
  }
}

export type SoloTxState = 'paid' | 'failed' | 'pending' | 'missing' | 'unknown';
export type SoloPoll = { tx: SoloTxState; txCode: string | null; amount: number | null; readerIdle: boolean | null };

/** Legge l'esito della transazione e se il Solo è tornato libero. Sola lettura. */
export async function readSoloPoll(key: string, merchant: string, reader: string, clientTxId: string, request: typeof fetch = fetch): Promise<SoloPoll> {
  const headers = { Authorization: `Bearer ${key}`, Accept: 'application/json' };
  const get = (url: string) => request(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(12000), headers });
  const [txRes, statusRes] = await Promise.allSettled([
    get(`https://api.sumup.com/v2.1/merchants/${encodeURIComponent(merchant)}/transactions?client_transaction_id=${encodeURIComponent(clientTxId)}`),
    get(readerUrl(merchant, reader, 'status')),
  ]);
  const poll: SoloPoll = { tx: 'unknown', txCode: null, amount: null, readerIdle: null };
  if (txRes.status === 'fulfilled') {
    if (txRes.value.status === 404) poll.tx = 'missing';
    else if (txRes.value.ok) {
      const body = await txRes.value.json().catch(() => null) as Record<string, unknown> | null;
      const status = String(body?.['status'] ?? '').toUpperCase();
      poll.tx = status === 'SUCCESSFUL' ? 'paid' : status === 'FAILED' || status === 'CANCELLED' ? 'failed' : status === 'PENDING' ? 'pending' : 'unknown';
      if (typeof body?.['transaction_code'] === 'string') poll.txCode = body['transaction_code'];
      if (typeof body?.['amount'] === 'number') poll.amount = body['amount'];
    }
  }
  if (statusRes.status === 'fulfilled' && statusRes.value.ok) {
    const body = await statusRes.value.json().catch(() => null) as { data?: { status?: unknown; state?: unknown } } | null;
    if (body?.data?.status === 'ONLINE' && typeof body.data.state === 'string') poll.readerIdle = body.data.state === 'IDLE';
  }
  return poll;
}

export const SOLO_POLL_MS = 2000;
export const SOLO_START_GRACE_MS = 75_000;
export const SOLO_TIMEOUT_MS = 5 * 60_000;
export type SoloOutcome = 'wait' | 'paid' | 'failed' | 'cancelled' | 'timeout';

/**
 * Decide l'esito di un pagamento sul Solo a ogni lettura.
 * Un pagamento riuscito vince sempre, anche dopo «Annulla»: la carta è stata addebitata e l'incasso va registrato.
 * L'annullo vale solo quando la transazione risulta fallita o il lettore è tornato libero per più letture di fila.
 */
export function soloStep(state: { cancelled: boolean; idleSeen: number; elapsedMs: number }, poll: SoloPoll): { outcome: SoloOutcome; idleSeen: number } {
  if (poll.tx === 'paid') return { outcome: 'paid', idleSeen: 0 };
  if (poll.tx === 'failed') return { outcome: state.cancelled ? 'cancelled' : 'failed', idleSeen: 0 };
  const idleSeen = poll.readerIdle === true ? state.idleSeen + 1 : poll.readerIdle === false ? 0 : state.idleSeen;
  if (poll.tx !== 'unknown') {
    const needed = poll.tx === 'missing' ? 2 : 3;
    if (state.cancelled && idleSeen >= needed) return { outcome: 'cancelled', idleSeen };
    if (!state.cancelled && poll.tx === 'missing' && idleSeen >= 3 && state.elapsedMs > SOLO_START_GRACE_MS) return { outcome: 'failed', idleSeen };
  }
  if (state.elapsedMs > SOLO_TIMEOUT_MS) return { outcome: 'timeout', idleSeen };
  return { outcome: 'wait', idleSeen };
}
