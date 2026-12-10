import { describe, expect, it } from "vitest";
import { cleanStockUse, stockUseQty, stockUseWith } from "./stock-use";

const bread = "ee286f69-453c-4028-8312-f7c6954d4003";

describe("consumo scorte dei piatti", () => {
  it("un toast normale scala 2 fette di pancarrè, un Plus 3", () => {
    expect(stockUseQty(stockUseWith([], bread, 2), bread)).toBe(2);
    expect(stockUseQty(stockUseWith([{ ingredient: bread, qty: 2 }], bread, 3), bread)).toBe(3);
  });

  it("portato a zero il piatto non scala più nulla", () => {
    expect(stockUseWith([{ ingredient: bread, qty: 2 }], bread, 0)).toEqual([]);
  });

  it("scarta quantità non valide e voci senza riferimento", () => {
    expect(cleanStockUse([{ ingredient: bread, qty: -1 }, { ingredient: "x", qty: 2 }, { ingredient: bread, qty: "3" }])).toEqual([{ ingredient: bread, qty: 3 }]);
  });
});
