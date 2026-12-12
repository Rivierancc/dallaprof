import type { Nutrients } from './nutrition';

export interface ReferenceFood { name: string; allergen: boolean; per100: Nutrients }

// Valori medi indicativi per 100 g (tabelle di composizione degli alimenti ed etichette tipiche):
// servono come punto di partenza e vanno sempre confrontati con l'etichetta del proprio fornitore.
// [nome, grassi, saturi, carboidrati, zuccheri, fibre, proteine, sale, allergene]
const ROWS: [string, number, number, number, number, number, number, number, boolean][] = [
  ['Farina di frumento 00', 0.7, 0.1, 77.3, 1.7, 2.2, 11, 0.01, true],
  ['Farina di frumento 0', 1, 0.2, 76.2, 1.8, 2.9, 11.5, 0.01, true],
  ['Farina integrale di frumento', 1.9, 0.3, 67.8, 2.1, 8.4, 11.9, 0.01, true],
  ['Farina di mandorle', 55.3, 4.6, 4.6, 3.7, 12.7, 22, 0.03, true],
  ['Farina di riso', 1, 0.3, 80, 0.2, 1, 7.3, 0.01, false],
  ['Farina di mais', 2.7, 0.4, 79.8, 1.5, 3.1, 8.7, 0.01, false],
  ['Amido di mais', 0.1, 0, 87, 0, 0, 0.3, 0.01, false],
  ['Fecola di patate', 0.1, 0, 91.5, 0, 0, 1.4, 0.01, false],
  ['Fiocchi di avena', 7, 1.3, 58.7, 0.7, 10, 13.5, 0.02, true],
  ['Zucchero', 0, 0, 100, 100, 0, 0, 0, false],
  ['Zucchero di canna', 0, 0, 98.5, 97, 0, 0.1, 0.07, false],
  ['Zucchero a velo', 0, 0, 99.5, 97.5, 0, 0, 0, false],
  ['Miele', 0, 0, 80.3, 80.3, 0, 0.6, 0.03, false],
  ['Burro', 83.4, 48.8, 1.1, 1.1, 0, 0.8, 0.02, true],
  ['Margarina', 84, 30, 0.4, 0.4, 0, 0.6, 0.8, false],
  ['Olio extravergine di oliva', 99.9, 14.5, 0, 0, 0, 0, 0, false],
  ['Olio di semi di girasole', 99.9, 11.2, 0, 0, 0, 0, 0, false],
  ['Strutto', 99, 42.5, 0, 0, 0, 0.3, 0, false],
  ['Uova', 8.7, 3.2, 0.5, 0.5, 0, 12.4, 0.34, true],
  ['Tuorlo d’uovo', 29.1, 9.4, 0.3, 0.3, 0, 15.8, 0.12, true],
  ['Albume d’uovo', 0.2, 0, 0.7, 0.7, 0, 10.7, 0.45, true],
  ['Latte intero', 3.6, 2.1, 4.9, 4.9, 0, 3.3, 0.1, true],
  ['Latte parzialmente scremato', 1.5, 0.9, 5, 5, 0, 3.5, 0.11, true],
  ['Panna fresca', 35, 21.5, 3.4, 3.4, 0, 2.3, 0.08, true],
  ['Yogurt bianco intero', 3.9, 2.5, 4.3, 4.3, 0, 3.8, 0.12, true],
  ['Mascarpone', 42, 29, 4, 4, 0, 4.6, 0.12, true],
  ['Ricotta', 10.9, 6.8, 3.5, 3.5, 0, 8.8, 0.2, true],
  ['Mozzarella', 19.5, 11, 0.7, 0.7, 0, 18.7, 0.5, true],
  ['Parmigiano Reggiano', 28.4, 18.5, 0, 0, 0, 33, 1.6, true],
  ['Cioccolato fondente', 33.6, 20.4, 49.7, 46, 8, 6.6, 0.03, false],
  ['Cioccolato al latte', 36.3, 21.8, 50.5, 50, 3.2, 7.3, 0.24, true],
  ['Cacao amaro in polvere', 21, 13, 12, 0.5, 30, 21, 0.05, false],
  ['Crema spalmabile alle nocciole', 30.9, 10.6, 57.5, 56.3, 0, 6.3, 0.11, true],
  ['Confettura di frutta', 0, 0, 58.7, 55, 1, 0.5, 0.03, false],
  ['Nocciole', 64.1, 4.2, 6.1, 4.1, 8.1, 13.8, 0.03, true],
  ['Mandorle', 55.3, 4.6, 4.6, 3.7, 12.7, 22, 0.03, true],
  ['Noci', 68.1, 5.6, 5.1, 3.1, 6.2, 14.3, 0.01, true],
  ['Pistacchi', 56.1, 5.6, 8.1, 7, 10.6, 18.1, 0.01, true],
  ['Arachidi tostate', 50, 7.1, 8.5, 3.1, 10.9, 29, 0.02, true],
  ['Cocco grattugiato', 62, 53, 6.4, 6.4, 13.7, 5.6, 0.07, false],
  ['Uvetta', 0.6, 0.2, 72, 68, 5.2, 1.9, 0.13, false],
  ['Lievito per dolci', 0, 0, 25, 0, 0, 0.1, 25, false],
  ['Lievito di birra fresco', 0.4, 0.1, 1.1, 0, 0, 12.1, 0.05, false],
  ['Bicarbonato', 0, 0, 0, 0, 0, 0, 68.5, false],
  ['Sale', 0, 0, 0, 0, 0, 0, 100, false],
  ['Acqua', 0, 0, 0, 0, 0, 0, 0, false],
  ['Succo di limone', 0, 0, 2.4, 2.4, 0, 0.2, 0, false],
  ['Mele', 0.1, 0, 10, 10, 2, 0.2, 0, false],
  ['Banane', 0.3, 0.1, 15.4, 12.8, 1.8, 1.2, 0, false],
  ['Fragole', 0.4, 0, 5.3, 5.3, 1.6, 0.9, 0, false],
  ['Patate', 0.1, 0, 17.9, 0.4, 1.6, 2.1, 0.02, false],
  ['Passata di pomodoro', 0.2, 0, 4.5, 4, 1.3, 1.3, 0.3, false],
  ['Cipolla', 0.1, 0, 5.7, 5.7, 1, 1, 0.03, false],
  ['Lattuga', 0.4, 0.1, 2.2, 2.2, 1.5, 1.8, 0.02, false],
  ['Carne macinata di manzo', 15, 6.5, 0, 0, 0, 19, 0.18, false],
  ['Petto di pollo', 0.8, 0.3, 0, 0, 0, 23.3, 0.08, false],
  ['Prosciutto cotto', 14.7, 5.1, 0.9, 0.9, 0, 19.8, 1.8, false],
  ['Prosciutto crudo', 18.4, 6.2, 0, 0, 0, 25.5, 4.4, false],
  ['Bacon', 28, 10, 0.5, 0.5, 0, 15, 2.5, false],
  ['Pane', 0.4, 0.1, 66.9, 2.2, 3.2, 8.6, 1.5, true],
  ['Pancarrè', 4, 0.8, 47, 5, 3, 8, 1.2, true],
  ['Pasta di semola', 1.5, 0.3, 71, 3.5, 3, 12.5, 0.01, true],
  ['Riso', 0.4, 0.1, 80.4, 0.2, 1, 6.7, 0.01, false],
  ['Maionese', 70, 7.5, 2, 1.5, 0, 1.3, 1.2, true],
  ['Ketchup', 0.1, 0, 24, 22.8, 0.3, 1.2, 1.8, false],
];

