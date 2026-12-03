import { describe, expect, it } from 'vitest';
import { cashReference, cashTotal, cleanCashMode, pageProducts, priceCashLines, splitCashLine, validCashColor, type CashLine } from './cash-bank';
const line: CashLine = { id: 'one', productId: 'p', name: 'Panino', price: 7.1, qty: 3, note: '' };
describe('Cassa Banco', () => {
 it('il nome occupa il terzo posto e il conto successivo resta Cliente 4',()=>{expect([cashReference('',1),cashReference('',2),cashReference('Mario',3),cashReference('',4)]).toEqual(['Cliente 1','Cliente 2','Mario','Cliente 4']);});
 it('aggiunge tre piatti uguali con extra e sottrazioni senza scontare gli ingredienti tolti',()=>{const rows=priceCashLines([{...line,price:0.01,extras:['Formaggio'],removed:['Cipolla']}],[{id:'p',name:'Panino',price:7.1,sold_out:false,ingredients:['Cipolla'],extras:[{name:'Formaggio',price:1.5}]}]);expect(rows[0]?.price).toBe(8.6);expect(rows[0]?.removed).toEqual(['Cipolla']);expect(rows[0]?.extras).toEqual(['Formaggio']);expect(cashTotal(rows)).toBe(25.8);});
 it('non accetta extra estranei al prodotto',()=>expect(()=>priceCashLines([{...line,extras:['Extra inventato']}],[{id:'p',name:'Panino',price:7.1,sold_out:false}])).toThrow('Extra'));
 it('rifiuta un extra non disponibile nell’archivio',()=>expect(()=>priceCashLines([{...line,extras:['Formaggio']}],[{id:'p',name:'Panino',price:7.1,sold_out:false,extras:[{name:'Formaggio',price:1.5}]}],['formaggio'])).toThrow('Extra'));
 it('mantiene modifiche e quantità quando dissocia più piatti',()=>{const rows=splitCashLine([{...line,extras:['Formaggio'],removed:['Cipolla']}],'one',()=>crypto.randomUUID());expect(rows).toHaveLength(3);expect(rows.every(r=>r.qty===1&&r.extras?.[0]==='Formaggio'&&r.removed?.[0]==='Cipolla')).toBe(true);});
 it('consente attivazione autonoma senza altri moduli', () => expect(cleanCashMode('standalone')).toBe('standalone'));
 it('resta spenta senza attivazione esplicita', () => expect(cleanCashMode(undefined)).toBe('off'));
 it('dissocia tre prodotti in tre righe senza cambiare totale', () => { let i = 0; const rows = splitCashLine([line], 'one', () => String(++i)); expect(rows.map(r => r.qty)).toEqual([1,1,1]); expect(cashTotal(rows)).toBe(21.3); });
 it('non perde prodotti tra le pagine orizzontali', () => { const pages = pageProducts(Array.from({ length: 25 }, (_, i) => i), 12); expect(pages.map(p => p.length)).toEqual([12,12,1]); expect(pages.flat()).toHaveLength(25); });
 it('usa il prezzo salvato del prodotto, non quello inviato dal dispositivo', () => { const priced = priceCashLines([{ ...line, price: 0.01 }], [{ id:'p', name:'Panino', price:7.1, sold_out:false }]); expect(cashTotal(priced)).toBe(21.3); });
 it('rifiuta un prodotto esaurito', () => expect(() => priceCashLines([line], [{ id:'p', name:'Panino', price:7.1, sold_out:true }])).toThrow());
 it('consente un colore libero valido ma non contenuti arbitrari', () => { expect(validCashColor('#112233')).toBe(true); expect(validCashColor('url(x)')).toBe(false); });
});
