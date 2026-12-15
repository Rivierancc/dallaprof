import { sellingMenu } from "@/lib/category-choices";
import type { ChoiceGroup, Suggest } from "@/lib/options";
import { queryOptions } from "@tanstack/react-query";
import { getMenu } from "@/lib/menu.functions";
import { customerMenu } from "@/lib/menu-visibility";
import { fillingAllowed } from "./custom-fillings";

// id = riga del carrello (piatto + scelte); price = prezzo unitario già con gli extra.
export type CartItem = {
  id: string;
  productId?: string;
  categoryId?: string;
  dishId?: string; // panino scelto in alternativa dentro un menu
  name: string;
  price: number;
  qty: number;
  extras?: string[];
  removed?: string[];
  gift?: boolean; // regalo di compleanno scelto dal ristoratore: prezzo 0
  offer?: boolean; // prodotto suggerito: prezzo ricalcolato in base alla spesa
  edit?: CartEdit; // scelte fatte nel totem, per riaprire la voce e modificarla
};
export type CartEdit = { asMenu: boolean; dishId: string; picks: Record<string, string[]>; extras: string[]; removed: string[] };

export const itemNotes = (i: CartItem) => [
  ...(i.extras ?? []).map((e) => `+ ${e}`),
  ...(i.removed ?? []).map((r) => `senza ${r}`),
];

export type Product = {
  cash_only?: boolean;
  id: string;
  name: string;
  price: number;
  image: string;
  image_path: string;
  category_id: string;
  position: number;
  sold_out: boolean;
  is_featured: boolean;
  badge_on: boolean;
  badge_text: string;
  badge_blink: boolean;
  description: string;
  description_en: string;
  description_fr: string;
  description_es: string;
  description_de: string;
  description_ar: string;
  ingredients: string[];
  extras: { name: string; price: number }[];
  max_extras: number;
  choice_groups: ChoiceGroup[];
  combo_items: string[];
  combo_price: number | null;
  combo_groups: ChoiceGroup[];
  combo_extras: { name: string; price: number; to?: "dish" | "side" | "drink" | undefined }[];
  combo_offer: boolean;
  combo_name: string;
  combo_alts: string[];
  suggest: Suggest;
  recipe_on: boolean;
  recipe: string;
  food_tags: string[];
  cash_color: string;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  image: string;
  image_path: string;
  position: number;
  custom_kind: "none" | "dolce" | "salato" | "entrambi";
  custom_price: number;
  custom_title: string;
  custom_title_en: string;
  custom_title_fr: string;
  custom_title_es: string;
  custom_title_de: string;
  custom_title_ar: string;
  custom_excluded: string[];
  name_tr: import("@/lib/customer").Translations;
  strip: number;
  cash_color: string;
  choice_groups?: ChoiceGroup[];
};

export type Ingredient = {
  id: string;
  name: string;
  name_en: string;
  name_fr: string;
  name_es: string;
  name_de: string;
  name_ar: string;
  kind: "dolce" | "salato";
  group: string;
  price: number;
  available: boolean;
  position: number;
  allergens: string[];
  frozen: boolean;
  /** Voce solo di magazzino (bibite, cialde…): contata in Scorte, mai offerta nei «Crea il tuo». */
  stock_only?: boolean;
};

// Nome dell'ingrediente nella lingua scelta (sempre italiano se manca la traduzione).
export const ingredientLabel = (name: string, list: Ingredient[], language: "IT" | "EN" | "FR" | "ES" | "DE" | "AR") => {
  const g = list.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!g || language === "IT") return name;
  const t = ({ EN: g.name_en, FR: g.name_fr, ES: g.name_es, DE: g.name_de, AR: g.name_ar } as const)[language] ?? "";
  return t.trim() || name;
};
// Un ingrediente dell'archivio segnato "non disponibile" sparisce dal totem.
export const ingredientOff = (name: string, list: Ingredient[]) =>
  list.some((x) => x.name.toLowerCase() === name.toLowerCase() && !x.available);
// Ingredienti offerti nel «Crea il tuo» di una categoria: spento = nessuno; gli esclusi della categoria e le voci solo di magazzino non compaiono.
export const customIngredients = (kind: Category["custom_kind"], list: Ingredient[], excluded: string[] = []) =>
  kind === "none" ? [] : list.filter((g) => g.available && fillingAllowed(g) && !excluded.includes(g.id) && (kind === "entrambi" || g.kind === kind));

export const euro = (n: number) => `€ ${n.toFixed(2).replace(".", ",")}`;

export const menuQueryOptions = queryOptions({
  queryKey: ["menu"],
  queryFn: () => getMenu(),
  staleTime: 15_000,
  refetchInterval: 30_000,
});

/** Menu per le pagine dei clienti: stessa lettura, senza gli articoli riservati alla Cassa. */
export const sellingMenuQueryOptions = queryOptions({ ...menuQueryOptions, select: sellingMenu });
export const customerMenuQueryOptions = queryOptions({ ...menuQueryOptions, select: (menu) => sellingMenu(customerMenu(menu)) });

export type Order = {
  id: string;
  order_number: number;
  dine_option: string;
  items: CartItem[];
  total: number;
  status: string;
  created_at: string;
  paid_at?: string | null;
  partial_notes?: string[];
  checked_items?: string[];
  delivered_items?: string[];
};
