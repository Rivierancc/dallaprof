import { describe, expect, it } from 'vitest';
import { cleanRecipes, convertQty, formatQty, parseQty, recipeTotals, scaleFactorForIngredient } from './recipes';

describe('cleanRecipes', () => {
  it('scarta dati non validi e corregge quantità e unità', () => {
    expect(cleanRecipes('no')).toEqual([]);
    const recipes = cleanRecipes([
      { id: 'a', name: 'Torta', notes: 'Forno', ingredients: [
        { id: 'i1', name: 'Farina', qty: 500, unit: 'g' },
        { name: 'Strano', qty: -3, unit: 'cucchiai' },
      ] },
      'scartata',
    ]);
    expect(recipes).toHaveLength(1);
    expect(recipes[0]?.ingredients[0]).toEqual({ id: 'i1', name: 'Farina', qty: 500, unit: 'g' });
    expect(recipes[0]?.ingredients[1]?.qty).toBe(0);
    expect(recipes[0]?.ingredients[1]?.unit).toBe('g');
    expect(recipes[0]?.ingredients[1]?.id).toBeTruthy();
  });
});

describe('proporzioni e conversioni', () => {
  const torta = { id: 'a', name: 'Torta', notes: '', ingredients: [
    { id: '1', name: 'Farina', qty: 500, unit: 'g' as const },
    { id: '2', name: 'Zucchero', qty: 200, unit: 'g' as const },
    { id: '3', name: 'Latte', qty: 250, unit: 'ml' as const },
    { id: '4', name: 'Uova', qty: 3, unit: 'pz' as const },
  ] };
  it('raddoppiando la farina raddoppiano tutte le dosi', () => {
    const factor = scaleFactorForIngredient(torta.ingredients[0]!, 1000);
    expect(factor).toBe(2);
    expect(torta.ingredients.map((i) => i.qty * (factor ?? 1))).toEqual([1000, 400, 500, 6]);
  });
  it('non scala da una dose campione zero', () => {
    expect(scaleFactorForIngredient({ id: 'x', name: 'Sale', qty: 0, unit: 'g' }, 10)).toBeNull();
  });
  it('totali separati per peso, volume e pezzi', () => {
    expect(recipeTotals(torta, 2)).toEqual({ weightG: 1400, volumeMl: 500, pieces: 6 });
  });
  it('converte g/kg e ml/l, non i pezzi', () => {
    expect(convertQty(500, 'g', 'kg')).toBe(0.5);
    expect(convertQty(1.5, 'l', 'ml')).toBe(1500);
    expect(convertQty(3, 'pz', 'g')).toBeNull();
  });
  it('numeri italiani con virgola', () => {
    expect(parseQty('1,5')).toBe(1.5);
    expect(parseQty('abc')).toBeNull();
    expect(formatQty(0.5, 'kg')).toBe('0,5');
    expect(formatQty(400, 'g')).toBe('400');
  });
});
