import { describe, expect, it } from "vitest";
import { bannerTextFor, cleanBannerTranslations } from "@/lib/banner-text";

const banner = { text: "Ciao! Fai il tuo ordine qui", text_tr: { EN: "Hi! Order here", FR: " Bonjour ! ", XX: "no", DE: "" }, text_tr_src: "Ciao! Fai il tuo ordine qui" };

describe("striscia di benvenuto del Totem nella lingua del cliente", () => {
  it("in italiano mostra sempre il testo scritto dal personale", () => {
    expect(bannerTextFor(banner, "IT")).toBe("Ciao! Fai il tuo ordine qui");
  });
  it("cambia con la lingua scelta dal cliente", () => {
    expect(bannerTextFor(banner, "EN")).toBe("Hi! Order here");
    expect(bannerTextFor(banner, "FR")).toBe("Bonjour !");
  });
  it("resta in italiano se quella lingua non è tradotta", () => {
    expect(bannerTextFor(banner, "DE")).toBe(banner.text);
    expect(bannerTextFor(banner, "AR")).toBe(banner.text);
    expect(bannerTextFor({ text: "Ciao" }, "EN")).toBe("Ciao");
  });
  it("non usa traduzioni di un testo italiano diverso da quello attuale", () => {
    expect(bannerTextFor({ ...banner, text: "Oggi chiusi alle 15" }, "EN")).toBe("Oggi chiusi alle 15");
  });
  it("scarta lingue sconosciute e valori non testuali", () => {
    expect(cleanBannerTranslations({ EN: "a", XX: "b", ES: 3 })).toEqual({ EN: "a" });
    expect(cleanBannerTranslations(null)).toEqual({});
  });
});
