import { describe, expect, it } from 'vitest';
import { canAddProductToChannel, canAddProductToTab, computeCashTotals, deliveryCatalog, deliveryDineOption, deliveryPaymentAllowed, isDeliverooTab, JUSTEAT_DEFAULT_FEE, tabChannel, type DeliveryProduct } from './deliveroo';
import { cashMethodLabel, priceCashLines } from './cash-bank';

const row = (name: string, price: number | null, category = 'Piadine'): DeliveryProduct => ({ id: name, name, category, price, description: 'stracchino, prosciutto cotto', position: 0, active: true, choice_groups: [] });
describe('Listino Deliveroo separato', () => {
  it('mantiene piadine e hamburger in sottocategorie distinte', () => {
    const menu = deliveryCatalog([row('Piadina AC/DC', 13), row('Hamburger Picasso', 9.3, 'Hamburger')]);
    expect(menu.categories.map(c => c.name)).toEqual(['Piadine', 'Hamburger']);
    expect(menu.products[0]?.category_id).not.toBe(menu.products[1]?.category_id);
  });
  it.each([['Piadina AC/DC',13],['Panino VANONI',15.8],['Hamburger Picasso',9.3],['Toast Matematica',11.5],['Ichnusa 33cl',4.5]])('calcola %s dal prezzo Deliveroo di %s euro, non dal prezzo inviato', (name, price) => {
    const products = deliveryCatalog([row(name,price)]).products;
    const lines = priceCashLines([{ id: 'r', productId: name, name, price: 0.01, qty: 2, note: '' }], products);
    expect(lines[0]?.price).toBe(price);
    expect(lines[0]?.qty).toBe(2);
  });
  it('non vende un prodotto Deliveroo mentre manca il prezzo', () => {
    const products = deliveryCatalog([row('Bubble tea Pesca',null)]).products;
    expect(() => priceCashLines([{id:'r',productId:'Bubble tea Pesca',name:'Pesca',price:6,qty:1,note:''}],products)).toThrow('disponibile');
  });
  it('vende i Bubble tea confermati a 6 euro', () => {
    const products = deliveryCatalog([row('Bubble tea 450 ml Pesca',6,'Bubble tea'),row('Bubble tea 450 ml Tropical blue',6,'Bubble tea')]).products;
    expect(products.map(p => p.sold_out)).toEqual([false,false]);
    const lines = priceCashLines([{id:'r',productId:'Bubble tea 450 ml Pesca',name:'Pesca',price:0.01,qty:2,note:''}],products);
    expect(lines[0]?.price).toBe(6);
    expect(lines[0]?.qty).toBe(2);
  });
  it('vende i menù hamburger ai prezzi scontati senza chiedere alcuna composizione', () => {
    const products = deliveryCatalog([
      { ...row('Menu hamburger 1 persona', 18.36, 'Menù'), description: 'Composizione scelta su Deliveroo', active: true },
      { ...row('Menu hamburger per 2 persone', 36.72, 'Menù'), description: 'Composizione scelta su Deliveroo', active: true },
    ]).products;
    expect(products.map(p => ({ price: p.price, soldOut: p.sold_out }))).toEqual([
      { price: 18.36, soldOut: false },
      { price: 36.72, soldOut: false },
    ]);
    expect(products.map(p => p.combo_items.length + p.choice_groups.length)).toEqual([0, 0]);
    const lines = priceCashLines([{ id: 'r', productId: 'Menu hamburger 1 persona', name: 'Menu hamburger 1 persona', price: 0.01, qty: 2, note: '' }], products);
    expect(lines[0]?.price).toBe(18.36);
    expect(lines[0]?.qty).toBe(2);
  });
  it('non tratta Pagamento Deliveroo come contanti o carta', () => {
    expect(cashMethodLabel('deliveroo')).toBe('Deliveroo');
    expect(deliveryPaymentAllowed(['d1','d2'], ['d1','d2'])).toBe(true);
    expect(deliveryPaymentAllowed(['d1','banco'], ['d1','d2'])).toBe(false);
    expect(deliveryPaymentAllowed([], ['d1'])).toBe(false);
  });
  it('impedisce di mischiare prodotti Deliveroo con prodotti del locale nello stesso conto', () => {
    expect(canAddProductToTab('d1', [], ['d1', 'd2']).ok).toBe(true);
    expect(canAddProductToTab('d2', ['d1'], ['d1', 'd2']).ok).toBe(true);
    expect(canAddProductToTab('d1', ['banco1'], ['d1', 'd2']).ok).toBe(false);
    expect(canAddProductToTab('banco1', ['d1'], ['d1', 'd2']).ok).toBe(false);
    expect(isDeliverooTab([{ productId: 'd1' }], ['d1', 'd2'])).toBe(true);
    expect(isDeliverooTab([{ productId: 'banco1' }], ['d1', 'd2'])).toBe(false);
  });
  it('forza sempre asporto per gli ordini Deliveroo', () => {
    expect(deliveryDineOption(true, 'qui')).toBe('asporto');
    expect(deliveryDineOption(true, 'asporto')).toBe('asporto');
    expect(deliveryDineOption(false, 'qui')).toBe('qui');
    expect(deliveryDineOption(false, 'asporto')).toBe('asporto');
  });
});

