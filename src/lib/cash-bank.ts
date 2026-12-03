export const CASH_MODES = { off: 'Spenta', alongside: 'Cassa Banco + modalità del locale', standalone: 'Solo Cassa Banco' } as const;
export type CashMode = keyof typeof CASH_MODES;
export const cleanCashMode = (value: unknown): CashMode => value === 'alongside' || value === 'standalone' ? value : 'off';
export type CashLine = { id: string; productId: string; name: string; price: number; qty: number; note: string };
export type CashTab = { id: string; label: string; dine_option: string; items: CashLine[]; total: number; revision: number; updated_at: string };
export const cashTotal = (items: CashLine[]) => items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0) / 100;
export function splitCashLine(items: CashLine[], id: string, makeId: () => string = () => crypto.randomUUID()): CashLine[] {
  return items.flatMap(item => item.id === id && item.qty > 1 ? Array.from({ length: item.qty }, () => ({ ...item, id: makeId(), qty: 1 })) : [item]);
}
export function pageProducts<T>(items: T[], capacity: number): T[][] {
  const size = Math.max(1, Math.floor(capacity));
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
export const CASH_PALETTE = ['#dc3636','#bd244a','#ef6a25','#c57937','#e4bd17','#b29619','#218b62','#62a43c','#71b8a4','#42a8d3','#3063c9','#147e89','#8051b1','#c846a2','#89604c','#48535d','#f2a2a7','#ffbe85','#f2dd76','#b6d895','#97d2c3','#a4d9ed','#acb9ed','#c6a9df','#eeb3d6','#c5cbd0','#b33429','#436338','#234e86','#693859','#8e7954','#252b30'];
export const validCashColor = (value: string) => value === '' || /^#[0-9a-f]{6}$/i.test(value);
export function priceCashLines(items: CashLine[], products: { id: string; name: string; price: number; sold_out: boolean }[]): CashLine[] {
  if (!items.length || items.length > 200) throw new Error('Aggiungi almeno un prodotto (massimo 200 righe).');
  const ids = new Set<string>();
  return items.map(item => {
    const product = products.find(p => p.id === item.productId);
    if (!product || product.sold_out) throw new Error('Un prodotto non è più disponibile.');
    if (!item.id || ids.has(item.id) || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) throw new Error('Quantità o riga non valida.');
    ids.add(item.id);
    return { id: item.id.slice(0, 80), productId: product.id, name: product.name, price: Number(product.price), qty: item.qty, note: String(item.note ?? '').trim().slice(0, 300) };
  });
}
