import { describe, expect, it } from "vitest";
import { cleanMaxTablets, MAX_TABLETS_CEILING, tabletLimitError } from "@/lib/license";

describe("limite tablet camerieri per locale", () => {
  it("interpreta vuoto o null come illimitati", () => {
    expect(cleanMaxTablets(null)).toBeNull();
    expect(cleanMaxTablets(undefined)).toBeNull();
    expect(cleanMaxTablets("")).toBeNull();
    expect(cleanMaxTablets("abc")).toBeNull();
  });

  it("normalizza valori interi, negativi e oltre il tetto", () => {
    expect(cleanMaxTablets(0)).toBe(0);
    expect(cleanMaxTablets("3")).toBe(3);
    expect(cleanMaxTablets(2.9)).toBe(2);
    expect(cleanMaxTablets(-5)).toBe(0);
    expect(cleanMaxTablets(999)).toBe(MAX_TABLETS_CEILING);
  });

  it("consente sempre l'aggiunta quando il limite è illimitato", () => {
    expect(tabletLimitError(0, null)).toBeNull();
    expect(tabletLimitError(12, null)).toBeNull();
  });

  it("blocca quando il limite è 0 o raggiunto", () => {
    expect(tabletLimitError(0, 0)).toContain("Nessun tablet cameriere attivo");
    expect(tabletLimitError(1, 2)).toBeNull();
    expect(tabletLimitError(2, 2)).toContain("limite di 2 tablet camerieri attivabili");
    expect(tabletLimitError(3, 2)).toContain("limite di 2 tablet camerieri attivabili");
    expect(tabletLimitError(1, 1)).toContain("limite di 1 tablet cameriere attivabile");
  });
});