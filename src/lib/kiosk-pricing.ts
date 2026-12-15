import { suggestionsFit } from "./suggestion-limit";
import { sellingProducts } from "./category-choices";
import { customIngredients, type CartItem } from "@/lib/menu";
import { basePrice, cleanCombo, cleanComboPrice, cleanGroups, cleanSuggest, isCombo, menuName, suggestPrice } from "@/lib/options";
import { customTitleFor } from "@/lib/customer";
import { discountFor, type Loyalty } from "@/lib/loyalty";

export type PricingProductRow = {
  category_id?: string;
  id: string;
  name: string;
  price: number;
  sold_out: boolean;
  extras: unknown;
  choice_groups: unknown;
  combo_items: unknown;
  combo_price: unknown;
  combo_name: string;
  combo_alts: unknown;
  combo_groups: unknown;
  combo_extras: unknown;
  suggest: unknown;
};

export type PricingCategoryRow = {
  choice_groups?: unknown;
  id: string;
  name: string;
  custom_kind: string;
  custom_price: number;
  custom_title: string;
  custom_title_en?: string;
  custom_title_fr?: string;
  custom_title_es?: string;
  custom_title_de?: string;
  custom_title_ar?: string;
  custom_excluded: unknown;
};

export type PricingIngredientRow = {
  grp?: string;
  stock_only?: boolean;
  id: string;
  name: string;
  kind: string;
  price: number;
  available: boolean;
};

export type PricingMember = {
  firstOrder: boolean;
  birthday: boolean;
  allowedGiftIds: string[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseExtras(raw: unknown): { name: string; price: number }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => {
      const o = (x ?? {}) as { name?: unknown; price?: unknown };
      const price = Number(o.price ?? 0);
      return { name: String(o.name ?? "").trim(), price: Number.isFinite(price) && price >= 0 ? round2(price) : 0 };
    })
    .filter((x) => x.name);
}

function cleanStrs(v: unknown, max = 40): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 80)).slice(0, max) : [];
}

/**
 * Ricalcola lato server i prezzi di ogni articolo, le offerte suggerite e gli sconti fedeltà
 * ignorando completamente prezzi, totali e sconti inviati dal browser.
 */
