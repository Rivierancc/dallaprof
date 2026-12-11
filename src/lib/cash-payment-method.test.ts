import { describe, expect, it } from 'vitest';
import { changeableCashMethods, cleanCashMethod, orderPaymentMethod } from './cash-payment-method';

describe('cambio metodo di pagamento su una vendita incassata', () => {
  it('sposta un incasso di cassa fra contanti, carta, Deliveroo e Just Eat', () => {
    expect(changeableCashMethods({ kind: 'payment', method: 'contanti' })).toEqual(['carta', 'mypos', 'deliveroo', 'justeat']);
    expect(changeableCashMethods({ kind: 'payment', method: 'justeat' })).toEqual(['contanti', 'carta', 'mypos', 'deliveroo']);
  });
  it('lascia ordini del Totem e tavoli della Sala solo fra contanti e carta', () => {
    expect(changeableCashMethods({ kind: 'table', method: 'carta' })).toEqual(['contanti']);
    expect(changeableCashMethods({ kind: 'order', method: 'contanti' })).toEqual(['carta']);
  });
  it('non permette il cambio su una vendita con annullo, anche in attesa', () => {
    expect(changeableCashMethods({ kind: 'payment', method: 'contanti', voided: { status: 'pending' } })).toEqual([]);
    expect(changeableCashMethods({ kind: 'payment', method: 'contanti', voided: { status: 'confirmed' } })).toEqual([]);
  });
  it('rifiuta metodi sconosciuti e traduce per ordini e tavoli', () => {
    expect(cleanCashMethod('mypos')).toBe('mypos');
    expect(orderPaymentMethod('mypos')).toBe('mypos');
    expect(cleanCashMethod('bonifico')).toBeNull();
    expect(orderPaymentMethod('carta')).toBe('card');
    expect(orderPaymentMethod('contanti')).toBe('cash');
  });
});
