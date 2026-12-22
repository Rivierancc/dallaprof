import { describe, expect, it } from "vitest";
import {
  CASH_TOTEM_BELL_COMPRESSOR, CASH_TOTEM_BELL_GAIN, CASH_TOTEM_BELL_MASTER_GAIN,
  CASH_TOTEM_BELL_NOTES, CASH_TOTEM_BELL_PARTIALS, cashTotemBellEnabled,
  freshTotemOrderIds,
} from "@/lib/cash-totem-bell";
import { KITCHEN_BELL_STRIKES } from "@/lib/kitchen-sound";

const totem = (id: string) => ({ id, source: "totem", kitchen_sent_at: null });

describe("campanello Cassa ordini Totem", () => {
  it("è attivo di default, spento solo con scelta esplicita salvata", () => {
    expect(cashTotemBellEnabled(null)).toBe(true);
    expect(cashTotemBellEnabled("on")).toBe(true);
    expect(cashTotemBellEnabled("off")).toBe(false);
  });

  it("non suona per gli ordini già presenti all'apertura", () => {
    expect(freshTotemOrderIds(new Set(), [totem("a"), totem("b")], false)).toEqual([]);
  });

  it("suona una sola volta per ogni nuovo ordine Totem in attesa", () => {
    const seen = new Set(["a"]);
    expect(freshTotemOrderIds(seen, [totem("a"), totem("b")], true)).toEqual(["b"]);
    seen.add("b");
    // Ricaricamento/riconnessione: lo stesso ordine non risuona.
    expect(freshTotemOrderIds(seen, [totem("a"), totem("b")], true)).toEqual([]);
    expect(freshTotemOrderIds(seen, [totem("b"), totem("c"), totem("d")], true)).toEqual(["c", "d"]);
  });

  it("ignora conti banco e ordini già mandati in cucina", () => {
    const tabs = [
      { id: "x", source: "banco", kitchen_sent_at: null },
      { id: "y", source: "totem", kitchen_sent_at: "2026-12-22T12:00:00Z" },
    ];
    expect(freshTotemOrderIds(new Set(), tabs, true)).toEqual([]);
  });

  it("è un ding-dong squillante ripetuto, diverso dal campanello Cucina", () => {
    // Due coppie discendenti, fondamentali sotto le tre raffiche della Cucina.
    expect(CASH_TOTEM_BELL_NOTES).toHaveLength(4);
    expect(CASH_TOTEM_BELL_NOTES[0][0]).toBeGreaterThan(CASH_TOTEM_BELL_NOTES[1][0]);
    expect(CASH_TOTEM_BELL_NOTES[2][0]).toBeGreaterThan(CASH_TOTEM_BELL_NOTES[3][0]);
    expect(Math.max(...CASH_TOTEM_BELL_NOTES.map(([f]) => f)))
      .toBeLessThan(Math.min(...KITCHEN_BELL_STRIKES.map(([f]) => f)));
    // Parziali metalliche acute e guadagno con limitatore: più squillante di prima.
    expect(Math.max(...CASH_TOTEM_BELL_PARTIALS.map(([r]) => r))).toBeGreaterThan(4);
    expect(CASH_TOTEM_BELL_GAIN).toBeGreaterThan(0.8);
    expect(CASH_TOTEM_BELL_MASTER_GAIN).toBeGreaterThan(1);
    expect(CASH_TOTEM_BELL_COMPRESSOR.ratio).toBeGreaterThan(8);
  });
});
