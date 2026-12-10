// Consumo scorte di un piatto: quali voci di Scorte usa e quanti pezzi a vendita (es. 2 fette di pancarrè).
// Lo scalo vero avviene nel database (trigger sugli ordini): qui si puliscono e si modificano solo le regole.
export type StockUse = { ingredient: string; qty: number };
export const STOCK_USE_MAX = 99;
const ID = /^[a-f0-9-]{36}$/i;

export function cleanStockUse(v: unknown): StockUse[] {
  const out = new Map<string, number>();
  for (const x of Array.isArray(v) ? v : []) {
    const o = (x ?? {}) as { ingredient?: unknown; qty?: unknown };
    const qty = Math.round(Number(o.qty));
    if (typeof o.ingredient === "string" && ID.test(o.ingredient) && Number.isFinite(qty) && qty > 0) out.set(o.ingredient, Math.min(STOCK_USE_MAX, qty));
  }
  return [...out].map(([ingredient, qty]) => ({ ingredient, qty }));
}

/** Imposta quanti pezzi di una voce consuma il piatto; 0 toglie la regola. */
export const stockUseWith = (list: StockUse[], ingredient: string, qty: number): StockUse[] =>
  cleanStockUse([...list.filter((u) => u.ingredient !== ingredient), { ingredient, qty }]);

export const stockUseQty = (list: StockUse[], ingredient: string) => list.find((u) => u.ingredient === ingredient)?.qty ?? 0;
