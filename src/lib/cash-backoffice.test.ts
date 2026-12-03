import { describe, expect, it } from 'vitest';
import {
  cleanCashBookInput,
  cleanDeliveryChannels,
  computeCashDrawerBalance,
  summarizeRevenue,
} from './cash-backoffice';

describe('cash-backoffice', () => {
  it('summarizes revenue by payment method (cash, card, deliveroo, justeat)', () => {
    const res = summarizeRevenue([
      { method: 'contanti', amount: 15.5 },
      { method: 'cash', amount: 10 },
      { method: 'carta', amount: 24 },
      { method: 'card', amount: 12.5 },
      { method: 'deliveroo', amount: 18.36 },
      { method: 'justeat', amount: 21.3 },
    ]);
    expect(res.cash).toBe(25.5);
    expect(res.cashCount).toBe(2);
    expect(res.card).toBe(36.5);
    expect(res.cardCount).toBe(2);
    expect(res.deliveroo).toBe(18.36);
    expect(res.deliverooCount).toBe(1);
    expect(res.justeat).toBe(21.3);
    expect(res.justeatCount).toBe(1);
    expect(res.total).toBe(101.66);
    expect(res.totalCount).toBe(6);
  });

  it('computes expected cash in drawer from float + cash sales - expenses - withdrawals', () => {
    const balance = computeCashDrawerBalance(320.5, [
      { kind: 'float', amount: 150 },
      { kind: 'expense', amount: 28.4 },
      { kind: 'expense', amount: 12.1 },
      { kind: 'withdrawal', amount: 100 },
    ]);
    expect(balance.floatIn).toBe(150);
    expect(balance.cashSales).toBe(320.5);
    expect(balance.expenses).toBe(40.5);
    expect(balance.withdrawals).toBe(100);
    expect(balance.expectedInDrawer).toBe(330);
  });

  it('validates cash book inputs and rejects invalid or negative amounts', () => {
    const clean = cleanCashBookInput({
      kind: 'expense',
      category: '  Fornitori  ',
      amount: 18.556,
      note: 'Pane fresco',
    });
    expect(clean.kind).toBe('expense');
    expect(clean.category).toBe('Fornitori');
    expect(clean.amount).toBe(18.56);
    expect(clean.note).toBe('Pane fresco');

    expect(() => cleanCashBookInput({ kind: 'expense', amount: 0 })).toThrow();
    expect(() => cleanCashBookInput({ kind: 'withdrawal', amount: -5 })).toThrow();
    expect(() => cleanCashBookInput({ kind: 'invalid', amount: 10 })).toThrow();
  });

  it('validates delivery channel settings and fee bounds', () => {
    const ok = cleanDeliveryChannels({ deliverooEnabled: true, justeatEnabled: false, justeatFee: 0.3 });
    expect(ok).toEqual({ deliverooEnabled: true, justeatEnabled: false, justeatFee: 0.3 });
    expect(() => cleanDeliveryChannels({ deliverooEnabled: true, justeatEnabled: true, justeatFee: -1 })).toThrow();
    expect(() => cleanDeliveryChannels({ deliverooEnabled: true, justeatEnabled: true, justeatFee: 100 })).toThrow();
  });
});