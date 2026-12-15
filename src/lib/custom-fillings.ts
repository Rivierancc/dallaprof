/** Ingredient groups are saved in the shared library, never inferred from dish names. */
export const fillingAllowed = (ingredient: { group?: string; grp?: string; stock_only?: boolean }) =>
  !ingredient.stock_only && (ingredient.group ?? ingredient.grp ?? "").trim().toLocaleLowerCase("it") !== "pane";

const searchKey = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("it").replace(/\s+/g, "");
export const fillingMatches = (ingredient: { name: string; group?: string }, search: string) =>
  searchKey(`${ingredient.name} ${ingredient.group ?? ""}`).includes(searchKey(search));