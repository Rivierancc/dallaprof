import { cleanGroups, type ChoiceGroup } from './options';

/** Category groups win on equal names; product-only groups stay available. Never persist this view. */
export function effectiveChoiceGroups(category: unknown, product: unknown): ChoiceGroup[] {
  const shared = cleanGroups(category);
  const names = new Set(shared.map(g => g.name.toLocaleLowerCase('it')));
  return [...shared, ...cleanGroups(product).filter(g => !names.has(g.name.toLocaleLowerCase('it')))];
}

export function sellingProducts<P extends { category_id?: string; choice_groups: unknown }>(products: P[], categories: { id: string; choice_groups?: unknown }[]): P[] {
  const byId = new Map(categories.map(c => [c.id, c.choice_groups]));
  return products.map(p => ({ ...p, choice_groups: effectiveChoiceGroups(byId.get(p.category_id ?? ''), p.choice_groups) }));
}

export function sellingMenu<M extends { products: { category_id: string; choice_groups: unknown }[]; categories: { id: string; choice_groups?: unknown }[] }>(menu: M): M {
  return { ...menu, products: sellingProducts(menu.products, menu.categories) };
}
