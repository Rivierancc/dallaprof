import { describe, expect, it } from "vitest";
import { saverImageFit } from "./screensaver-image";

describe("saverImageFit", () => {
  it("foto orizzontale 16:9 grande: cover a tutto schermo", () => {
    expect(saverImageFit(1920, 1080)).toBe("cover");
    expect(saverImageFit(2400, 1350)).toBe("cover");
  });
  it("foto quadrata o verticale: contain intera, senza ritaglio", () => {
    expect(saverImageFit(1200, 1200)).toBe("contain");
    expect(saverImageFit(900, 1200)).toBe("contain");
  });
  it("foto 4:3 lontana da 16:9: contain intera", () => {
    expect(saverImageFit(1600, 1200)).toBe("contain");
  });
  it("foto orizzontale piccola: contain, non ingrandita oltre il naturale", () => {
    expect(saverImageFit(800, 450)).toBe("contain");
    expect(saverImageFit(1280, 720)).toBe("contain");
  });
  it("dimensioni ignote o non valide: contain prudente", () => {
    expect(saverImageFit(0, 0)).toBe("contain");
  });
});
