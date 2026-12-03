import { cashPaidTotal, cashUnpaidTotal, type CashLine } from './cash-bank';

export type PaymentSplitMode = 'full' | 'genovese' | 'romana';
export type PaymentDiscountType = 'none' | 'ten_for_one' | 'percent' | 'amount';
export type PaymentLineSelection = { id: string; qty: number; free: boolean };
export type PaymentTotals = { subtotal: number; discount: number; fee: number; total: number; discountLabel: string };

export const GOLD_DISCOUNT_PRESETS = [10, 15, 20] as const;

export function tabRemainingAmount(lines: readonly CashLine[], paidPartial = 0): number {
  const unpaidCents = Math.round(cashUnpaidTotal(lines as CashLine[]) * 100);
  const partialCents = Math.max(0, Math.round(paidPartial * 100));
  return Math.max(0, unpaidCents - partialCents) / 100;
}

export function tabPaidAmount(lines: readonly CashLine[], paidPartial = 0): number {
  const paidCents = Math.round(cashPaidTotal(lines as CashLine[]) * 100);
  const partialCents = Math.max(0, Math.round(paidPartial * 100));
  return (paidCents + partialCents) / 100;
}

export function computePaymentDiscount(subtotal: number, type: PaymentDiscountType, value = 0): { discount: number; label: string } {
  const subCents = Math.max(0, Math.round(subtotal * 100));
  if (subCents <= 0 || type === 'none') return { discount: 0, label: '' };
  if (type === 'ten_for_one') {
    const steps = Math.floor(subCents / 1000);
    const discCents = Math.min(subCents, steps * 100);
    return { discount: discCents / 100, label: 'Sconto 1 € ogni 10 €' };
  }
  const safeVal = Number.isFinite(value) && value > 0 ? value : 0;
  if (type === 'percent') {
    const pct = Math.min(100, safeVal);
    const discCents = Math.round((subCents * pct) / 100);
    return { discount: discCents / 100, label: pct > 0 ? `Sconto ${pct}%` : '' };
  }
  const discCents = Math.min(subCents, Math.round(safeVal * 100));
  return { discount: discCents / 100, label: discCents > 0 ? 'Sconto fisso' : '' };
}

export function computeSelectionSubtotal(
  lines: readonly CashLine[],
  selections: readonly PaymentLineSelection[],
  paidPartial = 0,
  selectingAllUnpaid = false,
): number {
  let cents = 0;
  for (const sel of selections) {
    const line = lines.find(l => l.id === sel.id && !l.paid);
    if (!line) continue;
    const qty = Math.min(line.qty, Math.max(1, Math.floor(sel.qty)));
    if (!sel.free) cents += Math.round(line.price * 100) * qty;
  }
  if (selectingAllUnpaid && paidPartial > 0) {
    cents = Math.max(0, cents - Math.round(paidPartial * 100));
  }
  return cents / 100;
}

export function computeRomanaSubtotal(openRemaining: number, people: number, shares: number): number {
  const remCents = Math.max(0, Math.round(openRemaining * 100));
  if (remCents <= 0) return 0;
  const safePeople = Math.max(1, Math.min(99, Math.floor(people)));
  const safeShares = Math.max(1, Math.min(safePeople, Math.floor(shares)));
  if (safeShares >= safePeople) return remCents / 100;
  return Math.min(remCents, Math.round((remCents * safeShares) / safePeople)) / 100;
}

export function computePaymentTotals(
  subtotal: number,
  discountType: PaymentDiscountType,
  discountValue = 0,
  fee = 0,
): PaymentTotals {
  const subCents = Math.max(0, Math.round(subtotal * 100));
  const { discount, label } = computePaymentDiscount(subCents / 100, discountType, discountValue);
  const discCents = Math.round(discount * 100);
  const feeCents = Number.isFinite(fee) && fee > 0 ? Math.round(fee * 100) : 0;
  const totalCents = Math.max(0, subCents - discCents) + feeCents;
  return { subtotal: subCents / 100, discount: discCents / 100, fee: feeCents / 100, total: totalCents / 100, discountLabel: label };
}