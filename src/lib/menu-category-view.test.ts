import { describe, expect, it } from "vitest";
import { filterCategoriesByName, productsForCategory } from "./menu-category-view";

const categories = [{ name: "Schiacciate" }, { name: "Burger" }, { name: "Caffè e dolci" }];

describe("filterCategoriesByName", () => {
  it("mostra tutte le categorie senza ricerca", () => {
    expect(filterCategoriesByName(categories, "  ")).toEqual(categories);
  });

  it("cerca per nome senza distinguere maiuscole e accenti", () => {
    expect(filterCategoriesByName(categories, "SCHIACCIATE")).toEqual([{ name: "Schiacciate" }]);
    expect(filterCategoriesByName(categories, "caffe")).toEqual([{ name: "Caffè e dolci" }]);
  });

  it("restituisce un elenco vuoto se nessuna categoria corrisponde", () => {
    expect(filterCategoriesByName(categories, "pizza")).toEqual([]);
  });
});

describe("productsForCategory", () => {
  it("mostra solo i piatti della categoria, nel loro ordine", () => {
    const products = [
      { id: "burger-1", category_id: "burger", position: 1 },
      { id: "schiacciata-2", category_id: "schiacciate", position: 2 },
      { id: "schiacciata-1", category_id: "schiacciate", position: 1 },
    ];

    expect(productsForCategory(products, "schiacciate").map((product) => product.id)).toEqual([
      "schiacciata-1",
      "schiacciata-2",
    ]);
  });

  it("restituisce un elenco vuoto per una categoria senza piatti", () => {
    expect(productsForCategory([], "vuota")).toEqual([]);
  });
});