export function priceKioskOrder(params: {
  rawItems: unknown[];
  products: PricingProductRow[];
  categories: PricingCategoryRow[];
  ingredients: PricingIngredientRow[];
  loyalty: Loyalty;
  member: PricingMember | null;
  suggestionLimit?: number;
}): { items: CartItem[]; subtotal: number; discount: number; total: number } {
  const { rawItems, products, categories, ingredients, loyalty, member } = params;
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw new Error("Carrello vuoto");

  const effectiveProducts = sellingProducts(products, categories);
  const prodById = new Map(effectiveProducts.map((p) => [p.id, p]));
  const prodByName = new Map(effectiveProducts.map((p) => [p.name, p]));
  const catById = new Map(categories.map((c) => [c.id, c]));
  const usedGiftIds = new Set<string>();

  type Staged = {
    item: CartItem;
    offerProduct?: PricingProductRow;
    extraSum: number;
  };

  const staged: Staged[] = [];

  for (let idx = 0; idx < Math.min(rawItems.length, 80); idx++) {
    const raw = rawItems[idx];
    if (!raw || typeof raw !== "object") throw new Error("Articolo non valido");
    const r = raw as Record<string, unknown>;
    const qty = Math.max(1, Math.min(50, Math.floor(Number(r["qty"]) || 1)));
    const productId = typeof r["productId"] === "string" ? r["productId"].trim() : "";
    const categoryId = typeof r["categoryId"] === "string" ? r["categoryId"].trim() : "";
    const isGift = r["gift"] === true;
    const isOffer = r["offer"] === true;
    const extrasIn = cleanStrs(r["extras"]);
    const removedIn = cleanStrs(r["removed"]);

    if (isGift) {
      if (!member || !productId || !member.allowedGiftIds.includes(productId) || usedGiftIds.has(productId)) {
        throw new Error("Omaggio non valido");
      }
      const p = prodById.get(productId);
      if (!p || p.sold_out) throw new Error("Omaggio non disponibile");
      usedGiftIds.add(productId);
      staged.push({
        item: {
          id: typeof r["id"] === "string" && r["id"] ? r["id"].slice(0, 64) : `gift-${idx}`,
          productId: p.id,
          name: `🎁 OMAGGIO ${p.name}`,
          price: 0,
          qty: 1,
          gift: true,
        },
        extraSum: 0,
      });
      continue;
    }

    if (productId) {
      const p = prodById.get(productId);
      if (!p || p.sold_out) throw new Error("Un prodotto nel carrello non è più disponibile");

      const comboItems = cleanCombo(p.combo_items);
      const comboGroups = cleanGroups(p.combo_groups);
      const comboAlts = cleanCombo(p.combo_alts);
      const comboPrice = cleanComboPrice(p.combo_price);
      const hasCombo = isCombo({ combo_items: comboItems, combo_groups: comboGroups });
      const hasMenuPrice = hasCombo && comboPrice !== null;

      const editRaw = r["edit"] && typeof r["edit"] === "object" ? (r["edit"] as Record<string, unknown>) : null;
      const asMenu = editRaw ? editRaw["asMenu"] === true : hasCombo && !hasMenuPrice;
      const menuOn = hasCombo && (!hasMenuPrice || asMenu);

      const requestedDishId = typeof r["dishId"] === "string" ? r["dishId"].trim() : "";
      const dish = menuOn && requestedDishId && comboAlts.includes(requestedDishId)
        ? (prodById.get(requestedDishId) ?? p)
        : p;
      if (dish.sold_out) throw new Error("Un piatto nel menu non è più disponibile");

      const dishExtras = parseExtras(dish.extras);
      const comboExtras = menuOn ? parseExtras(p.combo_extras) : [];
      const extraMap = new Map<string, number>();
      for (const e of [...dishExtras, ...comboExtras]) {
        if (!extraMap.has(e.name)) extraMap.set(e.name, e.price);
      }

      const dishGroups = (Array.isArray(dish.choice_groups) ? dish.choice_groups : []).flatMap(g => cleanGroups([g]));
      const menuGroupsList = menuOn ? comboGroups : [];
      const optionMap = new Map<string, number>();
      for (const g of [...dishGroups, ...menuGroupsList]) {
        for (const o of g.options) {
          optionMap.set(`${g.name}: ${o.name}`, o.price);
          if (menuOn) {
            const subProd = prodByName.get(o.name);
            if (subProd) {
              for (const sg of (Array.isArray(subProd.choice_groups) ? subProd.choice_groups : []).flatMap(g => cleanGroups([g]))) {
                for (const so of sg.options) {
                  optionMap.set(`${g.name} › ${sg.name}: ${so.name}`, so.price);
                }
              }
            }
          }
        }
      }

      // Validate mandatory selections against the saved menu, not the browser's edit state.
      const selectedGroups = [...dishGroups, ...menuGroupsList];
      for (const g of menuGroupsList) {
        for (const o of g.options) {
          if (!extrasIn.includes(`${g.name}: ${o.name}`)) continue;
          const sub = prodByName.get(o.name);
          if (sub) selectedGroups.push(...(Array.isArray(sub.choice_groups) ? sub.choice_groups : []).flatMap(sg => cleanGroups([sg])).map(sg => ({ ...sg, name: `${g.name} › ${sg.name}` })));
        }
      }
      for (const g of selectedGroups) {
        const selected = extrasIn.filter(entry => g.options.some(o => entry === `${g.name}: ${o.name}`));
        if (new Set(selected).size !== selected.length || selected.length < g.min || selected.length > g.max) throw new Error(`Completa la scelta «${g.name}».`);
        if (selected.some(entry => g.options.some(o => entry === `${g.name}: ${o.name}` && ingredients.some(i => i.name.toLowerCase() === o.name.toLowerCase() && !i.available)))) throw new Error("Scelta non disponibile.");
      }

      let extraSum = 0;
      for (const entry of extrasIn) {
        if (entry.startsWith("🍱 ")) continue;
        if (optionMap.has(entry)) {
          extraSum += optionMap.get(entry)!;
        } else if (extraMap.has(entry)) {
          extraSum += extraMap.get(entry)!;
        }
      }
      extraSum = round2(extraSum);

      const base = basePrice(round2(Number(p.price) || 0), comboPrice, hasMenuPrice && asMenu);
      const unitPrice = round2(base + extraSum);
      const itemName = menuOn ? menuName(dish.name, p.combo_name ?? "") : p.name;

      const item: CartItem = {
        id: typeof r["id"] === "string" && r["id"] ? r["id"].slice(0, 64) : `item-${idx}`,
        productId: p.id,
        ...(menuOn && dish.id !== p.id ? { dishId: dish.id } : {}),
        name: itemName,
        price: unitPrice,
        qty,
        ...(extrasIn.length ? { extras: extrasIn } : {}),
        ...(removedIn.length ? { removed: removedIn } : {}),
        ...(isOffer && cleanSuggest(p.suggest).on ? { offer: true } : {}),
      };
      staged.push({
        item,
        ...(isOffer && cleanSuggest(p.suggest).on ? { offerProduct: p } : {}),
        extraSum,
      });
      continue;
    }

    // Piatto personalizzato «Crea il tuo»
    const rawName = typeof r["name"] === "string" ? r["name"].trim() : "";
    const cat = (categoryId ? catById.get(categoryId) : undefined)
      ?? categories.find((c) => c.custom_kind !== "none" && customTitleFor(c as never, "IT") === rawName);
    if (!cat || cat.custom_kind === "none") throw new Error("Articolo personalizzato non valido");

    const excluded = Array.isArray(cat.custom_excluded) ? (cat.custom_excluded as unknown[]).map(String) : [];
    const allowedIngs = customIngredients(
      (["dolce", "salato", "entrambi"].includes(cat.custom_kind) ? cat.custom_kind : "none") as "none" | "dolce" | "salato" | "entrambi",
      ingredients.map((g) => ({
        id: g.id, name: g.name, name_en: "", name_fr: "", name_es: "", name_de: "", name_ar: "",
        kind: g.kind === "dolce" ? "dolce" : "salato", group: g.grp ?? "", price: Number(g.price) || 0,
        stock_only: !!g.stock_only,
        available: !!g.available, position: 0, allergens: [], frozen: false,
      })),
      excluded,
    );
    const ingByName = new Map(allowedIngs.map((g) => [g.name.toLowerCase(), g]));
    let ingSum = 0;
    const validExtras: string[] = [];
    for (const ex of extrasIn) {
      const g = ingByName.get(ex.toLowerCase());
      if (g) {
        ingSum += g.price;
        validExtras.push(g.name);
      }
    }
    const unitPrice = round2((Number(cat.custom_price) || 0) + ingSum);
    staged.push({
      item: {
        id: typeof r["id"] === "string" && r["id"] ? r["id"].slice(0, 64) : `custom-${idx}`,
        categoryId: cat.id,
        name: customTitleFor(cat as never, "IT"),
        price: unitPrice,
        qty,
        ...(validExtras.length ? { extras: validExtras } : {}),
      },
      extraSum: 0,
    });
  }

  // Seconda passata: ricalcola il prezzo dei prodotti suggeriti sulla spesa del resto del carrello.
  const spent = round2(
    staged
      .filter((s) => !s.offerProduct && !s.item.gift)
      .reduce((acc, s) => acc + s.item.price * s.item.qty, 0),
  );

  const items = staged.map((s) => {
    if (!s.offerProduct) return s.item;
    const sug = cleanSuggest(s.offerProduct.suggest);
    const baseOffer = suggestPrice(round2(Number(s.offerProduct.price) || 0), sug, spent);
    return { ...s.item, price: round2(baseOffer + s.extraSum) };
  });

  if (!suggestionsFit(items, params.suggestionLimit ?? 0)) throw new Error('Hai superato il numero massimo di pezzi suggeriti per ordine');
  const subtotal = round2(items.reduce((acc, i) => acc + i.price * i.qty, 0));
  const disc = member ? discountFor(loyalty, member, subtotal) : { amount: 0 };
  const discount = round2(Math.min(subtotal, Math.max(0, disc.amount)));
  const total = round2(Math.max(0, subtotal - discount));

  return { items, subtotal, discount, total };
}