export const CASH_MODES = { off: 'Spenta', alongside: 'Cassa Banco + modalità del locale', standalone: 'Solo Cassa Banco' } as const;
export type CashMode = keyof typeof CASH_MODES;
export const cleanCashMode = (value: unknown): CashMode => value === 'alongside' || value === 'standalone' ? value : 'off';
import { canAddExtra, groupsValid, removableOf, type ChoiceGroup } from './options';
export type CashLine = { id: string; productId: string; name: string; price: number; qty: number; note: string; extras?: string[]; removed?: string[]; picks?: Record<string,string[]>; paid?: boolean };
export type CashTab = { id: string; label: string; dine_option: string; items: CashLine[]; total: number; revision: number; updated_at: string; people: number | null; customer_number: number };
export type CashProduct = { id: string; name: string; price: number; sold_out: boolean; ingredients?: string[]; description?: string; food_tags?: string[]; extras?: {name:string;price:number}[]; max_extras?: number; choice_groups?: ChoiceGroup[] };
export const cashReference = (label: string, number: number) => label.trim().slice(0,80) || `Cliente ${number}`;
export const cashLineNotes = (line: CashLine) => [...(line.removed ?? []).map(n => `Senza ${n}`), ...(line.extras ?? []).map(n => `+ ${n}`), ...Object.values(line.picks ?? {}).flat()];
export function customizeCashLine(item: CashLine, product: CashProduct, unavailable: string[] = []): CashLine {
  const extras = [...new Set(item.extras ?? [])]; const removed = [...new Set(item.removed ?? [])];
  const options = product.extras ?? []; const ingredients = removableOf({ ...product, ingredients: product.ingredients ?? [] });
  if (extras.some(n => !options.some(o => o.name === n) || unavailable.includes(n.toLowerCase())) || !canAddExtra(product.max_extras ?? 0, Math.max(0,extras.length-1))) throw new Error('Extra non disponibili o limite superato.');
  if (removed.some(n => !ingredients.includes(n))) throw new Error('Ingrediente da togliere non valido.');
  const groups = product.choice_groups ?? []; const picks = item.picks ?? {};
  if (!groupsValid(groups,picks) || Object.keys(picks).some(n => !groups.some(g => g.name === n))) throw new Error('Completa le scelte del piatto.');
  let cents = Math.round(Number(product.price)*100);
  for (const n of extras) { const option = options.find(o => o.name === n); if (option) cents += Math.round(option.price*100); }
  const savedPicks: Record<string,string[]> = {};
  for (const group of groups) {
    const selected = picks[group.name] ?? [];
    if (new Set(selected).size !== selected.length) throw new Error('Scelta duplicata.');
    for (const n of selected) { const option = group.options.find(o => o.name === n); if (!option || unavailable.includes(n.toLowerCase())) throw new Error('Scelta non disponibile.'); cents += Math.round(option.price*100); }
    savedPicks[group.name] = selected;
  }
  return { ...item, name:product.name, price:cents/100, extras, removed, picks:savedPicks };
}
export const cashTotal = (items: CashLine[]) => items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0) / 100;
export const cashPaidTotal = (items: CashLine[]) => cashTotal(items.filter(item => item.paid));
export const cashUnpaidTotal = (items: CashLine[]) => cashTotal(items.filter(item => !item.paid));
export const unpaidLineIds = (items: CashLine[]) => items.filter(item => !item.paid).map(item => item.id);
export const cashMethodLabel = (method: string) => method === 'carta' ? 'Carta' : 'Contanti';
export function splitCashLine(items: CashLine[], id: string, makeId: () => string = () => crypto.randomUUID()): CashLine[] {
  return items.flatMap(item => item.id === id && item.qty > 1 ? Array.from({ length: item.qty }, () => ({ ...item, id: makeId(), qty: 1 })) : [item]);
}
export function pageProducts<T>(items: T[], capacity: number): T[][] {
  const size = Math.max(1, Math.floor(capacity));
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
export const CASH_PALETTE = ['#dc3636','#bd244a','#ef6a25','#c57937','#e4bd17','#b29619','#218b62','#62a43c','#71b8a4','#42a8d3','#3063c9','#147e89','#8051b1','#c846a2','#89604c','#48535d','#f2a2a7','#ffbe85','#f2dd76','#b6d895','#97d2c3','#a4d9ed','#acb9ed','#c6a9df','#eeb3d6','#c5cbd0','#b33429','#436338','#234e86','#693859','#8e7954','#252b30'];
export const validCashColor = (value: string) => value === '' || /^#[0-9a-f]{6}$/i.test(value);
export function priceCashLines(items: CashLine[], products: CashProduct[], unavailable: string[] = []): CashLine[] {
  if (!items.length || items.length > 200) throw new Error('Aggiungi almeno un prodotto (massimo 200 righe).');
  const ids = new Set<string>();
  return items.map(item => {
    const product = products.find(p => p.id === item.productId);
    if (!product || product.sold_out) throw new Error('Un prodotto non è più disponibile.');
    if (!item.id || ids.has(item.id) || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) throw new Error('Quantità o riga non valida.');
    ids.add(item.id);
    return customizeCashLine({ ...item, id:item.id.slice(0,80), note:String(item.note ?? '').trim().slice(0,300) }, product, unavailable);
  });
}
