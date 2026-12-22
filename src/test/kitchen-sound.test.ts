import { describe, expect, it } from "vitest";
import {
  KITCHEN_BELL_COMPRESSOR,
  KITCHEN_BELL_DETUNE_LEVEL,
  KITCHEN_BELL_DETUNE_RATIO,
  KITCHEN_BELL_GAIN,
  KITCHEN_BELL_MASTER_GAIN,
  KITCHEN_BELL_PARTIALS,
  KITCHEN_BELL_STRIKES,
  kitchenSoundEnabled,
} from "@/lib/kitchen-sound";
import { CASH_TOTEM_BELL_NOTES } from "@/lib/cash-totem-bell";

describe("campanello Cucina", () => {
  it("è attivo di default senza una scelta salvata", () => {
    expect(kitchenSoundEnabled(null)).toBe(true);
    expect(kitchenSoundEnabled(undefined)).toBe(true);
    expect(kitchenSoundEnabled("on")).toBe(true);
  });

  it("rispetta solo lo spegnimento esplicito salvato sul dispositivo", () => {
    expect(kitchenSoundEnabled("off")).toBe(false);
  });

  it("è un campanello metallico squillante in tre raffiche", () => {
    expect(KITCHEN_BELL_STRIKES).toHaveLength(9);
    // Fondamentali molto più acute della versione precedente (1046–1568 Hz)
    // e nettamente sopra il ding-dong della Cassa (587–784 Hz).
    expect(Math.min(...KITCHEN_BELL_STRIKES.map(([f]) => f))).toBeGreaterThanOrEqual(1760);
    expect(Math.min(...KITCHEN_BELL_STRIKES.map(([f]) => f))).toBeGreaterThan(
      Math.max(...CASH_TOTEM_BELL_NOTES.map(([f]) => f)) * 2,
    );
    const last = KITCHEN_BELL_STRIKES[KITCHEN_BELL_STRIKES.length - 1];
    expect(last[1] + last[2]).toBeGreaterThan(2.4);
    expect(last[1] + last[2]).toBeLessThan(2.8);
  });

  it("usa parziali inarmoniche acute senza sommare oltre il picco controllato", () => {
    expect(KITCHEN_BELL_PARTIALS.map(([ratio]) => ratio)).toEqual([1, 2.02, 2.94, 4.2]);
    const highest = Math.max(...KITCHEN_BELL_STRIKES.map(([f]) => f)) * 4.2;
    expect(highest).toBeGreaterThan(9000);
    expect(highest).toBeLessThan(11000);
    const levelSum = KITCHEN_BELL_PARTIALS.reduce((sum, [, level]) => sum + level, 0)
      + KITCHEN_BELL_DETUNE_LEVEL;
    expect(levelSum).toBeLessThanOrEqual(1.2);
    expect(KITCHEN_BELL_DETUNE_RATIO).toBeGreaterThan(1);
    expect(KITCHEN_BELL_DETUNE_RATIO).toBeLessThan(1.01);
  });

  it("spinge il volume medio con guadagno principale e limitatore", () => {
    expect(KITCHEN_BELL_GAIN).toBeGreaterThan(0.9);
    expect(KITCHEN_BELL_MASTER_GAIN).toBeGreaterThan(1.5);
    expect(KITCHEN_BELL_COMPRESSOR.threshold).toBe(-12);
    expect(KITCHEN_BELL_COMPRESSOR.ratio).toBeGreaterThanOrEqual(12);
    expect(KITCHEN_BELL_COMPRESSOR.attack).toBeLessThanOrEqual(0.005);
  });
});
