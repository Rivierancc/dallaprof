import { createServerFn } from '@tanstack/react-start';
import type { SoloPoll } from '@/lib/sumup-reader';

type SoloTarget = { key: string; merchant: string; reader: string; currency: string };

/** Lettore Solo scelto per la Cassa: serve l'accesso del personale e la Cassa abilitata, mai la password del titolare. */
async function soloTarget(): Promise<SoloTarget | null> {
  const { requireCashAccess } = await import('@/lib/staff.server');
  await requireCashAccess();
  const { readSumupRow } = await import('@/lib/sumup.server');
  const row = await readSumupRow();
  if (!row?.api_key || !row.merchant_code || !row.selected_reader_id) return null;
  return { key: row.api_key, merchant: row.merchant_code, reader: row.selected_reader_id, currency: row.currency || 'EUR' };
}

export const cashSoloReady = createServerFn({ method: 'GET' }).handler(async (): Promise<{ ready: boolean }> => {
  try { return { ready: Boolean(await soloTarget()) }; } catch { return { ready: false }; }
});

export const startCashSolo = createServerFn({ method: 'POST' })
  .inputValidator((d: { amount: number; description?: string }) => {
    const amount = Math.round(Number(d.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0 || amount >= 100000) throw new Error('Importo non valido per il POS.');
    return { amount, description: String(d.description ?? '').trim().slice(0, 80) };
  })
  .handler(async ({ data }): Promise<{ ok: true; clientTxId: string } | { ok: false; error: string }> => {
    const target = await soloTarget();
    if (!target) return { ok: false, error: 'Nessun Solo abbinato: abbinalo in Back Office → Terminale POS.' };
    const { startSoloCheckout } = await import('@/lib/sumup-reader');
    const started = await startSoloCheckout(target.key, target.merchant, target.reader, { amount: data.amount, currency: target.currency, description: data.description });
    return started.ok ? { ok: true, clientTxId: started.value.clientTxId } : started;
  });

export const pollCashSolo = createServerFn({ method: 'POST' })
  .inputValidator((d: { clientTxId: string }) => {
    const clientTxId = String(d.clientTxId ?? '').trim();
    if (!/^[A-Za-z0-9:;_.-]{8,200}$/.test(clientTxId)) throw new Error('Pagamento POS non valido.');
    return { clientTxId };
  })
  .handler(async ({ data }): Promise<SoloPoll> => {
    const target = await soloTarget();
    if (!target) return { tx: 'unknown', txCode: null, amount: null, readerIdle: null };
    const { readSoloPoll } = await import('@/lib/sumup-reader');
    return readSoloPoll(target.key, target.merchant, target.reader, data.clientTxId);
  });

export const cancelCashSolo = createServerFn({ method: 'POST' }).handler(async (): Promise<{ ok: true } | { ok: false; error: string }> => {
  const target = await soloTarget();
  if (!target) return { ok: false, error: 'Nessun Solo abbinato.' };
  const { terminateSoloCheckout } = await import('@/lib/sumup-reader');
  const done = await terminateSoloCheckout(target.key, target.merchant, target.reader);
  return done.ok ? { ok: true } : done;
});
