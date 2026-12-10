import { describe, expect, it } from "vitest";
import { cleanStockUse, gramsLabel, kgToGrams, packLoad, packsLeft, stockLow, stockMode, stockUseQty, stockUseWith } from "./stock-use";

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

  it("le patatine a peso scalano 260 g le grandi, 200 g le medie e 100 g nei panini", () => {
    const fries = "ec4af560-2d9a-4627-9654-ba6e82e4cf8d";
    expect(stockUseQty(stockUseWith([], fries, 260), fries)).toBe(260);
    expect(stockUseQty(stockUseWith([], fries, 200), fries)).toBe(200);
    expect(stockUseQty(stockUseWith([{ ingredient: bread, qty: 2 }], fries, 100), fries)).toBe(100);
  });

  it("4 confezioni da 2,5 kg fanno 10 kg di scorta", () => {
    expect(kgToGrams("2,5")).toBe(2500);
    expect(packLoad(4, 2500)).toBe(10000);
    expect(gramsLabel(10000)).toBe("10 kg");
    expect(packsLeft(7500, 2500)).toBe(3);
  });

  it("cambiando fornitore la confezione da 2 kg cambia il carico", () => {
    expect(packLoad(4, kgToGrams("2") ?? 0)).toBe(8000);
    expect(packLoad(4, 0)).toBe(0);
    expect(kgToGrams("abc")).toBeNull();
  });

  it("una voce a peso è da riordinare sotto la soglia in grammi", () => {
    expect(stockMode("peso")).toBe("peso");
    expect(stockMode("altro")).toBe("vista");
    expect(stockLow({ stock_mode: "peso", stock_qty: 2000, stock_min: 2500, stock_state: "ok" })).toBe(true);
    expect(stockLow({ stock_mode: "peso", stock_qty: 7500, stock_min: 2500, stock_state: "ok" })).toBe(false);
    expect(stockLow({ stock_mode: "vista", stock_qty: 0, stock_min: 0, stock_state: "ok" })).toBe(false);
  });
});
