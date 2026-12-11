import { describe, expect, it } from 'vitest';
import {
  applyRevenueVoids,
  cleanCashBookInput,
  cleanCashBookUpdate,
  singleCashBookEntry,
  cleanDeliveryChannels,
  computeCashDrawerBalance,
  summarizeRevenue,
} from './cash-backoffice';

describe('cash-backoffice', () => {
  it('separa myPOS da carta e contanti e include il totale generale', () => {
    const res = summarizeRevenue([{method:'mypos',amount:12},{method:'mypos',amount:8},{method:'carta',amount:30},{method:'contanti',amount:10}]);
    expect(res.mypos).toBe(20);
    expect(res.myposCount).toBe(2);
    expect(res.card).toBe(30);
    expect(res.cash).toBe(10);
    expect(res.total).toBe(60);
    expect(res.totalCount).toBe(4);
    expect(computeCashDrawerBalance(res.cash, []).expectedInDrawer).toBe(10);
  });
  it('uno storno myPOS non sottrae né contanti né SumUp', () => {
    const res = applyRevenueVoids(summarizeRevenue([{method:'mypos',amount:20},{method:'carta',amount:30},{method:'contanti',amount:10}]), [{method:'mypos',amount:5}]);
    expect(res.mypos).toBe(15); expect(res.card).toBe(30); expect(res.cash).toBe(10); expect(res.total).toBe(55);
  });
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

  it('corrects a recorded movement without touching its date and recalculates the drawer', () => {
    const id = '11111111-2222-3333-4444-555555555555';
    const clean = cleanCashBookUpdate({ id, kind: 'float', category: ' Fondo cassa iniziale ', amount: 120, note: '' });
    expect(clean).toEqual({ id, kind: 'float', category: 'Fondo cassa iniziale', amount: 120, note: '' });
    expect('occurredAt' in clean).toBe(false);
    expect(() => cleanCashBookUpdate({ id: 'x', kind: 'float', amount: 120 })).toThrow();
    expect(() => cleanCashBookUpdate({ id, kind: 'float', amount: 0 })).toThrow();
    // Fondo corretto da 100 a 120: i contanti attesi salgono di 20.
    expect(computeCashDrawerBalance(50, [{ kind: 'float', amount: 100 }]).expectedInDrawer).toBe(150);
    expect(computeCashDrawerBalance(50, [{ kind: 'float', amount: clean.amount }]).expectedInDrawer).toBe(170);
  });

  it('a drawer tile edits the only movement of its kind, otherwise adds a new one', () => {
    const entries = [{ kind: 'float' as const, id: 'a' }, { kind: 'expense' as const, id: 'b' }, { kind: 'expense' as const, id: 'c' }];
    expect(singleCashBookEntry(entries, 'float')?.id).toBe('a');
    expect(singleCashBookEntry(entries, 'expense')).toBeNull();
    expect(singleCashBookEntry(entries, 'withdrawal')).toBeNull();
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