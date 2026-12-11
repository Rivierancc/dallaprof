/* Correzione del metodo di pagamento su una vendita già incassata (errore di battitura).
   Cambia solo la voce in cui l'incasso viene conteggiato: importo, sconto e commissione restano quelli registrati. */
export const CASH_METHODS = ['contanti', 'carta', 'mypos', 'deliveroo', 'justeat'] as const;
export type CashMethod = (typeof CASH_METHODS)[number];
export type CashMethodTarget = 'payment' | 'order' | 'table';

export const cleanCashMethod = (v: unknown): CashMethod | null =>
  v === 'contanti' || v === 'carta' || v === 'mypos' || v === 'deliveroo' || v === 'justeat' ? v : null;

export const cleanCashMethodTarget = (v: unknown): CashMethodTarget =>
  v === 'table' ? 'table' : v === 'order' ? 'order' : 'payment';

/** Metodi verso cui si può spostare la vendita: nessuno se ha un annullo (anche in attesa);
    gli ordini del Totem e i tavoli della Sala restano fra contanti e carta. */
export function changeableCashMethods(entry: { kind: string; method: string; voided?: unknown }): CashMethod[] {
  if (entry.voided) return [];
  const pool: readonly CashMethod[] = cleanCashMethodTarget(entry.kind) === 'payment' ? CASH_METHODS : ['contanti', 'carta'];
  return pool.filter(m => m !== entry.method);
}

/** Valore salvato su ordini e tavoli, che usano cash/card. */
export const orderPaymentMethod = (m: CashMethod): 'cash' | 'card' | 'mypos' => (m === 'mypos' ? 'mypos' : m === 'carta' ? 'card' : 'cash');

/** myPOS is external: only an explicit staff declaration after the slide permits settlement. */
export function assertMyposConfirmed(method: string, confirmed: unknown) {
  if (method === 'mypos' && confirmed !== true) throw new Error('Conferma con lo slide che la transazione myPOS è già approvata.');
}
