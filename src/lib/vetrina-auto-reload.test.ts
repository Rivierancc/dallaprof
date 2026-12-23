import { describe, expect, it } from "vitest";
import {
  isVetrinaNightlyDue,
  shouldReloadForVersion,
  vetrinaAssetFingerprint,
  vetrinaNightlyKey,
} from "./vetrina-auto-reload";

describe("ricaricamento automatico Vetrina", () => {
  it("estrae l'impronta dai nomi dei file JS/CSS, senza dominio né duplicati", () => {
    const html = `
      <script src="/assets/index-abc123.js"></script>
      <link href="https://suite.rivierancc.it/assets/styles-def456.css">
      <script src="/assets/index-abc123.js"></script>
      <img src="/foto/piatto.jpg">
    `;
    expect(vetrinaAssetFingerprint(html)).toBe("index-abc123.js|styles-def456.css");
    expect(vetrinaAssetFingerprint("<p>nessun file</p>")).toBe("");
  });

  it("ricarica solo se la versione online è diversa e non già tentata", () => {
    expect(shouldReloadForVersion("a.js", "b.js", null)).toBe(true);
    expect(shouldReloadForVersion("a.js", "a.js", null)).toBe(false);
    // Anti-loop: già ricaricato per questa versione, non ricaricare di nuovo.
    expect(shouldReloadForVersion("a.js", "b.js", "b.js")).toBe(false);
    expect(shouldReloadForVersion("", "b.js", null)).toBe(false);
    expect(shouldReloadForVersion("a.js", "", null)).toBe(false);
  });

  it("ricaricamento notturno una volta al giorno nella finestra delle 4:30", () => {
    const at = (h: number, m: number) => new Date(2026, 11, 24, h, m);
    expect(isVetrinaNightlyDue(at(4, 29), null)).toBe(false);
    expect(isVetrinaNightlyDue(at(4, 30), null)).toBe(true);
    expect(isVetrinaNightlyDue(at(4, 44), null)).toBe(true);
    expect(isVetrinaNightlyDue(at(4, 45), null)).toBe(false);
    expect(isVetrinaNightlyDue(at(12, 0), null)).toBe(false);
    expect(isVetrinaNightlyDue(at(4, 30), vetrinaNightlyKey(at(4, 30)))).toBe(false);
    expect(vetrinaNightlyKey(at(4, 30))).toBe("2026-12-24");
  });
});
