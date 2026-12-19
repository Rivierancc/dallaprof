export const RECIPES_SETTINGS_KEY = 'recipes';

export type RecipeUnit = 'g' | 'kg' | 'ml' | 'l' | 'pz';

export type RecipeIngredient = {
  id: string;
  name: string;
  qty: number;
  unit: RecipeUnit;
};

export type Recipe = {
  id: string;
  name: string;
  notes: string;
  ingredients: RecipeIngredient[];
};

export const RECIPE_UNITS: RecipeUnit[] = ['g', 'kg', 'ml', 'l', 'pz'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function cleanId(value: unknown, fallback: string): string {
  const id = cleanText(value, 80).trim();
  return id || fallback;
}

function cleanQty(value: unknown): number {
  const qty = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(qty) || qty < 0) return 0;
  return Math.min(qty, 1000000);
}

function cleanUnit(value: unknown): RecipeUnit {
  return RECIPE_UNITS.includes(value as RecipeUnit) ? (value as RecipeUnit) : 'g';
}

/** Valida le ricette salvate nelle impostazioni del locale, scartando dati non validi. */
export function cleanRecipes(value: unknown): Recipe[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .slice(0, 100)
    .map((recipe, recipeIndex) => ({
      id: cleanId(recipe['id'], `recipe-${recipeIndex + 1}`),
      name: cleanText(recipe['name'], 80),
      notes: cleanText(recipe['notes'], 2000),
      ingredients: (Array.isArray(recipe['ingredients']) ? recipe['ingredients'] : [])
        .filter(isRecord)
        .slice(0, 100)
        .map((ingredient, ingredientIndex) => ({
          id: cleanId(ingredient['id'], `ingredient-${recipeIndex + 1}-${ingredientIndex + 1}`),
          name: cleanText(ingredient['name'], 80),
          qty: cleanQty(ingredient['qty']),
          unit: cleanUnit(ingredient['unit']),
        })),
    }));
}

/** Converte tra g/kg e ml/l; restituisce null tra famiglie diverse o per i pezzi. */
export function convertQty(qty: number, from: RecipeUnit, to: RecipeUnit): number | null {
  if (from === to) return qty;
  if (from === 'g' && to === 'kg') return qty / 1000;
  if (from === 'kg' && to === 'g') return qty * 1000;
  if (from === 'ml' && to === 'l') return qty / 1000;
  if (from === 'l' && to === 'ml') return qty * 1000;
  return null;
}

export function recipeTotals(recipe: Recipe, factor = 1): { weightG: number; volumeMl: number; pieces: number } {
  let weightG = 0;
  let volumeMl = 0;
  let pieces = 0;
  for (const ingredient of recipe.ingredients) {
    const qty = ingredient.qty * factor;
    if (ingredient.unit === 'g') weightG += qty;
    else if (ingredient.unit === 'kg') weightG += qty * 1000;
    else if (ingredient.unit === 'ml') volumeMl += qty;
    else if (ingredient.unit === 'l') volumeMl += qty * 1000;
    else pieces += qty;
  }
  return { weightG, volumeMl, pieces };
}

/** Fattore per portare un ingrediente alla dose desiderata; null se la dose campione è 0. */
export function scaleFactorForIngredient(ingredient: RecipeIngredient, desiredQty: number): number | null {
  if (!Number.isFinite(desiredQty) || desiredQty < 0 || ingredient.qty <= 0) return null;
  return desiredQty / ingredient.qty;
}

/** Accetta numeri italiani con virgola, per esempio 1,5. */
export function parseQty(text: string): number | null {
  const normalized = text.trim().replace(/\s+/g, '').replace(',', '.');
  if (!normalized) return null;
  const qty = Number(normalized);
  return Number.isFinite(qty) && qty >= 0 ? qty : null;
}

/** Mostra le dosi senza decimali inutili, con virgola italiana. */
export function formatQty(qty: number, unit: RecipeUnit): string {
  const decimals = unit === 'kg' || unit === 'l' ? 3 : unit === 'pz' ? 2 : qty >= 100 ? 0 : 1;
  const rounded = Number(qty.toFixed(decimals));
  return String(rounded).replace('.', ',');
}
