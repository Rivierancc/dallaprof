import type { Category, Product } from './menu';
import { cleanGroups } from './options';

export type DeliveryProduct = { id: string; category: string; name: string; description: string; price: number | null; position: number; active: boolean; choice_groups: unknown };
export const deliveryCategoryId = (name: string) => `deliveroo:${name}`;
export function deliveryCatalog(rows: DeliveryProduct[], originals: Product[] = []) {
  const categories: Category[] = [...new Set(rows.map(r => r.category))].map((name, position) => ({
    id: deliveryCategoryId(name), slug: '', name, position, image: '', image_path: '', strip: 0,
    custom_kind: 'none', custom_price: 0, custom_title: '', custom_title_en: '', custom_title_fr: '', custom_title_es: '', custom_title_de: '', custom_title_ar: '', custom_excluded: [], name_tr: {},
  }));
  const normalize = (name: string) => name.toLocaleLowerCase('it').replace(/^(piadina|panino|hamburger|hot dog|schiacciata|toast|crêpe|insalata)\s+/, '').trim();
  const products: Product[] = rows.map(r => {
    const original = originals.find(p => normalize(p.name) === normalize(r.name));
    return {
      id: r.id, category_id: deliveryCategoryId(r.category), name: r.name, description: r.description,
      price: Number(r.price ?? 0), position: r.position, sold_out: !r.active || r.price === null,
      image: original?.image ?? '', image_path: original?.image_path ?? '',
      ingredients: r.description.includes(',') ? r.description.split(',').map(n => n.trim().replace(/\.$/, '')).filter(Boolean) : [],
      extras: [], max_extras: 0, choice_groups: cleanGroups(r.choice_groups),
      combo_items: [], combo_price: null, combo_groups: [], combo_extras: [], combo_offer: false, combo_name: '', combo_alts: [],
      is_featured: false, badge_on: false, badge_text: '', badge_blink: false,
      description_en: '', description_fr: '', description_es: '', description_de: '', description_ar: '',
      suggest: { on: false, price: null, min: 0 }, recipe_on: false, recipe: '', food_tags: [],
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
export function canAddProductToTab(productId: string, existingProductIds: readonly string[], deliveryIds: readonly string[]): { ok: true } | { ok: false; reason: string } {
  if (!existingProductIds.length) return { ok: true };
  const addingDelivery = deliveryIds.includes(productId);
  const tabHasDelivery = existingProductIds.some(id => deliveryIds.includes(id));
  const tabHasRegular = existingProductIds.some(id => !deliveryIds.includes(id));
  if (addingDelivery && tabHasRegular) return { ok: false, reason: 'Non puoi aggiungere prodotti Deliveroo in un conto del locale.' };
  if (!addingDelivery && tabHasDelivery) return { ok: false, reason: 'Non puoi aggiungere prodotti del locale in un conto Deliveroo.' };
  return { ok: true };
}
export function deliveryDineOption(isDelivery: boolean, requested: string): 'qui' | 'asporto' {
  if (isDelivery) return 'asporto';
  return requested === 'asporto' ? 'asporto' : 'qui';
}