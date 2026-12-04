import type { Category, Product } from './menu';
import { cleanGroups } from './options';

export type DeliveryPlatform = 'deliveroo' | 'justeat';
export type CashChannel = 'shop' | DeliveryPlatform;
export type CashDiscountType = 'none' | 'ten_for_one' | 'percent' | 'amount';
export const JUSTEAT_DEFAULT_FEE = 0.30;

export type DeliveryProduct = { id: string; platform?: DeliveryPlatform; category: string; name: string; description: string; price: number | null; position: number; active: boolean; choice_groups: unknown };
export const deliveryCategoryId = (name: string, platform: DeliveryPlatform = 'deliveroo') => `${platform}:${name}`;
export const productChannel = (categoryId: string): CashChannel => categoryId.startsWith('deliveroo:') ? 'deliveroo' : categoryId.startsWith('justeat:') ? 'justeat' : 'shop';

export function deliveryCatalog(rows: DeliveryProduct[], originals: Product[] = [], platform: DeliveryPlatform = 'deliveroo') {
  const scoped = rows.filter(r => (r.platform ?? 'deliveroo') === platform);
  const categories: Category[] = [...new Set(scoped.map(r => r.category))].map((name, position) => ({
    id: deliveryCategoryId(name, platform), slug: '', name, position, image: '', image_path: '', strip: 0,
    custom_kind: 'none', custom_price: 0, custom_title: '', custom_title_en: '', custom_title_fr: '', custom_title_es: '', custom_title_de: '', custom_title_ar: '', custom_excluded: [], name_tr: {},
    cash_color: '',
  }));
  const normalize = (name: string) => name.toLocaleLowerCase('it').replace(/^(piadina|panino|hamburger|hot dog|schiacciata|toast|crêpe|insalata)\s+/, '').trim();
  const products: Product[] = scoped.map(r => {
    const original = originals.find(p => normalize(p.name) === normalize(r.name));
    return {
      id: r.id, category_id: deliveryCategoryId(r.category, platform), name: r.name, description: r.description,
      price: Number(r.price ?? 0), position: r.position, sold_out: !r.active || r.price === null,
      image: original?.image ?? '', image_path: original?.image_path ?? '',
      ingredients: r.description.includes(',') ? r.description.split(',').map(n => n.trim().replace(/\.$/, '')).filter(Boolean) : [],
      extras: [], max_extras: 0, choice_groups: cleanGroups(r.choice_groups),
      combo_items: [], combo_price: null, combo_groups: [], combo_extras: [], combo_offer: false, combo_name: '', combo_alts: [],
      is_featured: false, badge_on: false, badge_text: '', badge_blink: false,
      description_en: '', description_fr: '', description_es: '', description_de: '', description_ar: '',
      suggest: { on: false, price: null, min: 0 }, recipe_on: false, recipe: '', food_tags: [], cash_color: '',
    };
  });
  return { categories, products };
}
export function deliveryPaymentAllowed(ids: string[], deliveryIds: string[]): boolean {
  return ids.length > 0 && ids.every(id => deliveryIds.includes(id));
}
export function isDeliverooTab(items: readonly { productId: string }[], deliveryIds: readonly string[]): boolean {
  return items.some(i => deliveryIds.includes(i.productId));
}
export function tabChannel(items: readonly { productId: string }[], deliverooIds: readonly string[], justeatIds: readonly string[] = []): CashChannel {
  if (items.some(i => deliverooIds.includes(i.productId))) return 'deliveroo';
  if (items.some(i => justeatIds.includes(i.productId))) return 'justeat';
  return 'shop';
}
export function canAddProductToChannel(productId: string, existingProductIds: readonly string[], deliverooIds: readonly string[], justeatIds: readonly string[]): { ok: true } | { ok: false; reason: string } {
  if (!existingProductIds.length) return { ok: true };
  const channelOf = (id: string): CashChannel => deliverooIds.includes(id) ? 'deliveroo' : justeatIds.includes(id) ? 'justeat' : 'shop';
  const adding = channelOf(productId);
  const existing = channelOf(existingProductIds[0] ?? '');
  if (adding === existing) return { ok: true };
  const label = (c: CashChannel) => c === 'deliveroo' ? 'Deliveroo' : c === 'justeat' ? 'Just Eat' : 'del locale';
  if (adding === 'shop') return { ok: false, reason: `Non puoi aggiungere prodotti del locale in un conto ${label(existing)}.` };
  if (existing === 'shop') return { ok: false, reason: `Non puoi aggiungere prodotti ${label(adding)} in un conto del locale.` };
  return { ok: false, reason: `Non puoi mischiare prodotti ${label(adding)} e ${label(existing)} nello stesso conto.` };
}
export function canAddProductToTab(productId: string, existingProductIds: readonly string[], deliveryIds: readonly string[]): { ok: true } | { ok: false; reason: string } {
  return canAddProductToChannel(productId, existingProductIds, deliveryIds, []);
}
export function deliveryDineOption(isDelivery: boolean, requested: string): 'qui' | 'asporto' {
  if (isDelivery) return 'asporto';
  return requested === 'asporto' ? 'asporto' : 'qui';
}
export function computeCashTotals(subtotal: number, discountType: CashDiscountType = 'none', discountValue = 0, fee = 0) {
  const subtotalCents = Math.max(0, Math.round(subtotal * 100));
  const safeVal = Number.isFinite(discountValue) && discountValue > 0 ? discountValue : 0;
  const discountCents = discountType === 'ten_for_one'
    ? Math.min(subtotalCents, Math.floor(subtotalCents / 1000) * 100)
    : discountType === 'percent'
      ? Math.round(subtotalCents * Math.min(100, safeVal) / 100)
      : discountType === 'amount'
        ? Math.min(subtotalCents, Math.round(safeVal * 100))
        : 0;
  const feeCents = Number.isFinite(fee) && fee > 0 ? Math.round(fee * 100) : 0;
  const finalCents = Math.max(0, subtotalCents - discountCents) + feeCents;
  return { subtotal: subtotalCents / 100, discount: discountCents / 100, fee: feeCents / 100, total: finalCents / 100 };
}