import { describe, expect, it } from 'vitest';
import { cashGridSize } from './cash-grid';
import { pageProducts } from './cash-bank';

describe('griglia Cassa', () => {
  it('ignora le misure temporaneamente azzerate', () => {
    expect(cashGridSize(0, 500)).toBeNull();
    expect(cashGridSize(349, 0)).toBeNull();
    expect(cashGridSize(349, 100)).toBeNull();
  });
  it('mostra sei prodotti sul tablet anche con altezza ridotta', () => {
    expect(cashGridSize(349, 200)).toEqual({ columns: 2, capacity: 6 });
  });
  it('otto hamburger occupano due pagine e nessuno viene perso', () => {
    const grid = cashGridSize(349, 500);
    expect(grid).toEqual({ columns: 2, capacity: 6 });
    const products = Array.from({ length: 8 }, (_, i) => i);
    const pages = pageProducts(products, grid?.capacity ?? 1);
    expect(pages.map(page => page.length)).toEqual([6, 2]);
    expect(pages.flat()).toEqual(products);
  });
  it('adatta le colonne dopo la rotazione', () => {
    expect(cashGridSize(349, 500)).toEqual({ columns: 2, capacity: 6 });
    expect(cashGridSize(700, 450)).toEqual({ columns: 4, capacity: 12 });
  });
});