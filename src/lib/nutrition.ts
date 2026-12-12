import { z } from 'zod';

/** Valori per 100 g di ingrediente, in grammi. L'energia non si salva: si ricava sempre da questi. */
export const NUTRIENT_KEYS = ['fat', 'sat', 'carb', 'sugar', 'fiber', 'protein', 'salt'] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];
export type Nutrients = Record<NutrientKey, number>;
export type NutritionValues = Nutrients & { kj: number; kcal: number };

export const NUTRIENT_LABEL: Record<NutrientKey, string> = {
  fat: 'Grassi', sat: 'di cui acidi grassi saturi', carb: 'Carboidrati', sugar: 'di cui zuccheri', fiber: 'Fibre', protein: 'Proteine', salt: 'Sale',
};
export const NUTRIENT_SHORT: Record<NutrientKey, string> = {
  fat: 'Grassi', sat: 'di cui saturi', carb: 'Carboidrati', sugar: 'di cui zuccheri', fiber: 'Fibre', protein: 'Proteine', salt: 'Sale',
};

export interface NutritionIngredient { name: string; grams: number; allergen: boolean; per100: Nutrients }
export interface NutritionRecipe {
  id?: string;
  name: string;
  ingredients: NutritionIngredient[];
  /** Peso del prodotto finito dopo la cottura; 0 = uguale al peso a crudo. */
  cookedGrams: number;
  /** Peso di un pezzo o di una porzione; 0 = non indicato. */
  pieceGrams: number;
  /** Riga libera stampata in fondo all'etichetta (peso netto, lotto, scadenza…). */
  extra: string;
}

export const ZERO_NUTRIENTS: Nutrients = { fat: 0, sat: 0, carb: 0, sugar: 0, fiber: 0, protein: 0, salt: 0 };
export const blankRecipe = (): NutritionRecipe => ({ name: '', ingredients: [], cookedGrams: 0, pieceGrams: 0, extra: '' });

const per100 = z.number().min(0).max(100);
const nutrientsSchema = z.object({ fat: per100, sat: per100, carb: per100, sugar: per100, fiber: per100, protein: per100, salt: per100 })
  .refine(v => v.sat <= v.fat + 0.001, 'I grassi saturi non possono superare i grassi totali.')
  .refine(v => v.sugar <= v.carb + 0.001, 'Gli zuccheri non possono superare i carboidrati totali.')
  .refine(v => v.fat + v.carb + v.fiber + v.protein + v.salt <= 100.5, 'La somma dei valori supera 100 g: controlla i valori per 100 g.');

export const nutritionRecipeSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, 'Scrivi il nome del prodotto.').max(120),
  ingredients: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    grams: z.number().min(0).max(1_000_000),
    allergen: z.boolean(),
    per100: nutrientsSchema,
  })).min(1, 'Aggiungi almeno un ingrediente.').max(60),
  cookedGrams: z.number().min(0).max(10_000_000),
  pieceGrams: z.number().min(0).max(1_000_000),
  extra: z.string().trim().max(80),
});

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0);

/** Rilegge una ricetta salvata tollerando campi mancanti di versioni precedenti. */
export function cleanNutritionRecipe(id: string, name: string, payload: unknown): NutritionRecipe {
  const p = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const list = Array.isArray(p['ingredients']) ? p['ingredients'] : [];
  return {
    id, name,
    ingredients: list.flatMap(raw => {
      const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const itemName = typeof r['name'] === 'string' ? r['name'].trim() : '';
      if (!itemName) return [];
      const v = (r['per100'] && typeof r['per100'] === 'object' ? r['per100'] : {}) as Record<string, unknown>;
      const values = { ...ZERO_NUTRIENTS };
      for (const key of NUTRIENT_KEYS) values[key] = Math.min(100, num(v[key]));
      return [{ name: itemName, grams: num(r['grams']), allergen: r['allergen'] === true, per100: values }];
    }),
    cookedGrams: num(p['cookedGrams']),
    pieceGrams: num(p['pieceGrams']),
    extra: typeof p['extra'] === 'string' ? p['extra'].slice(0, 80) : '',
  };
}

/** Fattori di conversione del Reg. UE 1169/2011, allegato XIV. */
export function energyOf(v: Nutrients): { kj: number; kcal: number } {
  return { kj: 37 * v.fat + 17 * v.carb + 17 * v.protein + 8 * v.fiber, kcal: 9 * v.fat + 4 * v.carb + 4 * v.protein + 2 * v.fiber };
}

export const rawWeight = (recipe: NutritionRecipe) => recipe.ingredients.reduce((sum, item) => sum + item.grams, 0);
/** Peso su cui si calcolano i 100 g: quello dopo la cottura, se indicato. */
export const finalWeight = (recipe: NutritionRecipe) => (recipe.cookedGrams > 0 ? recipe.cookedGrams : rawWeight(recipe));
/** Calo di peso in cottura in percentuale (negativo se il prodotto assorbe acqua). */
export function cookingLoss(recipe: NutritionRecipe): number | null {
  const raw = rawWeight(recipe);
  return raw > 0 && recipe.cookedGrams > 0 ? (1 - recipe.cookedGrams / raw) * 100 : null;
}

/** Valori per `grams` di prodotto finito (100 g di default); null finché non c'è peso. */
export function nutritionPer(recipe: NutritionRecipe, grams = 100): NutritionValues | null {
  const weight = finalWeight(recipe);
  if (weight <= 0) return null;
  const out = { ...ZERO_NUTRIENTS };
  for (const item of recipe.ingredients) for (const key of NUTRIENT_KEYS) out[key] += (item.grams * item.per100[key]) / 100;
  for (const key of NUTRIENT_KEYS) out[key] = (out[key] / weight) * grams;
  return { ...out, ...energyOf(out) };
}

const it = (value: number, digits: number) => value.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Arrotondamenti delle linee guida UE sulle tolleranze per l'etichettatura nutrizionale. */
export function formatNutrient(key: NutrientKey, value: number): string {
  if (key === 'salt') return value <= 0.0125 ? '0' : value < 1 ? it(value, 2) : it(value, 1);
  if (key === 'sat') return value <= 0.1 ? '0' : value < 10 ? it(value, 1) : it(value, 0);
  return value <= 0.5 ? '0' : value < 10 ? it(value, 1) : it(value, 0);
}
export const formatEnergy = (v: { kj: number; kcal: number }) => `${Math.round(v.kj)} kJ / ${Math.round(v.kcal)} kcal`;

/** Ingredienti in ordine decrescente di peso, con gli allergeni in MAIUSCOLO. */
export function ingredientList(recipe: NutritionRecipe): string {
  const names = recipe.ingredients.filter(item => item.grams > 0).slice().sort((a, b) => b.grams - a.grams)
    .map(item => (item.allergen ? item.name.toLocaleUpperCase('it') : item.name.toLocaleLowerCase('it')));
  const first = names[0];
  if (first === undefined) return '';
  return [first.charAt(0).toLocaleUpperCase('it') + first.slice(1), ...names.slice(1)].join(', ') + '.';
}

/** Dichiarazione nutrizionale in forma lineare, ammessa quando lo spazio non basta per la tabella. */
export function linearNutrition(v: NutritionValues): string {
  const g = (key: NutrientKey) => `${formatNutrient(key, v[key])} g`;
  return `Valori medi per 100 g: Energia ${formatEnergy(v)}; Grassi ${g('fat')}, di cui saturi ${g('sat')}; Carboidrati ${g('carb')}, di cui zuccheri ${g('sugar')}; Fibre ${g('fiber')}; Proteine ${g('protein')}; Sale ${g('salt')}.`;
}
