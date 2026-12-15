import type { CartItem } from './menu';

export const SUGGESTION_LIMIT_KEY = 'suggestion_limit';
export function suggestionLimit(settings: unknown): number {
  const raw = settings && typeof settings === 'object' ? (settings as Record<string, unknown>)[SUGGESTION_LIMIT_KEY] : 0;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
export function suggestionCount(items: Pick<CartItem, 'offer' | 'qty'>[]): number {
  return items.reduce((sum, item) => sum + (item.offer ? item.qty : 0), 0);
}
export function suggestionsFit(items: Pick<CartItem, 'offer' | 'qty'>[], limit: number, extra = 0): boolean {
  return limit <= 0 || suggestionCount(items) + extra <= limit;
}
export const suggestionCountCopy = {
  IT: 'Pezzi scelti: {n} di {max}', EN: 'Items selected: {n} of {max}',
  FR: 'Articles choisis : {n} sur {max}', ES: 'Unidades elegidas: {n} de {max}',
  DE: 'Gewählte Stücke: {n} von {max}', AR: 'القطع المختارة: {n} من {max}',
};

/** Store the normal base plus supplements; the cart applies the offer exactly once. */
export function suggestedBasePrice(customizedPrice: number, normalPrice: number, quotedOffer: number): number {
  return Math.round((customizedPrice + normalPrice - quotedOffer) * 100) / 100;
}
