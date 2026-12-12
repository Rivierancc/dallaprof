import { describe, expect, it } from 'vitest';
import { cleanNutritionRecipe, cookingLoss, energyOf, formatNutrient, ingredientList, linearNutrition, nutritionPer, nutritionRecipeSchema, ZERO_NUTRIENTS, type NutritionRecipe } from './nutrition';
import { jpegToLabelPdf, jpegToLabelPdfBytes, labelBlocks, labelFilename, tableRows } from './nutrition-label';
import { findFood, mergeFoods, REFERENCE_FOODS, searchFoods } from './nutrition-foods';

const food = (name: string) => {
  const found = findFood(name, REFERENCE_FOODS);
  if (!found) throw new Error(`Manca ${name}`);
  return found;
};
const item = (name: string, grams: number) => ({ name, grams, allergen: food(name).allergen, per100: food(name).per100 });
const biscotti: NutritionRecipe = {
  name: 'Biscotti da tè',
  ingredients: [item('Zucchero', 200), item('Farina di frumento 00', 500), item('Uova', 100), item('Burro', 250), item('Lievito per dolci', 5)],
  cookedGrams: 0, pieceGrams: 0, extra: '',
};

describe('valori nutrizionali', () => {
  it('ricava l’energia dai fattori di legge: 37/17/17/8 kJ e 9/4/4/2 kcal', () => {
    expect(energyOf({ ...ZERO_NUTRIENTS, fat: 10, carb: 20, protein: 5, fiber: 3 })).toEqual({ kj: 37 * 10 + 17 * 20 + 17 * 5 + 8 * 3, kcal: 9 * 10 + 4 * 20 + 4 * 5 + 2 * 3 });
  });
  it('calcola i 100 g sul peso a crudo quando non c’è il peso cotto', () => {
    const v = nutritionPer({ name: 'x', ingredients: [{ name: 'a', grams: 300, allergen: false, per100: { ...ZERO_NUTRIENTS, fat: 10 } }, { name: 'b', grams: 100, allergen: false, per100: { ...ZERO_NUTRIENTS, carb: 80, sugar: 40 } }], cookedGrams: 0, pieceGrams: 0, extra: '' });
    expect(v?.fat).toBeCloseTo(7.5);
    expect(v?.carb).toBeCloseTo(20);
    expect(v?.sugar).toBeCloseTo(10);
  });
  it('concentra i valori quando in cottura il peso cala', () => {
    const raw = nutritionPer(biscotti);
    const cooked = nutritionPer({ ...biscotti, cookedGrams: 1055 * 0.8 });
    expect(cookingLoss({ ...biscotti, cookedGrams: 1055 * 0.8 })).toBeCloseTo(20);
    expect(cooked?.kcal).toBeCloseTo((raw?.kcal ?? 0) / 0.8);
    expect(cooked?.salt).toBeCloseTo((raw?.salt ?? 0) / 0.8);
  });
  it('calcola i valori del singolo pezzo dal suo peso', () => {
    const per100 = nutritionPer(biscotti);
    expect(nutritionPer({ ...biscotti, pieceGrams: 12 }, 12)?.kcal).toBeCloseTo((per100?.kcal ?? 0) * 0.12);
  });
  it('non dà valori senza ingredienti pesati', () => {
    expect(nutritionPer({ ...biscotti, ingredients: [] })).toBeNull();
  });
  it('arrotonda come le linee guida UE', () => {
    expect(formatNutrient('fat', 12.4)).toBe('12');
    expect(formatNutrient('fat', 9.44)).toBe('9,4');
    expect(formatNutrient('carb', 0.4)).toBe('0');
    expect(formatNutrient('sat', 0.1)).toBe('0');
    expect(formatNutrient('sat', 0.24)).toBe('0,2');
    expect(formatNutrient('salt', 0.456)).toBe('0,46');
    expect(formatNutrient('salt', 1.26)).toBe('1,3');
    expect(formatNutrient('salt', 0.01)).toBe('0');
  });
  it('elenca gli ingredienti dal più pesante con gli allergeni in maiuscolo', () => {
    expect(ingredientList(biscotti)).toBe('FARINA DI FRUMENTO 00, BURRO, zucchero, UOVA, lievito per dolci.');
    expect(ingredientList({ ...biscotti, ingredients: [item('Zucchero', 200), item('Burro', 0)] })).toBe('Zucchero.');
  });
  it('rifiuta saturi oltre i grassi, zuccheri oltre i carboidrati e ricette senza nome', () => {
    const bad = (per100: Partial<typeof ZERO_NUTRIENTS>) => nutritionRecipeSchema.safeParse({ ...biscotti, ingredients: [{ name: 'a', grams: 10, allergen: false, per100: { ...ZERO_NUTRIENTS, ...per100 } }] }).success;
    expect(bad({ fat: 5, sat: 6 })).toBe(false);
    expect(bad({ carb: 5, sugar: 6 })).toBe(false);
    expect(bad({ fat: 60, carb: 60 })).toBe(false);
    expect(bad({ fat: 5, sat: 2 })).toBe(true);
    expect(nutritionRecipeSchema.safeParse({ ...biscotti, name: ' ' }).success).toBe(false);
  });
  it('rilegge una ricetta salvata anche se mancano dei campi', () => {
    const r = cleanNutritionRecipe('id', 'Torta', { ingredients: [{ name: 'Burro', grams: 50, per100: { fat: 83 } }, { grams: 3 }], pieceGrams: 'x' });
    expect(r.ingredients).toEqual([{ name: 'Burro', grams: 50, allergen: false, per100: { ...ZERO_NUTRIENTS, fat: 83 } }]);
    expect(r.pieceGrams).toBe(0);
  });
});