describe('Listino e regole Just Eat', () => {
  it('separa il catalogo Just Eat da Deliveroo', () => {
    const rows: DeliveryProduct[] = [
      { ...row('Piadina AC/DC', 13, 'Piadine'), platform: 'deliveroo' },
      { ...row('Piadina Beatles', 11.5, 'Piadine'), id: 'je-1', platform: 'justeat' },
      { ...row('Hamburger Picasso', 9.3, 'Hamburger'), id: 'je-2', platform: 'justeat' },
    ];
    const del = deliveryCatalog(rows, [], 'deliveroo');
    const je = deliveryCatalog(rows, [], 'justeat');
    expect(del.products.map(p => p.name)).toEqual(['Piadina AC/DC']);
    expect(je.products.map(p => p.name)).toEqual(['Piadina Beatles', 'Hamburger Picasso']);
    expect(je.products[0]?.category_id).toBe('justeat:Piadine');
  });
  it('impedisce di mischiare prodotti Just Eat con Deliveroo o con il locale', () => {
    expect(canAddProductToChannel('je1', [], ['d1'], ['je1', 'je2']).ok).toBe(true);
    expect(canAddProductToChannel('je2', ['je1'], ['d1'], ['je1', 'je2']).ok).toBe(true);
    expect(canAddProductToChannel('je1', ['banco1'], ['d1'], ['je1']).ok).toBe(false);
    expect(canAddProductToChannel('je1', ['d1'], ['d1'], ['je1']).ok).toBe(false);
    expect(canAddProductToChannel('d1', ['je1'], ['d1'], ['je1']).ok).toBe(false);
    expect(canAddProductToChannel('banco1', ['je1'], ['d1'], ['je1']).ok).toBe(false);
    expect(tabChannel([{ productId: 'je1' }], ['d1'], ['je1'])).toBe('justeat');
    expect(tabChannel([{ productId: 'd1' }], ['d1'], ['je1'])).toBe('deliveroo');
    expect(tabChannel([{ productId: 'banco1' }], ['d1'], ['je1'])).toBe('shop');
  });
  it('calcola sconti e commissione Just Eat (0,30 € di base) sempre al netto dello sconto', () => {
    expect(JUSTEAT_DEFAULT_FEE).toBe(0.30);
    expect(cashMethodLabel('justeat')).toBe('Just Eat');
    // 20,00 € - 10% (2,00 €) = 18,00 € + 0,30 € commissione netta = 18,30 €
    expect(computeCashTotals(20, 'percent', 10, 0.30)).toEqual({ subtotal: 20, discount: 2, fee: 0.3, total: 18.3 });
    // 15,00 € - 3,00 € sconto fisso = 12,00 € + 0,50 € commissione modificata = 12,50 €
    expect(computeCashTotals(15, 'amount', 3, 0.50)).toEqual({ subtotal: 15, discount: 3, fee: 0.5, total: 12.5 });
    // Sconto 100% azzera i prodotti ma mantiene la commissione al netto dello sconto
    expect(computeCashTotals(10, 'percent', 100, 0.30)).toEqual({ subtotal: 10, discount: 10, fee: 0.3, total: 0.3 });
  });
});