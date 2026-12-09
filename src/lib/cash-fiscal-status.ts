import type { FiscalReply } from '@/lib/epson-fiscal';

export type CashFiscalStatus = 'emitted' | 'failed';
/** Cosa è stato incassato: un pagamento di Cassa oppure un tavolo chiuso dalla Sala. */
export type CashFiscalTarget = 'payment' | 'table';
export const cleanCashFiscalTarget = (value: unknown): CashFiscalTarget => value === 'table' ? 'table' : 'payment';

export const cleanCashFiscalStatus = (value: unknown): CashFiscalStatus | null =>
  value === 'emitted' || value === 'failed' ? value : null;

/** Uno scontrino fiscale si può emettere in un secondo momento solo per un incasso di Cassa o un tavolo chiuso dalla Sala, non stornato e non ancora fiscalizzato. */
export function canEmitFiscalLater(entry: { kind: string; amount: number; fiscalStatus?: CashFiscalStatus | null; voided?: unknown }): boolean {
  return (entry.kind === 'payment' || entry.kind === 'table') && entry.amount > 0 && entry.fiscalStatus !== 'emitted' && !entry.voided;
}

/** Uno scontrino già emesso non torna mai «non emesso». */
export function nextCashFiscalStatus(current: CashFiscalStatus | null, next: CashFiscalStatus): CashFiscalStatus {
  return current === 'emitted' ? 'emitted' : next;
}

export function fiscalDocumentLabel(reply: FiscalReply): string {
  const doc = reply.info['fiscalReceiptNumber']?.trim() ?? '';
  const z = reply.info['zRepNumber']?.trim() ?? '';
  return [z ? `Z ${z}` : '', doc ? `doc. ${doc}` : ''].filter(Boolean).join(' · ').slice(0, 60);
}
