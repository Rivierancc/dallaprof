import { describe, expect, it } from 'vitest';
import { assertCashAdjust, cashLinesToOrderItems, cashTotal, priceCashLines, type CashLine, type CashProduct } from './cash-bank';
import { fiscalLineItems } from './cash-open-item';
import { fiscalReceiptXml } from './epson-fiscal';

const delivery: CashProduct = { id: 'd1', category_id: 'deliveroo:Piadine', name: 'Piadina AC/DC', price: 13, sold_out: false };
const shop: CashProduct = { id: 's1', category_id: 'cat-1', name: 'Panino', price: 7, sold_out: false };
const line = (id: string, productId: string, extra: Partial<CashLine> = {}): CashLine => ({ id, productId, name: 'x', price: 0.01, qty: 1, note: '', ...extra });
const adjust = (price: number, extra: Partial<CashLine> = {}): CashLine => ({ id: 'adj', productId: '', adjust: true, name: 'qualsiasi', price, qty: 1, note: '', ...extra });

describe('Prezzi Deliveroo e Just Eat modificabili prima dello scontrino', () => {
  it('un piatto delivery tiene il prezzo battuto a mano, senza toccare il listino', () => {
    const rows = priceCashLines([line('a', 'd1', { custom: 11.5, qty: 2 }), line('b', 'd1')], [delivery]);
    expect(rows.map(r => r.price)).toEqual([11.5, 13]);
    expect(cashTotal(rows)).toBe(36);
  });
  it('un piatto del locale ignora il prezzo battuto a mano', () => {
    const rows = priceCashLines([line('a', 's1', { custom: 1 })], [shop]);
    expect(rows[0]?.price).toBe(7);
    expect(rows[0]?.custom).toBeUndefined();
  });
  it('rifiuta un prezzo a zero o fuori misura', () => {
    expect(() => priceCashLines([line('a', 'd1', { custom: 0 })], [delivery])).toThrow('Prezzo non valido');
    expect(() => priceCashLines([line('a', 'd1', { custom: 10000 })], [delivery])).toThrow('Prezzo non valido');
  });
  it('la voce Aggiustamento vale in meno o in più e cambia il totale', () => {
    const minus = priceCashLines([line('a', 'd1'), adjust(-2.5)], [delivery]);
    expect(minus[1]).toMatchObject({ adjust: true, name: 'Aggiustamento', price: -2.5, qty: 1, productId: '' });
    expect(cashTotal(minus)).toBe(10.5);
    expect(cashTotal(priceCashLines([line('a', 'd1'), adjust(1.2)], [delivery]))).toBe(14.2);
    expect(() => priceCashLines([line('a', 'd1'), adjust(0)], [delivery])).toThrow('Aggiustamento non valido');
  });
  it('l’aggiustamento esiste solo sui conti delivery, una volta sola e senza azzerare il conto', () => {
    const product = priceCashLines([line('a', 'd1')], [delivery]);
    expect(() => assertCashAdjust([...product, adjust(-2)], true)).not.toThrow();
    expect(() => assertCashAdjust([...product, adjust(-2)], false)).toThrow('solo nei conti Deliveroo e Just Eat');
    expect(() => assertCashAdjust([adjust(2)], true)).toThrow('almeno un prodotto');
    expect(() => assertCashAdjust([...product, adjust(-2), adjust(1, { id: 'adj2' })], true)).toThrow('un solo aggiustamento');
    expect(() => assertCashAdjust([...product, adjust(-13)], true)).toThrow('azzerare');
  });
  it('l’aggiustamento non arriva mai in cucina', () => {
    const rows = priceCashLines([line('a', 'd1'), adjust(-2)], [delivery]);
    expect(cashLinesToOrderItems(rows).map(i => i.name)).toEqual(['Piadina AC/DC']);
  });
  it('sullo scontrino fiscale il meno esce come SCONTO e il più come riga a parte', () => {
    const minus = priceCashLines([line('a', 'd1'), adjust(-2)], [delivery]);
    const xmlMinus = fiscalReceiptXml({ items: fiscalLineItems(minus), total: 11 }, 'deliveroo', 1, 1);
    expect(xmlMinus).toContain('description="SCONTO" amount="2.00"');
    expect(xmlMinus).toContain('payment="11.00"');
    const plus = priceCashLines([line('a', 'd1'), adjust(1.5)], [delivery]);
    const xmlPlus = fiscalReceiptXml({ items: fiscalLineItems(plus), total: 14.5 }, 'deliveroo', 1, 1);
    expect(xmlPlus).toContain('unitPrice="1.50"');
    expect(xmlPlus).not.toContain('SCONTO');
  });
});
