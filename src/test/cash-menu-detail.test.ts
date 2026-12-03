import { describe, expect, it } from 'vitest';
import { isCashMenu } from '@/lib/cash-menu-detail';
import type { Product } from '@/lib/menu';
import type { CashLine } from '@/lib/cash-bank';

const line: CashLine = { id: 'l', productId: 'p', name: 'Panino', price: 6, qty: 1, note: '' };
const product = { name: 'Panino', combo_price: 10, combo_offer: true, combo_items: ['side'], combo_groups: [] } as unknown as Product;

describe('Distinzione tra piatto e menù nel conto', () => {
  it('non presenta un piatto singolo come menù soltanto perché ha una formula in offerta', () => {
    expect(isCashMenu(line, product)).toBe(false);
  });
  it('riconosce la versione menù salvata col proprio nome', () => {
    expect(isCashMenu({ ...line, name: 'Scientifico' }, product)).toBe(true);
  });
  it('riconosce un prodotto venduto esclusivamente come menù', () => {
    expect(isCashMenu(line, { ...product, combo_price: null })).toBe(true);
  });
});