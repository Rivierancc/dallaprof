import { describe, expect, it } from 'vitest';
import { cashIsInKitchen, cashIsTotemTab, cashKitchenButtonLabel, cashLinesToOrderItems, cashTotemTab, defaultCategoryColor, inferTotemDiscount, priceCashLines, splitCashLine, type TotemOrderRow } from './cash-bank';
import { computeCashTotals } from './deliveroo';

const order: TotemOrderRow = {
  id: '7c1f2a34-0000-4000-8000-000000000001',
  order_number: 29,
  dine_option: 'qui',
  total: '13.50',
  created_at: '2026-12-03T13:05:00.000Z',
  items: [
    { id: 'a', productId: 'p1', name: 'Manzoni', price: 8, qty: 1, removed: [], extras: [] },
    { id: 'b', productId: 'p2', name: 'Dante', price: 5.5, qty: 2, removed: ['Cipolla'], extras: ['Formaggio'], picks: { Contorno: ['Patate'] } },
  ],
};

describe('Ordini del Totem in Cassa Banco', () => {
  it('li riconosce come provenienti dal Totem', () => {
    const tab = cashTotemTab(order);
    expect(cashIsTotemTab(tab)).toBe(true);
    expect(cashIsTotemTab({})).toBe(false);
  });
  it('li mostra con il numero d’ordine a tre cifre', () => {
    expect(cashTotemTab(order).label).toBe('Totem 029');
    expect(cashTotemTab({ ...order, order_number: 7 }).label).toBe('Totem 007');
    expect(cashTotemTab({ ...order, order_number: 128 }).label).toBe('Totem 128');
  });
  it('mantiene prodotti, quantità, extra, sottrazioni e scelte', () => {
    const tab = cashTotemTab(order);
    expect(tab.items.map(l => [l.name, l.qty])).toEqual([['Manzoni', 1], ['Dante', 2]]);
    expect(tab.items[1]?.extras).toEqual(['Formaggio']);
    expect(tab.items[1]?.removed).toEqual(['Cipolla']);
    expect(tab.items[1]?.picks).toEqual({ Contorno: ['Patate'] });
    expect(tab.total).toBe(13.5);
    expect(tab.dine_option).toBe('qui');
  });
  it('non assegna quantità zero o mancante', () => {
    const tab = cashTotemTab({ ...order, items: [{ id: 'z', productId: 'p', name: 'Caffè', price: 1.5 }] });
    expect(tab.items[0]?.qty).toBe(1);
  });
  it('mappa i piatti personalizzati del Totem (es. Crea la tua piadina) e li preserva nel ricalcolo', () => {
    const customOrder: TotemOrderRow = {
      id: 'f4148633-8539-4163-bad1-28b9af80d4c1',
      order_number: 41,
      dine_option: 'qui',
      total: '28.50',
      created_at: '2026-12-03T15:00:00.000Z',
      items: [
        { id: 'c1', name: 'Crea la tua piadina', price: 13.5, qty: 2, extras: ['Grana padano', 'Salsa barbecue'] },
      ],
    };
    const tab = cashTotemTab(customOrder);
    expect(tab.order_id).toBe(customOrder.id);
    expect(tab.items[0]?.totemFixed).toBe(true);
    const split = splitCashLine(tab.items, 'c1', () => crypto.randomUUID());
    expect(split).toHaveLength(2);
    const priced = priceCashLines(split, [], [], [], [], tab.items);
    expect(priced.map(l => l.price)).toEqual([13.5, 13.5]);
  });
  it('riconosce un conto di banco collegato tramite order_id e converte le righe per la Cucina', () => {
    expect(cashIsTotemTab({ source: 'totem', order_id: order.id })).toBe(true);
    expect(cashIsTotemTab({ source: 'banco', order_id: order.id })).toBe(false);
    const tab = cashTotemTab(order);
    const kitchenItems = cashLinesToOrderItems(tab.items);
    expect(kitchenItems[1]?.extras).toContain('Formaggio');
    expect(kitchenItems[1]?.extras).toContain('Patate');
    expect(kitchenItems[1]?.removed).toEqual(['Cipolla']);
  });
  it('gestisce lo stato Paga dopo (Invia in cucina / Aggiorna comanda / Già in cucina)', () => {
    expect(cashIsInKitchen({ kitchen_sent_at: null })).toBe(false);
    expect(cashIsInKitchen({ kitchen_sent_at: '2026-12-03T16:10:00.000Z' })).toBe(true);
    expect(cashKitchenButtonLabel({ kitchenSentAt: null, dirty: false })).toBe('Invia in cucina (Paga dopo)');
    expect(cashKitchenButtonLabel({ kitchenSentAt: null, dirty: true })).toBe('Invia in cucina (Paga dopo)');
    expect(cashKitchenButtonLabel({ kitchenSentAt: '2026-12-03T16:10:00.000Z', dirty: false })).toBe('Già in cucina · Da saldare');
    expect(cashKitchenButtonLabel({ kitchenSentAt: '2026-12-03T16:10:00.000Z', dirty: true })).toBe('Aggiorna comanda cucina');
  });
  it('eredita lo sconto 1 € ogni 10 € dal Totem (es. ordine 48: 26 € -> −2 € = 24 €)', () => {
    const discountedOrder: TotemOrderRow = {
      id: '42173799-1efd-460c-bece-bfa0584ad4ea',
      order_number: 48,
      dine_option: 'qui',
      total: '24.00',
      discount: '2.00',
      created_at: '2026-12-04T18:19:00.000Z',
      items: [
        { id: 'l1', productId: 'p1', name: 'Piadina Leed Zeppelin', price: 10, qty: 2 },
        { id: 'l2', productId: 'p2', name: 'Chinotto', price: 3, qty: 1 },
        { id: 'l3', productId: 'p3', name: 'Sprite', price: 3, qty: 1 },
      ],
    };
    const tab = cashTotemTab(discountedOrder);
    expect(tab.discount_type).toBe('ten_for_one');
    expect(tab.discount_value).toBe(0);
    expect(tab.total).toBe(24);
    expect(computeCashTotals(26, tab.discount_type, tab.discount_value, 0)).toEqual({
      subtotal: 26,
      discount: 2,
      fee: 0,
      total: 24,
    });
  });
  it('eredita uno sconto fisso/percentuale del Totem diverso da 1 € ogni 10 €', () => {
    expect(inferTotemDiscount(26, 2.6)).toEqual({ discount_type: 'amount', discount_value: 2.6 });
    expect(inferTotemDiscount(26, 0)).toEqual({ discount_type: 'none', discount_value: 0 });
  });
});

describe('Colori delle categorie', () => {
  it('non usa mai l’arancione Just Eat sulle categorie del locale', () => {
    const cats = Array.from({ length: 14 }, (_, i) => ({ id: `c${i}` }));
    const colors = cats.map(c => defaultCategoryColor(c.id, cats));
    expect(colors).not.toContain('#ff8000');
    expect(new Set(colors).size).toBe(colors.length);
  });
});
