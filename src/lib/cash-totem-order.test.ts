import { describe, expect, it } from 'vitest';
import { cashIsTotemTab, cashTotemTab, defaultCategoryColor, type TotemOrderRow } from './cash-bank';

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
  it('li mostra con il numero d’ordine a due cifre', () => {
    expect(cashTotemTab(order).label).toBe('Totem 29');
    expect(cashTotemTab({ ...order, order_number: 7 }).label).toBe('Totem 07');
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
});

describe('Colori delle categorie', () => {
  it('non usa mai l’arancione Just Eat sulle categorie del locale', () => {
    const cats = Array.from({ length: 14 }, (_, i) => ({ id: `c${i}` }));
    const colors = cats.map(c => defaultCategoryColor(c.id, cats));
    expect(colors).not.toContain('#ff8000');
    expect(new Set(colors).size).toBe(colors.length);
  });
});
