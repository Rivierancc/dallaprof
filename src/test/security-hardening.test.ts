import { describe, expect, it } from "vitest";
import { priceKioskOrder, type PricingCategoryRow, type PricingIngredientRow, type PricingProductRow } from "@/lib/kiosk-pricing";
import { DEFAULT_LOYALTY } from "@/lib/loyalty";

const products: PricingProductRow[] = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    name: "Panino Classico",
    price: 8.5,
    sold_out: false,
    extras: [{ name: "Bacon", price: 1.5 }],
    choice_groups: [],
    combo_items: [],
    combo_price: null,
    combo_name: "",
    combo_alts: [],
    combo_groups: [],
    combo_extras: [],
    suggest: { on: false, price: null, min: 0 },
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    name: "Bibita",
    price: 3,
    sold_out: false,
    extras: [],
    choice_groups: [],
    combo_items: [],
    combo_price: null,
    combo_name: "",
    combo_alts: [],
    combo_groups: [],
    combo_extras: [],
    suggest: { on: true, price: 1, min: 10 },
  },
];

const categories: PricingCategoryRow[] = [
  {
    id: "33333333-3333-3333-3333-333333333333",
    name: "Focacce",
    custom_kind: "salato",
    custom_price: 5,
    custom_title: "Crea la tua focaccia",
    custom_excluded: [],
  },
];

const ingredients: PricingIngredientRow[] = [
  { id: "44444444-4444-4444-4444-444444444444", name: "Prosciutto", kind: "salato", price: 2, available: true },
];

describe("Prezzi sicuri ordine totem", () => {
  it("ignora prezzi e sconti manipolati dal client e ricalcola dal menu", () => {
    const res = priceKioskOrder({
      rawItems: [
        {
          id: "line-1",
          productId: products[0]!.id,
          name: "Panino Classico",
          price: 0.01,
          qty: 2,
          extras: ["Bacon"],
        },
      ],
      products,
      categories,
      ingredients,
      loyalty: { ...DEFAULT_LOYALTY, on: true, birthday_pct: 20 },
      member: null,
    });
    expect(res.items[0]?.price).toBe(10);
    expect(res.subtotal).toBe(20);
    expect(res.discount).toBe(0);
    expect(res.total).toBe(20);
  });

  it("rifiuta omaggi di compleanno non autorizzati per il cliente", () => {
    expect(() =>
      priceKioskOrder({
        rawItems: [{ id: "g1", productId: products[1]!.id, name: "OMAGGIO", price: 0, qty: 1, gift: true }],
        products,
        categories,
        ingredients,
        loyalty: { ...DEFAULT_LOYALTY, on: true },
        member: { firstOrder: false, birthday: false, allowedGiftIds: [] },
      }),
    ).toThrow("Omaggio non valido");
  });

  it("ricalcola il prezzo dei piatti personalizzati e dei prodotti suggeriti", () => {
    const res = priceKioskOrder({
      rawItems: [
        { id: "c1", categoryId: categories[0]!.id, name: "Crea la tua focaccia", price: 0, qty: 2, extras: ["Prosciutto"] },
        { id: "o1", productId: products[1]!.id, name: "Bibita", price: 0, qty: 1, offer: true },
      ],
      products,
      categories,
      ingredients,
      loyalty: DEFAULT_LOYALTY,
      member: null,
    });
    expect(res.items[0]?.price).toBe(7);
    expect(res.items[1]?.price).toBe(1);
    expect(res.total).toBe(15);
  });
});