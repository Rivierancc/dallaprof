import { describe, expect, it } from 'vitest';
import type { CashLine } from './cash-bank';
import {
  computePaymentDiscount,
  computePaymentTotals,
  computeRomanaSubtotal,
  computeSelectionSubtotal,
  tabPaidAmount,
  tabRemainingAmount,
} from './cash-payment';

const line = (id: string, name: string, price: number, qty = 1, paid = false): CashLine => ({
  id, productId: `p-${id}`, name, price, qty, note: '', paid,
});

describe('regole di pagamento, divisioni e sconti Cassa Banco', () => {
  it('calcola lo sconto 1 € ogni 10 € solo sugli scaglioni interi da 10 €', () => {
    expect(computePaymentDiscount(9.9, 'ten_for_one').discount).toBe(0);
    expect(computePaymentDiscount(10, 'ten_for_one').discount).toBe(1);
    expect(computePaymentDiscount(28.5, 'ten_for_one').discount).toBe(2);
    expect(computePaymentDiscount(30, 'ten_for_one').discount).toBe(3);
  });

  it('applica lo sconto Gold percentuale solo ai piatti selezionati alla genovese', () => {
    const lines = [line('1', 'Hamburger', 12, 2), line('2', 'Coca-Cola', 3, 2)];
    // Il cliente Gold paga 1 Hamburger + 1 Coca-Cola = 15,00 € con sconto 10%
    const sub = computeSelectionSubtotal(lines, [
      { id: '1', qty: 1, free: false },
      { id: '2', qty: 1, free: false },
    ]);
    expect(sub).toBe(15);
    const totals = computePaymentTotals(sub, 'percent', 10);
    expect(totals.discount).toBe(1.5);
    expect(totals.total).toBe(13.5);
  });

  it('azzera solo i piatti segnati in omaggio lasciando gli altri a prezzo pieno', () => {
    const lines = [line('1', 'Piadina', 9, 1), line('2', 'Caffè', 1.5, 1)];
    const sub = computeSelectionSubtotal(lines, [
      { id: '1', qty: 1, free: false },
      { id: '2', qty: 1, free: true },
    ]);
    expect(sub).toBe(9);
    expect(computePaymentTotals(sub, 'none').total).toBe(9);
  });

  it('calcola le quote alla romana e salda l’ultimo centesimo sull’ultima quota', () => {
    // 10 € diviso 3 persone: prima quota 3,33 €, poi residuo 6,67 € diviso 2 = 3,34 €, ultima = 3,33 €
    const q1 = computeRomanaSubtotal(10, 3, 1);
    expect(q1).toBe(3.33);
    const remAfter1 = Math.round((10 - q1) * 100) / 100;
    const q2 = computeRomanaSubtotal(remAfter1, 2, 1);
    expect(q2).toBe(3.34);
    const remAfter2 = Math.round((remAfter1 - q2) * 100) / 100;
    const q3 = computeRomanaSubtotal(remAfter2, 1, 1);
    expect(q3).toBe(3.33);
    expect(Math.round((q1 + q2 + q3) * 100) / 100).toBe(10);
    // Uno paga per 2 su 3 persone
    expect(computeRomanaSubtotal(30, 3, 2)).toBe(20);
  });

  it('non applica mai lo sconto alla commissione Just Eat', () => {
    const totals = computePaymentTotals(20, 'percent', 10, 0.3);
    expect(totals.discount).toBe(2);
    expect(totals.fee).toBe(0.3);
    expect(totals.total).toBe(18.3);
  });

  it('calcola residuo e incassato tenendo conto delle quote parziali alla romana', () => {
    const lines = [line('1', 'Burger', 15, 2, false)];
    expect(tabRemainingAmount(lines, 10)).toBe(20);
    expect(tabPaidAmount(lines, 10)).toBe(10);
  });
});