export type VoidTarget = { id: string; kind: 'payment' | 'order' };
export type FiscalReference = { date: string; zNumber: number; documentNumber: number; serial: string };
export type VoidRequest = VoidTarget & {
  mode: 'fiscal' | 'demo';
  reference: FiscalReference | null;
  reason: string;
  refundVerified: boolean;
  originalVerified: boolean;
};
export type ReceiptVoid = {
  id: string;
  status: 'pending' | 'confirmed';
  mode: 'fiscal' | 'demo';
  amount: number;
  method: string;
  reason: string;
  reference: FiscalReference | null;
  confirmedAt: string | null;
  evidence: string;
};

export type ReceiptVoidMode = 'fiscal' | 'demo';

export function resolveReceiptVoidMode(input: {
  requestedMode: ReceiptVoidMode; licenseStatus?: string | null; fiscalStatus?: string | null;
}): ReceiptVoidMode {
  if (input.fiscalStatus === 'emitted') return 'fiscal';
  if (input.licenseStatus === 'demo' || input.fiscalStatus === 'failed') return input.requestedMode;
  return 'fiscal';
}



export function cleanVoidTarget(input: VoidTarget): VoidTarget {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input?.id ?? '') ||
    (input?.kind !== 'payment' && input?.kind !== 'order')) throw new Error('Pagamento non valido.');
  return { id: input.id, kind: input.kind };
}

export function cleanFiscalReference(input: FiscalReference): FiscalReference {
  const date = String(input?.date ?? '');
  const parsed = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || parsed.getTime() > Date.now() + 86400000) {
    throw new Error('Data dello scontrino non valida.');
  }
  const zNumber = Number(input?.zNumber);
  const documentNumber = Number(input?.documentNumber);
  if (![zNumber, documentNumber].every(n => Number.isInteger(n) && n >= 1 && n <= 9999)) {
    throw new Error('Inserisci i due numeri fiscali da 0001 a 9999, non il numero del cliente.');
  }
  const serial = String(input?.serial ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{11}$/.test(serial)) throw new Error('La matricola RT deve contenere 11 lettere o cifre.');
  return { date, zNumber, documentNumber, serial };
}

export function cleanVoidRequest(input: VoidRequest): VoidRequest {
  const target = cleanVoidTarget(input);
  if (input.mode !== 'demo' && input.mode !== 'fiscal') throw new Error('Modalità annullo non valida.');
  const reason = String(input.reason ?? '').trim().slice(0, 240);
  if (reason.length < 3) throw new Error('Indica il motivo dell’annullo.');
  if (input.refundVerified !== true || input.originalVerified !== true) {
    throw new Error('Conferma il documento originale e la restituzione dell’importo (o il mancato incasso).');
  }
  return {
    ...target, mode: input.mode, reason, refundVerified: true, originalVerified: true,
    reference: input.mode === 'fiscal' ? cleanFiscalReference(input.reference as FiscalReference) : null,
  };
}

export function receiptVoidFromRow(row: Record<string, unknown>): ReceiptVoid {
  return {
    id: String(row['id']), status: row['status'] === 'confirmed' ? 'confirmed' : 'pending',
    mode: row['mode'] === 'demo' ? 'demo' : 'fiscal', amount: Number(row['amount']),
    method: String(row['method']), reason: String(row['reason']),
    reference: row['reference'] && typeof row['reference'] === 'object' ? row['reference'] as FiscalReference : null,
    confirmedAt: typeof row['confirmed_at'] === 'string' ? row['confirmed_at'] : null,
    evidence: String(row['evidence'] ?? ''),
  };
}

export function netHistoryAmount(amount: number, annulment?: ReceiptVoid | null): number {
  return annulment?.status === 'confirmed' ? 0 : amount;
}

/**
 * Caso unico in cui un incasso Cassa puo' sparire definitivamente dall'archivio:
 * scontrino fiscale mai emesso e storno Solo gestionale gia' confermato.
 * La RPC rivalida gli stessi dati sotto lock; questo predicato serve solo a
 * mostrare il pulsante nel caso ammesso.
 */
export function canDeleteNonFiscalVoidedCashPayment(entry: {
  kind: string;
  amount: number;
  method: string;
  fiscalStatus?: string | null;
  fiscalDocument?: string | null;
  voided?: ReceiptVoid | null;
}): boolean {
  const annulment = entry.voided;
  return entry.kind === 'payment'
    && entry.fiscalStatus === 'failed'
    && !String(entry.fiscalDocument ?? '').trim()
    && annulment?.status === 'confirmed'
    && annulment.mode === 'demo'
    && annulment.reference === null
    && annulment.amount === entry.amount
    && annulment.method === entry.method;
}
