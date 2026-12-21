import { describe, expect, it } from "vitest";
import { MANUAL_UPDATED, manualFor, manualAsText } from "./manual";
import { availableGuides, selectedGuide } from "./manual-guides";
import { superManual } from "./superadmin-manual.server";

const ids = (m?: Parameters<typeof manualFor>[0]) => manualFor(m).map((s) => s.id);

describe("manuale per modalità", () => {
  it("riporta la nuova veste chiara del Super Admin e la data di aggiornamento", () => {
    expect(MANUAL_UPDATED).toBe("21 dicembre 2026");
    const text = manualAsText();
    expect(text).toContain("Super Admin");
    expect(text).toContain("sfondo grigio-verde chiaro");
    expect(text).toContain("21 dicembre 2026");
    const supplierManual = superManual();
    expect(supplierManual.updated).toBe(MANUAL_UPDATED);
    expect(
      supplierManual.chapters[0]?.sections
        .flatMap((section) => section.entries)
        .some((entry) => entry.title === "Aspetto chiaro dell'area Super Admin"),
    ).toBe(true);
  });
  it("descrive la veste chiara della Sala e i colori degli stati dei tavoli", () => {
    const sala = manualFor("restaurant")
      .find((section) => section.id === "ristorante")
      ?.entries.find((entry) => entry.title === "Sala camerieri: tavoli e comande");
    expect(MANUAL_UPDATED).toBe("21 dicembre 2026");
    expect(sala?.steps.join(" ")).toContain("grafica chiara a tessere della Cassa");
    expect(sala?.steps.join(" ")).toContain("pronti da servire arancioni");
  });
  it("documenta il numero unico giornaliero senza mostrarlo nella guida ristorante", () => {
    const uniqueNumber = manualFor("fast_food").find((section) => section.id === "numero-unico");
    expect(uniqueNumber?.title).toContain("Numero unico giornaliero");
    expect(uniqueNumber?.entries[0]?.steps.join(" ")).toContain(
      "condiviso tra totem, banco e delivery",
    );
    expect(uniqueNumber?.entries[0]?.steps.join(" ")).toContain("fino a 9999");
    expect(ids("restaurant")).not.toContain("numero-unico");
  });
  it("descrive la veste chiara delle tre pagine senza cambiare la descrizione del Totem", () => {
    const text = manualAsText();
    expect(text).toContain("MANUALE, RUBRICA CLIENTI E CERCA PIATTI");
    expect(text).toContain("sfondo grigio-verde chiaro");
    expect(text).toContain(
      "La grafica del Totem e la descrizione del Totem in questo manuale restano invariate.",
    );
    expect(text).toContain(
      "Sul totem la descrizione resta nella tessera chiusa sotto il nome come prima",
    );
  });
  it("solo ristorante non mostra totem, chiosco e tabellone", () => {
    expect(ids("restaurant")).not.toContain("totem");
    expect(ids("restaurant")).not.toContain("chiosco");
    expect(ids("restaurant")).not.toContain("display");
    expect(ids("restaurant")).toContain("ristorante");
  });
  it("solo fast food non mostra la sala", () => {
    expect(ids("fast_food")).not.toContain("ristorante");
    expect(ids("fast_food")).toContain("totem");
  });
  it("fast food + ristorante mostra tutto", () => {
    expect(ids("both")).toEqual(expect.arrayContaining(["totem", "ristorante"]));
  });
  it("offre due guide separate solo nella modalità combinata", () => {
    expect(availableGuides("both")).toEqual(["fast_food", "restaurant"]);
    expect(availableGuides("restaurant")).toEqual(["restaurant"]);
    expect(availableGuides("fast_food")).toEqual(["fast_food"]);
  });
  it("rispetta la guida scelta e non apre un modulo non attivo", () => {
    expect(selectedGuide("both", "restaurant")).toBe("restaurant");
    expect(selectedGuide("both", "fast_food")).toBe("fast_food");
    expect(selectedGuide("restaurant", "fast_food")).toBe("restaurant");
    expect(selectedGuide("fast_food", "restaurant")).toBe("fast_food");
  });
  it("esporta solo le sezioni della guida selezionata", () => {
    for (const guide of availableGuides("both")) {
      const sections = manualFor(guide);
      const exported = manualAsText(guide);
      expect(sections.every((section) => !section.only || section.only === guide)).toBe(true);
      expect(sections.flatMap((section) => section.entries).every((entry) => !entry.only || entry.only === guide)).toBe(true);
      for (const section of manualFor(guide === "restaurant" ? "fast_food" : "restaurant").filter((section) => section.only)) {
        expect(exported).not.toContain(section.title.toUpperCase());
      }
    }
  });
});
