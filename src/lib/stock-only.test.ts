import { describe, expect, it } from "vitest";
import { customIngredients, type Ingredient } from "./menu";
import { deliveryDishName } from "./stock-use";

const item = (id: string, name: string, extra: Partial<Ingredient> = {}): Ingredient => ({
  id, name, name_en: "", name_fr: "", name_es: "", name_de: "", name_ar: "", kind: "salato", group: "", price: 0, available: true, position: 0, allergens: [], frozen: false, ...extra,
});

describe("voci solo di magazzino", () => {
  it("bibite e cialde contate in Scorte non si possono scegliere in un «Crea il tuo»", () => {
    const lib = [item("a", "Stracchino"), item("b", "Coca cola", { stock_only: true }), item("c", "Cialda caffè", { stock_only: true, kind: "dolce" })];
    expect(customIngredients("salato", lib).map((g) => g.name)).toEqual(["Stracchino"]);
    expect(customIngredients("entrambi", lib).map((g) => g.name)).toEqual(["Stracchino"]);
  });

  it("nel cassetto di una voce il prodotto delle consegne porta il nome della piattaforma", () => {
    expect(deliveryDishName("Coca-Cola 33cl", "deliveroo")).toBe("Coca-Cola 33cl · Deliveroo");
    expect(deliveryDishName("Bubble Tea Fragola", "justeat")).toBe("Bubble Tea Fragola · Just Eat");
  });
});
