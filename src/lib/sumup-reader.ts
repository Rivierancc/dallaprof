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