export const REFERENCE_FOODS: ReferenceFood[] = ROWS.map(([name, fat, sat, carb, sugar, fiber, protein, salt, allergen]) => ({ name, allergen, per100: { fat, sat, carb, sugar, fiber, protein, salt } }));

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLocaleLowerCase('it').trim();

/** Voci dell'archivio che contengono tutte le parole cercate; prima quelle che iniziano col testo. */
export function searchFoods(query: string, foods: ReferenceFood[], limit = 8): ReferenceFood[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const text = fold(query);
  return foods.filter(food => words.every(word => fold(food.name).includes(word)))
    .sort((a, b) => Number(fold(b.name).startsWith(text)) - Number(fold(a.name).startsWith(text)) || a.name.localeCompare(b.name, 'it'))
    .slice(0, limit);
}

/** Archivio di partenza più gli ingredienti già usati nelle ricette del locale, che hanno la precedenza. */
export function mergeFoods(known: ReferenceFood[]): ReferenceFood[] {
  const byName = new Map<string, ReferenceFood>();
  for (const food of [...REFERENCE_FOODS, ...known]) byName.set(fold(food.name), food);
  return [...byName.values()];
}
export const findFood = (name: string, foods: ReferenceFood[]) => foods.find(food => fold(food.name) === fold(name));
