import { describe, expect, it } from 'vitest';
import { cashTotal, cleanCashMode, pageProducts, priceCashLines, splitCashLine, validCashColor, type CashLine } from './cash-bank';
const line: CashLine = { id: 'one', productId: 'p', name: 'Panino', price: 7.1, qty: 3, note: '' };
describe('Cassa Banco', () => {
 it('consente attivazione autonoma senza altri moduli', () => expect(cleanCashMode('standalone')).toBe('standalone'));
 it('resta spenta senza attivazione esplicita', () => expect(cleanCashMode(undefined)).toBe('off'));
 it('dissocia tre prodotti in tre righe senza cambiare totale', () => { let i = 0; const rows = splitCashLine([line], 'one', () => String(++i)); expect(rows.map(r => r.qty)).toEqual([1,1,1]); expect(cashTotal(rows)).toBe(21.3); });
 it('non perde prodotti tra le pagine orizzontali', () => { const pages = pageProducts(Array.from({ length: 25 }, (_, i) => i), 12); expect(pages.map(p => p.length)).toEqual([12,12,1]); expect(pages.flat()).toHaveLength(25); });
 it('usa il prezzo salvato del prodotto, non quello inviato dal dispositivo', () => { const priced = priceCashLines([{ ...line, price: 0.01 }], [{ id:'p', name:'Panino', price:7.1, sold_out:false }]); expect(cashTotal(priced)).toBe(21.3); });
 it('rifiuta un prodotto esaurito', () => expect(() => priceCashLines([line], [{ id:'p', name:'Panino', price:7.1, sold_out:true }])).toThrow());
 it('consente un colore libero valido ma non contenuti arbitrari', () => { expect(validCashColor('#112233')).toBe(true); expect(validCashColor('url(x)')).toBe(false); });
});
