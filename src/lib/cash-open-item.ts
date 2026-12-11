import type { CashLine } from './cash-bank';
import { MAIN_VENUE, slugFromPath } from './venue';

/** Importo libero della Cassa: una riga battuta a mano, senza articolo del menu. */
export const CASH_VAT_RATES = [10, 22, 4, 0] as const;
export type CashVatRate = typeof CASH_VAT_RATES[number];
export const DEFAULT_CASH_VAT: CashVatRate = 10;
export const OPEN_ITEM_NAME = 'Importo libero';
export const CASH_ARTICLES_CATEGORY = 'Articoli da Cassa';
export function openArticleCategory(categoryId = '', newCategory = '') {
  const name = newCategory.replace(/\s+/g, ' ').trim().slice(0, 40);
  if (name) return { newCategory: name, categoryId: '' };
  if (categoryId && !/^[a-f0-9-]{36}$/i.test(categoryId)) throw new Error('Categoria non valida.');
  return { categoryId, newCategory: categoryId ? '' : CASH_ARTICLES_CATEGORY };
}
export const OPEN_ITEM_MAX = 9999.99;

export const cleanCashVat = (value: unknown): CashVatRate | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return CASH_VAT_RATES.find(r => r === n) ?? null;
};
export const cashVatLabel = (rate: CashVatRate) => rate === 0 ? 'Esente' : `${rate}%`;

/** Reparto del registratore per ogni aliquota: stessa tabella mostrata in Stampanti & Fiscale (FISCAL_DEPARTMENTS). */
const VAT_DEPARTMENT: Record<CashVatRate, number> = { 10: 1, 4: 2, 22: 3, 0: 5 };
export const vatDepartment = (rate: unknown): number | null => {
  const clean = cleanCashVat(rate);
  return clean === null ? null : VAT_DEPARTMENT[clean];
};

/** Righe per lo scontrino fiscale: le righe con aliquota propria vanno al loro reparto, le altre a quello predefinito. */
export const fiscalLineItems = (lines: ReadonlyArray<Pick<CashLine, 'name' | 'price' | 'qty' | 'free' | 'vat'>>) =>
  lines.map(line => {
    const department = vatDepartment(line.vat);
    return { name: line.name, price: line.free ? 0 : line.price, qty: line.qty, ...(department !== null ? { department } : {}) };
  });

/** Ultima aliquota usata, ricordata sul dispositivo per ciascun locale. */
export const cashVatKey = (path: string) => `cash-open-vat:${slugFromPath(path) ?? MAIN_VENUE}`;
export const readLastCashVat = (value: string | null): CashVatRate => cleanCashVat(value) ?? DEFAULT_CASH_VAT;

/** Tastiera dell'importo: testo con la virgola, al massimo 4 cifre intere e 2 decimali. */
export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | ',' | 'back' | 'clear';
export function keypadPress(current: string, key: KeypadKey, limits: { whole?: number; decimals?: number } = {}): string {
  const maxWhole = limits.whole ?? 4, maxDecimals = limits.decimals ?? 2;
  if (key === 'clear') return '';
  if (key === 'back') return current.slice(0, -1);
  if (key === ',') return maxDecimals < 1 || current.includes(',') ? current : `${current || '0'},`;
  const [whole = '', decimals] = current.split(',');
  if (decimals !== undefined) {
    const next = (decimals + key).slice(0, maxDecimals);
    return `${whole},${next}`;
  }
  const joined = whole === '0' || whole === '' ? key.replace(/^0+(?=\d)/, '') : whole + key;
  const trimmed = joined.replace(/^0+(?=\d)/, '');
  return trimmed.length > maxWhole ? current : trimmed;
}
export const keypadAmount = (text: string): number => {
  const n = Number(text.replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};
export const amountToKeypad = (amount: number): string => {
  const cents = Math.round(amount * 100);
  if (!(cents > 0)) return '';
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace('.', ',');
};

export const cleanOpenName = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
export function validOpenAmount(price: unknown): number {
  const cents = Math.round(Number(price) * 100);
  if (!Number.isFinite(cents) || cents < 1 || cents > Math.round(OPEN_ITEM_MAX * 100)) throw new Error('Importo libero non valido: scrivi una cifra tra 0,01 € e 9.999,99 €.');
  return cents / 100;
}

/** Vendita a peso: grammi interi e prezzo al kg; l'importo è sempre ricalcolato da questi due valori. */
export const WEIGHT_ITEM_NAME = 'A peso';
export const WEIGHT_MAX_GRAMS = 99999;
const weightDetail = (grams: number, perKg: number) => `${(grams / 1000).toFixed(3).replace('.', ',')} kg × ${perKg.toFixed(2).replace('.', ',')} €/kg`;
const WEIGHT_DETAIL = /(?:^|\s*·\s*)\d+,\d{3} kg × \d+,\d{2} €\/kg$/;
export function weightSale(grams: unknown, perKg: unknown): { grams: number; perKg: number; price: number } {
  const g = Number(grams);
  if (!Number.isInteger(g) || g < 1 || g > WEIGHT_MAX_GRAMS) throw new Error('Peso non valido: scrivi un peso tra 1 g e 99,999 kg.');
  const kgPrice = validOpenAmount(perKg);
  return { grams: g, perKg: kgPrice, price: validOpenAmount(Math.round(g * Math.round(kgPrice * 100) / 1000) / 100) };
}
/** Descrizione senza il dettaglio del peso, per riaprire la riga in modifica. */
export const weightLineDesc = (name: string) => cleanOpenName(name.replace(WEIGHT_DETAIL, ''));
export function weightLineName(desc: string, grams: number, perKg: number): string {
  const detail = weightDetail(grams, perKg);
  const base = cleanOpenName(desc).slice(0, 60 - detail.length - 3).trim() || WEIGHT_ITEM_NAME;
  return `${base} · ${detail}`;
}

/** Controlla e ripulisce una riga a importo libero: il prezzo è quello battuto (o peso × prezzo al kg), senza extra né scelte. */
export function openCashLine(item: CashLine): CashLine {
  const vat = cleanCashVat(item.vat);
  if (vat === null) throw new Error('Aliquota IVA non valida.');
  const weight = item.grams !== undefined || item.perKg !== undefined ? weightSale(item.grams, item.perKg) : null;
  return {
    id: item.id, productId: '', open: true, vat,
    name: weight ? weightLineName(weightLineDesc(String(item.name ?? '')), weight.grams, weight.perKg) : cleanOpenName(item.name) || OPEN_ITEM_NAME,
    price: weight ? weight.price : validOpenAmount(item.price), qty: item.qty, note: item.note,
    ...(weight ? { grams: weight.grams, perKg: weight.perKg } : {}),
    extras: [], removed: [], picks: {},
    ...(item.paid ? { paid: true } : {}), ...(item.free ? { free: true } : {}),
  };
}
