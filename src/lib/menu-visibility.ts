/** Articoli «solo Cassa»: visibili al personale, mai sul Totem e sulle pagine dei clienti. */
type VisibleProduct = { category_id: string; cash_only?: boolean };
type VisibleCategory = { id: string; custom_kind?: string };

/** Toglie gli articoli riservati alla Cassa e le categorie che contenevano solo quelli. */
export function customerMenu<M extends { categories: VisibleCategory[]; products: VisibleProduct[] }>(menu: M): M {
  if (!menu.products.some(p => p.cash_only)) return menu;
  const products = menu.products.filter(p => !p.cash_only);
  const emptied = new Set(menu.products.filter(p => p.cash_only).map(p => p.category_id));
  for (const p of products) emptied.delete(p.category_id);
  const categories = menu.categories.filter(c => !emptied.has(c.id) || (c.custom_kind !== undefined && c.custom_kind !== 'none'));
  return { ...menu, products, categories };
}
