import { describe, expect, it } from "vitest";
import { dishInfo, searchKey } from "./allergens";

const lib = [
  { name: "Pancarrè", allergens: ["glutine"], frozen: true },
  { name: "Stracchino", allergens: ["latte"], frozen: false },
  { name: "Cuore caldo", allergens: ["glutine", "uova", "latte", "soia"], frozen: true },
];

describe("allergeni del piatto", () => {
  it("un toast prende glutine e gelo dal pancarrè citato nella descrizione", () => {
    const info = dishInfo(["Stracchino"], lib, "Pancarrè*, stracchino, prosciutto cotto");
    expect(info.allergens).toEqual(["glutine", "latte"]);
    expect(info.frozen).toBe(true);
  });

  it("scritto «Pan carrè» non si collega alla voce «Pancarrè»", () => {
    expect(dishInfo([], lib, "Pan carrè, prosciutto cotto").allergens).toEqual([]);
  });

  it("un prodotto venduto già pronto prende gli allergeni dalla voce con il suo stesso nome", () => {
    const info = dishInfo([], lib, "Tortino al cioccolato con panna montata", "Cuore caldo");
    expect(info.allergens).toEqual(["glutine", "uova", "soia", "latte"]);
    expect(info.frozen).toBe(true);
  });
});

describe("ricerca in Scorte", () => {
  it("trova il pancarrè anche senza accento o scritto staccato", () => {
    for (const q of ["pancarre", "Pan carrè", "PAN CARRE"]) expect(searchKey("Pancarrè").includes(searchKey(q))).toBe(true);
  });
});
