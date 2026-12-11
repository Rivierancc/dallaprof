import { describe, expect, it } from 'vitest';
import { canDeleteCashTab, cashDirectDeliveryPayload, cashLeaveAction, cashMethodLabel, cashPaidTotal, cashPayButtonLabel, cashReference, cashTotal, cashUnpaidTotal, cleanCashMode, defaultCategoryColor, OFFERS_CATEGORY, pageProducts, priceCashLines, splitCashLine, unpaidLineIds, validCashColor, type CashLine } from './cash-bank';
import { cashAwaitingCount, cashAwaitsDecision } from './cash-bank';
const line: CashLine = { id: 'one', productId: 'p', name: 'Panino', price: 7.1, qty: 3, note: '' };
describe('Cassa', () => {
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
 it('separa l’incassato dal residuo senza perdere righe', () => { const rows = [{ ...line, paid: true }, { ...line, id: 'two', price: 2, qty: 1 }, { ...line, id: 'three', price: 1.5, qty: 2 }]; expect(cashPaidTotal(rows)).toBe(21.3); expect(cashUnpaidTotal(rows)).toBe(5); expect(unpaidLineIds(rows)).toEqual(['two', 'three']); });
 it('considera non pagate le righe senza indicazione', () => expect(cashUnpaidTotal([line])).toBe(21.3));
 it('chiama il pagamento col nome giusto', () => expect([cashMethodLabel('carta'), cashMethodLabel('contanti')]).toEqual(['Carta', 'Contanti']));
 it('mantiene il segno di pagamento quando il conto viene salvato di nuovo', () => { const rows = priceCashLines([{ ...line, paid: true }], [{ id: 'p', name: 'Panino', price: 7.1, sold_out: false }]); expect(rows[0]?.paid).toBe(true); });
 it('calcola prezzo e nome di un menu in offerta con scelte e piatto alternativo', () => {
  const alt = { id: 'p2', name: 'Diavola', price: 8, sold_out: false };
  const combo = { id: 'p1', name: 'Classico', price: 7, sold_out: false, combo_name: 'Menu Scientifico', combo_price: 11.5, combo_alts: ['p2'], combo_groups: [{ name: 'Bibita', min: 1, max: 1, options: [{ name: 'Cola', price: 0.5 }] }] };
  const rows = priceCashLines([{ ...line, productId: 'p1', qty: 1, asMenu: true, dishId: 'p2', picks: { Bibita: ['Cola'] } }], [combo, alt]);
  expect(rows[0]?.name).toBe('Menu Scientifico');
  expect(rows[0]?.price).toBe(12);
  expect(rows[0]?.asMenu).toBe(true);
  expect(rows[0]?.dishId).toBe('p2');
 });
 it('consente di aggiungere ingredienti disponibili dall’archivio del locale con il loro prezzo', () => {
  const rows = priceCashLines([{ ...line, qty: 1, extras: ['Bacon'] }], [{ id: 'p', name: 'Panino', price: 7.1, sold_out: false }], [], [{ id: 'i1', name: 'Bacon', price: 1.5, available: true, kind: 'salato' }]);
  expect(rows[0]?.price).toBe(8.6);
  expect(rows[0]?.extras).toEqual(['Bacon']);
 });
 it('calcola un piatto composto personalizzato dalla categoria abilitata', () => {
  const rows = priceCashLines([{ id: 'c1', productId: '', customCategoryId: 'cat1', name: 'x', price: 0, qty: 2, note: '', extras: ['Prosciutto', 'Brie'] }], [], [], [{ id: 'i1', name: 'Prosciutto', price: 2, available: true, kind: 'salato' }, { id: 'i2', name: 'Brie', price: 1.5, available: true, kind: 'salato' }], [{ id: 'cat1', name: 'Schiacciate', custom_kind: 'salato', custom_price: 4, custom_title: 'Crea la tua schiacciata', custom_excluded: [] }]);
  expect(rows[0]?.name).toBe('Crea la tua schiacciata');
  expect(rows[0]?.price).toBe(7.5);
  expect(cashTotal(rows)).toBe(15);
 });
 it('assegna colori di default distinti per categoria e per i menu in offerta', () => {
  const cats = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const colors = [defaultCategoryColor('a', cats), defaultCategoryColor('b', cats), defaultCategoryColor('c', cats), defaultCategoryColor(OFFERS_CATEGORY, cats)];
  expect(new Set(colors).size).toBe(4);
  expect(colors.every(validCashColor)).toBe(true);
 });
 it('usa il colore personalizzato della categoria quando impostato e torna al predefinito se vuoto', () => {
  const cats = [{ id: 'a', cash_color: '#3063c9' }, { id: 'b', cash_color: '' }, { id: 'c', cash_color: 'non-valido' }];
  expect(defaultCategoryColor('a', cats)).toBe('#3063c9');
  expect(defaultCategoryColor('b', cats)).not.toBe('');
  expect(validCashColor(defaultCategoryColor('b', cats))).toBe(true);
  expect(validCashColor(defaultCategoryColor('c', cats))).toBe(true);
 });
 it('salva automaticamente un ordine avviato o modificato quando si esce o si cambia conto', () => {
  expect(cashLeaveAction({ dirty: true, revision: 0, linesCount: 1 })).toBe('save');
  expect(cashLeaveAction({ dirty: true, revision: 2, linesCount: 3 })).toBe('save');
  expect(cashLeaveAction({ dirty: false, revision: 1, linesCount: 2 })).toBe('skip');
  expect(cashLeaveAction({ dirty: true, revision: 0, linesCount: 0 })).toBe('skip');
  expect(cashLeaveAction({ dirty: true, revision: 1, linesCount: 0 })).toBe('block_empty');
 });
 it('usa il pulsante diretto di emissione scontrino per Deliveroo e Just Eat senza scelte superflue', () => {
  expect(cashPayButtonLabel('deliveroo')).toBe('Emetti scontrino Deliveroo');
  expect(cashPayButtonLabel('justeat')).toBe('Emetti scontrino Just Eat');
  expect(cashPayButtonLabel('shop')).toBe('Paga conto');
  const unpaidLine: CashLine = { id: 'a', productId: 'p1', name: 'Manzoni', price: 10.5, qty: 2, note: '' };
  const paidLine: CashLine = { id: 'b', productId: 'p2', name: 'Acqua', price: 2, qty: 1, note: '', paid: true };
  expect(cashDirectDeliveryPayload('deliveroo', { discountType: 'percent', discountValue: 10, fee: 0.3 }, [unpaidLine, paidLine])).toEqual({
    method: 'deliveroo',
    splitMode: 'full',
    selections: [{ id: 'a', qty: 2, free: false }],
    romanaPeople: 1,
    romanaShares: 1,
    discountType: 'none',
    discountValue: 0,
    fee: 0,
    note: '',
  });
  expect(cashDirectDeliveryPayload('justeat', { discountType: 'amount', discountValue: 2, fee: 0.3 }, [unpaidLine, paidLine])).toEqual({
    method: 'justeat',
    splitMode: 'full',
    selections: [{ id: 'a', qty: 2, free: false }],
    romanaPeople: 1,
    romanaShares: 1,
    discountType: 'amount',
    discountValue: 2,
    fee: 0.3,
    note: '',
  });
 });

 it('allows permanent deletion only when nothing has been paid on the tab', () => {
  expect(canDeleteCashTab(0)).toBe(true);
  expect(canDeleteCashTab(0.5)).toBe(false);
  expect(canDeleteCashTab(12)).toBe(false);
 });
});

describe('orders waiting for a decision at the till', () => {
  it('counts orders not yet sent to the kitchen, except the one open on the till', () => {
    const tabs = [{ id: 'a', kitchen_sent_at: null }, { id: 'b', kitchen_sent_at: '2026-12-11T10:00:00Z' }, { id: 'c' }];
    expect(cashAwaitsDecision({ kitchen_sent_at: null })).toBe(true);
    expect(cashAwaitsDecision({ kitchen_sent_at: '2026-12-11T10:00:00Z' })).toBe(false);
    expect(cashAwaitingCount(tabs)).toBe(2);
    expect(cashAwaitingCount(tabs, 'a')).toBe(1);
    expect(cashAwaitingCount([{ id: 'b', kitchen_sent_at: '2026-12-11T10:00:00Z' }])).toBe(0);
  });
});
