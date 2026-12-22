import { describe, expect, it } from "vitest";
import { KITCHEN_BELL_GAIN, KITCHEN_BELL_NOTES, kitchenSoundEnabled } from "@/lib/kitchen-sound";

describe("campanello Cucina", () => {
  it("è attivo di default senza una scelta salvata", () => {
    expect(kitchenSoundEnabled(null)).toBe(true);
    expect(kitchenSoundEnabled(undefined)).toBe(true);
    expect(kitchenSoundEnabled("on")).toBe(true);
  });

  it("rispetta solo lo spegnimento esplicito salvato sul dispositivo", () => {
    expect(kitchenSoundEnabled("off")).toBe(false);
  });

  it("suona due volte, più forte e più acuto di prima", () => {
    expect(KITCHEN_BELL_NOTES).toHaveLength(6);
    expect(Math.min(...KITCHEN_BELL_NOTES.map(([f]) => f))).toBeGreaterThan(880);
    expect(KITCHEN_BELL_GAIN).toBeGreaterThan(0.4);
    const last = KITCHEN_BELL_NOTES[KITCHEN_BELL_NOTES.length - 1];
    expect(last[1] + last[2]).toBeLessThan(2);
  });
});
