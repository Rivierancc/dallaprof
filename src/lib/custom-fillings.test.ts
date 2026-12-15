import { describe, expect, it } from "vitest";
import { fillingAllowed, fillingMatches } from "./custom-fillings";
import { customizeCustomCashLine } from "./cash-bank";
import { priceKioskOrder } from "./kiosk-pricing";
import { DEFAULT_LOYALTY } from "./loyalty";

describe("farciture Crea il tuo", () => {
  it("esclude ogni nome del gruppo Pane senza escludere carne o farciture", () => {
    for (const name of ["Pancarrè", "Pancarrè senza glutine", "Pane grigliato", "Pane hamburger", "Pane per hot dog", "Pane schiacciata", "Piadina", "Nuovo pane"]) {
      expect(fillingAllowed({ group: " Pane " })).toBe(false);
      expect(fillingAllowed({ grp: "PANE" })).toBe(false);
      expect(fillingMatches({ name }, name)).toBe(true);
    }
    expect(fillingAllowed({ group: "Carne" })).toBe(true);
    expect(fillingAllowed({ group: "Formaggi" })).toBe(true);
    expect(fillingAllowed({ stock_only: true })).toBe(false);
  });
  it("trova gli ingredienti per nome o gruppo senza accenti o spazi", () => {
    expect(fillingMatches({ name: "Crema di carciofi", group: "Salse" }, "cremadì carciofi")).toBe(true);
    expect(fillingMatches({ name: "Brie", group: "Formaggi" }, "FORMAGGI")).toBe(true);
    expect(fillingMatches({ name: "Brie", group: "Formaggi" }, "prosciutto")).toBe(false);
  });
  it("la Cassa rifiuta un pane inviato come farcitura", () => {
    expect(() => customizeCustomCashLine({ id: "line", productId: "", name: "Toast", price: 0, qty: 1, note: "", extras: ["Pancarrè"] },
      { id: "toast", name: "Toast", custom_kind: "salato", custom_price: 4, custom_title: "Crea il tuo toast", custom_excluded: [] },
      [{ id: "bread", name: "Pancarrè", group: "Pane", available: true, price: 4, kind: "salato" }])).toThrow("Ingrediente non disponibile");
  });
  it("il Totem non accetta né addebita pane come farcitura", () => {
    const result = priceKioskOrder({ rawItems: [{ id: "line", categoryId: "toast", name: "Crea il tuo toast", qty: 1, extras: ["Pancarrè", "Brie"] }], products: [],
      categories: [{ id: "toast", name: "Toast", custom_kind: "salato", custom_price: 4, custom_title: "Crea il tuo toast", custom_excluded: [] }],
      ingredients: [{ id: "bread", name: "Pancarrè", grp: "Pane", kind: "salato", available: true, price: 4 }, { id: "brie", name: "Brie", grp: "Formaggi", kind: "salato", available: true, price: 1 }],
      loyalty: DEFAULT_LOYALTY, member: null });
    expect(result.items[0]?.extras).toEqual(["Brie"]);
    expect(result.total).toBe(5);
  });
});