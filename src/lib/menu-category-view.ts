function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("it-IT")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function filterCategoriesByName<T extends { name: string }>(categories: T[], query: string): T[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return categories;
  return categories.filter((category) => normalizeSearchText(category.name).includes(normalizedQuery));
}

export function productsForCategory<T extends { category_id: string; position: number }>(
  products: T[],
  categoryId: string,
): T[] {
  return products
    .filter((product) => product.category_id === categoryId)
    .sort((a, b) => a.position - b.position);
}