describe('testi dell’etichetta', () => {
  it('l’etichetta unica porta nome, ingredienti, valori in riga e riga libera', () => {
    const blocks = labelBlocks('compatta', { ...biscotti, extra: 'Peso netto 200 g' }).map(b => b.text);
    const values = nutritionPer(biscotti);
    expect(blocks).toEqual(['Biscotti da tè', `Ingredienti: ${ingredientList(biscotti)}`, values ? linearNutrition(values) : '', 'Peso netto 200 g']);
    expect(blocks[2]).toMatch(/^Valori medi per 100 g: Energia \d+ kJ \/ \d+ kcal; Grassi .* g, di cui saturi .* g; Carboidrati .* g, di cui zuccheri .* g; Fibre .* g; Proteine .* g; Sale .* g\.$/);
  });
  it('l’etichetta ingredienti non ripete i valori', () => {
    expect(labelBlocks('ingredienti', biscotti).map(b => b.text)).toEqual(['Biscotti da tè', `Ingredienti: ${ingredientList(biscotti)}`]);
  });
  it('la tabella aggiunge la colonna del pezzo solo se indicato', () => {
    const per100 = nutritionPer(biscotti);
    if (!per100) throw new Error('valori mancanti');
    expect(tableRows(per100, null).map(r => r[0])).toEqual(['Energia', '', 'Grassi', 'di cui saturi', 'Carboidrati', 'di cui zuccheri', 'Fibre', 'Proteine', 'Sale']);
    expect(tableRows(per100, null).every(r => r.length === 2)).toBe(true);
    expect(tableRows(per100, nutritionPer(biscotti, 12)).every(r => r.length === 3)).toBe(true);
  });
  it('crea un PDF 40 × 30 mm valido con il nome file corretto', () => {
    const bytes = jpegToLabelPdfBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 960, 720);
    expect(jpegToLabelPdf(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 960, 720).type).toBe('application/pdf');
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 113.39 85.04]');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(labelFilename('Biscotti da tè', 'compatta', 'pdf')).toBe('biscotti-da-te-compatta-40x30.pdf');
  });
});

describe('archivio ingredienti', () => {
  it('trova senza badare ad accenti e maiuscole e mette prima chi inizia col testo', () => {
    expect(searchFoods('PANCARRE', REFERENCE_FOODS)[0]?.name).toBe('Pancarrè');
    expect(searchFoods('farina', REFERENCE_FOODS)[0]?.name.startsWith('Farina')).toBe(true);
    expect(searchFoods('  ', REFERENCE_FOODS)).toEqual([]);
  });
  it('i valori corretti dal locale sostituiscono quelli di partenza', () => {
    const mine = { name: 'burro', allergen: true, per100: { ...ZERO_NUTRIENTS, fat: 82 } };
    expect(findFood('Burro', mergeFoods([mine]))?.per100.fat).toBe(82);
  });
  it('ogni voce di partenza rispetta i controlli della ricetta', () => {
    for (const f of REFERENCE_FOODS) expect(nutritionRecipeSchema.safeParse({ name: 'x', ingredients: [{ name: f.name, grams: 1, allergen: f.allergen, per100: f.per100 }], cookedGrams: 0, pieceGrams: 0, extra: '' }).success, f.name).toBe(true);
  });
});
