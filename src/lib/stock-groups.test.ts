import { describe, expect, it } from "vitest";
import { closedStockGroups, sortStockGroups } from "./stock-groups";

describe("ordine delle categorie in Scorte", () => {
  it("mette le bevande in fondo, dopo la cucina in ordine alfabetico", () => {
    expect(sortStockGroups(["Bevande", "Pane", "Caffetteria", "Altro", "Bubble tea", "Verdure", "Carne"]))
      .toEqual(["Altro", "Carne", "Pane", "Verdure", "Bevande", "Bubble tea", "Caffetteria"]);
  });
  it("tratta da bevande anche birre e vini, senza confondere la cucina", () => {
    expect(sortStockGroups(["Birre - Vini - Aperitivi", "Verdure", "Salumi"])).toEqual(["Salumi", "Verdure", "Birre - Vini - Aperitivi"]);
  });
  it("non ripete una categoria", () => {
    expect(sortStockGroups(["Pane", "Pane", "Bevande"])).toEqual(["Pane", "Bevande"]);
  });
});

describe("categorie chiuse ricordate sul dispositivo", () => {
  it("legge l'elenco salvato", () => { expect(closedStockGroups('["Pane","Bevande"]')).toEqual(["Pane", "Bevande"]); });
  it("ignora dati mancanti o rovinati", () => {
    expect(closedStockGroups(null)).toEqual([]);
    expect(closedStockGroups("{oops")).toEqual([]);
    expect(closedStockGroups('{"a":1}')).toEqual([]);
    expect(closedStockGroups('["Pane",3,""]')).toEqual(["Pane"]);
  });
});
