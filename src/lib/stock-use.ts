// Consumo scorte di un piatto: quali voci di Scorte usa e quanti pezzi (o grammi, per le voci a peso) a vendita.
// Lo scalo vero avviene nel database (trigger sugli ordini): qui si puliscono e si modificano solo le regole.
export type StockUse = { ingredient: string; qty: number };
export const STOCK_USE_MAX = 9999;
/** Tetto della scorta: pezzi oppure grammi (9.999 kg). */
export const STOCK_QTY_MAX = 9_999_999;

/** Come si conta una voce: a pezzi, a peso (scorta in grammi) o a vista (semaforo). */
export type StockMode = "pezzi" | "peso" | "vista";
export const stockMode = (v: unknown): StockMode => (v === "pezzi" || v === "peso" ? v : "vista");

type StockLevel = { stock_mode: StockMode; stock_qty: number; stock_min: number; stock_state: string };
/** Da riordinare: sotto la soglia per le voci contate, non «Disponibile» per quelle a vista. */
export const stockLow = (g: StockLevel) => (g.stock_mode === "vista" ? g.stock_state !== "ok" : g.stock_qty <= g.stock_min);

/** «2,5» kg scritti dal personale → 2500 grammi; null se non è un peso valido. */
export function kgToGrams(text: string | number): number | null {
  const raw = String(text).trim().replace(",", ".");
  const n = Number(raw);
  if (!raw || !Number.isFinite(n) || n < 0) return null;
  return Math.min(STOCK_QTY_MAX, Math.round(n * 1000));
}

const it = (n: number, digits: number) => n.toLocaleString("it-IT", { maximumFractionDigits: digits });
/** Grammi in chiaro: «850 g» sotto il chilo, «7,5 kg» sopra. */
export const gramsLabel = (grams: number) => (grams < 1000 ? `${it(grams, 0)} g` : `${it(grams / 1000, 2)} kg`);
/** Grammi come numero di kg per un campo da compilare (punto decimale). */
export const gramsToKg = (grams: number) => String(Math.round(grams) / 1000);
/** Quante confezioni restano, con un decimale; 0 se il peso della confezione non è impostato. */
export const packsLeft = (grams: number, packGrams: number) => (packGrams > 0 ? Math.round((grams / packGrams) * 10) / 10 : 0);
/** Grammi di un carico: numero di confezioni per il peso di una confezione. */
export const packLoad = (packs: number, packGrams: number) =>
  Number.isFinite(packs) && packs > 0 && packGrams > 0 ? Math.min(STOCK_QTY_MAX, Math.round(packs * packGrams)) : 0;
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

/** Nome di un prodotto delle consegne nel cassetto di una voce: si distingue dal piatto del locale dalla piattaforma. */
export const deliveryDishName = (name: string, platform: "deliveroo" | "justeat") => `${name} · ${platform === "justeat" ? "Just Eat" : "Deliveroo"}`;
