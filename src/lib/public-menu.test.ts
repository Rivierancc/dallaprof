import { describe, expect, it } from "vitest";
import { buildPublicMenu, isKitchenCategory, publicMenuEnabled, publicMenuOrigin, type PublicMenuCategoryRow, type PublicMenuProductRow } from "./public-menu";

const cat = (over: Partial<PublicMenuCategoryRow>): PublicMenuCategoryRow => ({
  id: "c1", slug: "schiacciate", name: "Schiacciate", image: "", position: 1,
  custom_kind: "none", custom_title: "", custom_title_en: "", custom_title_fr: "",
  custom_title_es: "", custom_title_de: "", custom_title_ar: "", name_tr: {}, ...over,
});
const prod = (over: Partial<PublicMenuProductRow>): PublicMenuProductRow => ({
  id: "p1", category_id: "c1", name: "Schiacciata Foscolo", image: "https://foto/x.jpg", position: 1,
  sold_out: false, is_featured: false, badge_on: false, badge_text: "",
  description: "Brie, funghi, speck", description_en: "", description_fr: "", description_es: "",
  description_de: "", description_ar: "", food_tags: [], ...over,
});

describe("menu pubblico del sito", () => {
  it("tiene solo la cucina: fuori caffetteria, bevande e birre/vini", () => {
    expect(isKitchenCategory({ name: "Schiacciate" })).toBe(true);
    expect(isKitchenCategory({ name: "Yogurt e Beshake" })).toBe(true);
    expect(isKitchenCategory({ name: "Yogurt soft e crema caffè" })).toBe(true);
    expect(isKitchenCategory({ name: "Caffetteria" })).toBe(false);
    expect(isKitchenCategory({ name: "Bevande" })).toBe(false);
    expect(isKitchenCategory({ name: "Birre, vini e aperitivi" })).toBe(false);
  });

  it("nasconde esauriti e solo-cassa, senza prezzi né campi interni", () => {
    const menu = buildPublicMenu("dallaprof", [
      cat({}),
      cat({ id: "c2", slug: "bevande", name: "Bevande", position: 2 }),
    ], [
      prod({}),
      prod({ id: "p2", name: "Esaurito", sold_out: true, position: 2 }),
      prod({ id: "p3", name: "Solo cassa", cash_only: true, position: 3 }),
      prod({ id: "p4", category_id: "c2", name: "Coca-Cola" }),
    ], new Date("2026-12-23T14:00:00Z"));
    expect(menu.categories).toHaveLength(1);
    expect(menu.categories[0]!.products.map((p) => p.name)).toEqual(["Schiacciata Foscolo"]);
    const json = JSON.stringify(menu);
    expect(json).not.toMatch(/price|prezzo|€|sold_out|cash_only|recipe|stock/i);
  });

  it("categoria vuota esce, «Crea il tuo» resta senza prezzo", () => {
    const menu = buildPublicMenu("dallaprof", [
      cat({ id: "c9", slug: "vuota", name: "Vuota" }),
      cat({ id: "c8", slug: "crepe", name: "Crêpe", custom_kind: "dolce", custom_title: "Crea la tua crêpe" }),
    ], []);
    expect(menu.categories.map((c) => c.name)).toEqual(["Crêpe"]);
    expect(menu.categories[0]!.custom_title).toBe("Crea la tua crêpe");
  });

  it("opt-in per locale: spento di default, attivo solo Dalla Prof", () => {
    expect(publicMenuEnabled("dallaprof", null)).toBe(true);
    expect(publicMenuEnabled("iemme", null)).toBe(false);
    expect(publicMenuEnabled("nuovo-locale", {})).toBe(false);
    expect(publicMenuEnabled("iemme", { public_menu_site: true })).toBe(true);
    expect(publicMenuEnabled("dallaprof", { public_menu_site: false })).toBe(false);
  });

  it("CORS solo per dallaprof.food", () => {
    expect(publicMenuOrigin("https://dallaprof.food")).toBe("https://dallaprof.food");
    expect(publicMenuOrigin("https://www.dallaprof.food")).toBe("https://www.dallaprof.food");
    expect(publicMenuOrigin("https://altro.example")).toBeNull();
    expect(publicMenuOrigin(null)).toBeNull();
  });
});
