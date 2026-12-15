import { describe, expect, it } from 'vitest';
import { suggestionCount, suggestionLimit, suggestionsFit, suggestedBasePrice } from './suggestion-limit';
import { priceKioskOrder, type PricingProductRow } from './kiosk-pricing';
import { DEFAULT_LOYALTY } from './loyalty';
const product: PricingProductRow = { id: 'p', name: 'Dolce', price: 3, sold_out: false, extras: [], choice_groups: [], combo_items: [], combo_price: null, combo_name: '', combo_alts: [], combo_groups: [], combo_extras: [], suggest: { on: true, price: 1, min: 0 } };
const quote = (rawItems: unknown[], limit: number) => priceKioskOrder({ rawItems, suggestionLimit: limit, products: [product, { ...product, id: 'p2' }], categories: [], ingredients: [], loyalty: DEFAULT_LOYALTY, member: null });
const offer = (qty = 1, productId = 'p') => ({ id: productId, productId, qty, offer: true });
describe('Limite complessivo pezzi suggeriti', () => {
 it('mantiene senza limite le impostazioni precedenti', () => { expect(suggestionLimit({})).toBe(0); expect(suggestionsFit([{ offer: true, qty: 30 }], 0, 1)).toBe(true); });
 it('legge uno, due o un massimo scelto', () => { for (const n of [1, 2, 7]) expect(suggestionLimit({ suggestion_limit: n })).toBe(n); });
 it('conta i pezzi, non le righe, e ignora acquisti normali', () => { expect(suggestionCount([{ offer: true, qty: 2 }, { qty: 8 }])).toBe(2); });
 it('impedisce una seconda aggiunta quando il limite è uno', () => { expect(suggestionsFit([{ offer: true, qty: 1 }], 1, 1)).toBe(false); });
 it('permette il secondo pezzo ma non il terzo con limite due', () => { expect(suggestionsFit([{ offer: true, qty: 1 }], 2, 1)).toBe(true); expect(suggestionsFit([{ offer: true, qty: 2 }], 2, 1)).toBe(false); });
 it('libera spazio togliendo un pezzo', () => { expect(suggestionsFit([{ offer: true, qty: 1 }], 2, 1)).toBe(true); });
 it('accetta un suggerimento e conserva il prezzo offerta', () => { expect(quote([offer()], 1).total).toBe(1); });
 it('rifiuta più prodotti suggeriti oltre il massimo anche sul server', () => { expect(() => quote([offer(), offer(1, 'p2')], 1)).toThrow('numero massimo'); });
 it('rifiuta aumento quantità oltre limite anche sul server', () => { expect(() => quote([offer(3)], 2)).toThrow('numero massimo'); });
 it('accetta due pezzi con limite due', () => { expect(quote([offer(2)], 2).total).toBe(2); });
 it('non limita prodotti comprati normalmente', () => { expect(quote([{ ...offer(5), offer: false }], 1).total).toBe(15); });
 it('non aggira il limite separando lo stesso prodotto in due righe', () => { expect(() => quote([{ ...offer(), id: 'a' }, { ...offer(), id: 'b' }], 1)).toThrow('numero massimo'); });
});

describe("Prezzo suggerimento personalizzato", () => {
 it("non applica due volte lo sconto dopo le scelte", () => { expect(suggestedBasePrice(1, 3, 1)).toBe(3); });
 it("mantiene il supplemento e un omaggio non diventa negativo", () => { expect(suggestedBasePrice(0.5, 3, 0)).toBe(3.5); });
});
