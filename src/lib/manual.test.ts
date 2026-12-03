import { describe, expect, it } from "vitest";
import { manualFor, manualAsText } from "./manual";
import { availableGuides, selectedGuide } from "./manual-guides";

const ids = (m?: Parameters<typeof manualFor>[0]) => manualFor(m).map((s) => s.id);

describe("manuale per modalità", () => {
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
