import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/customer";
import { presentationCopy, presentationPages, presentationTrials, presentationTourKey, presentationUrl, showPresentationReturn } from "@/lib/presentation";
import { stripSlug } from "@/lib/venue";

describe("Presentazione indipendente per locale", () => {
  it("offre solo la prova Totem per Solo Fast Food", () => {
    expect(presentationTrials("fast_food")).toEqual(["/"]);
  });
  it("offre solo la prova tablet per Solo Ristorante", () => {
    expect(presentationTrials("restaurant")).toEqual(["/sala"]);
  });
  it("offre entrambe le prove nella modalità combinata", () => {
    expect(presentationTrials("both")).toEqual(["/", "/sala"]);
  });
  it("aggiunge Prova Cassa Banco quando la cassa è affiancata e la mostra da sola in modalità autonoma", () => {
    expect(presentationTrials("both", "alongside")).toEqual(["/", "/sala", "/cassa-banco"]);
    expect(presentationTrials("fast_food", "standalone")).toEqual(["/cassa-banco"]);
  });
  it("condivide il locale corrente e non quello principale", () => {
    expect(presentationUrl("https://app.dallaprof.food", "damario")).toBe("https://app.dallaprof.food/damario/presentazione");
  });
  it("usa un link esplicito al locale principale se Admin è senza sigla", () => {
    expect(presentationUrl("https://app.dallaprof.food", null)).toBe("https://app.dallaprof.food/dallaprof/presentazione");
  });
  it("non interpreta la pagina presentazione come un nuovo locale", () => {
    expect(stripSlug("/presentazione")).toEqual({ slug: null, path: "/presentazione" });
    expect(stripSlug("/damario/presentazione")).toEqual({ slug: "damario", path: "/presentazione" });
  });
  it("non include le sezioni fast food in Solo Ristorante", () => {
    const paths = presentationPages("restaurant").map((page) => page.path);
    expect(paths).toContain("/sala");
    expect(paths).not.toContain("/");
    expect(paths).not.toContain("/display");
  });
  it("non include Sala in Solo Fast Food", () => {
    const paths = presentationPages("fast_food").map((page) => page.path);
    expect(paths).toContain("/");
    expect(paths).not.toContain("/sala");
  });
  it("non propone Cassa Banco e Back Office quando il modulo è spento", () => {
    const paths = presentationPages("both", "IT", "off").map(page => page.path);
    expect(paths).not.toContain("/cassa-banco");
    expect(paths).not.toContain("/back-office");
    expect(paths).toContain("/cassa");
  });
  it("propone Cassa Banco e Back Office e nasconde la vecchia Cassa quando il modulo è affiancato", () => {
    const pages = presentationPages("both", "IT", "alongside");
    expect(pages.find(page => page.path === "/cassa-banco")?.access).toBe("staff");
    expect(pages.find(page => page.path === "/back-office")?.access).toBe("staff");
    expect(pages.map(page => page.path)).not.toContain("/cassa");
  });
  it("propone Cassa Banco e Back Office e nasconde la vecchia Cassa in modalità autonoma", () => {
    for (const { code } of LANGUAGES) {
      const paths = presentationPages("fast_food", code, "standalone").map(page => page.path);
      expect(paths).toContain("/cassa-banco");
      expect(paths).toContain("/back-office");
      expect(paths).not.toContain("/cassa");
    }
  });
  it("include entrambe le esperienze in Fast Food + Ristorante", () => {
    const paths = presentationPages("both").map((page) => page.path);
    expect(paths).toContain("/");
    expect(paths).toContain("/sala");
  });
  it("indica il PIN personale per Cassa e Admin e il PIN del tablet per Sala", () => {
    const pages = presentationPages("both");
    expect(pages.find((page) => page.path === "/cassa")?.access).toBe("staff");
    expect(pages.find((page) => page.path === "/admin")?.access).toBe("staff");
    expect(pages.find((page) => page.path === "/sala")?.access).toBe("tablet");
  });
  it("mostra il pulsante di ritorno su ogni pagina dei locali demo ma non sulla presentazione o in superadmin", () => {
    expect(showPresentationReturn("/", "demo", false)).toBe(true);
    expect(showPresentationReturn("/cassa", "demo", false)).toBe(true);
    expect(showPresentationReturn("/menu-digitale", "demo", false)).toBe(true);
    expect(showPresentationReturn("/vetrina", "demo", false)).toBe(true);
    expect(showPresentationReturn("/presentazione", "demo", true)).toBe(false);
    expect(showPresentationReturn("/iemme/presentazione", "demo", true)).toBe(false);
    expect(showPresentationReturn("/superadmin", "demo", true)).toBe(false);
  });
  it("mostra il pulsante nei locali attivi solo se la visita è partita dalla presentazione", () => {
    expect(showPresentationReturn("/", "active", false)).toBe(false);
    expect(showPresentationReturn("/cassa", "active", false)).toBe(false);
    expect(showPresentationReturn("/", "active", true)).toBe(true);
    expect(showPresentationReturn("/cucina", "active", true)).toBe(true);
    expect(presentationTourKey("iemme")).toBe("presentation_tour:iemme");
    expect(presentationTourKey(null)).toBe("presentation_tour:dallaprof");
  });
  it("traduce presentazione, sezioni e pulsante di ritorno in tutte le 6 lingue", () => {
    for (const { code } of LANGUAGES) {
      const copy = presentationCopy(code);
      const pages = presentationPages("both", code);
      expect(copy.returnLabel.trim().length).toBeGreaterThan(0);
      expect(copy.subtitle.trim().length).toBeGreaterThan(0);
      expect(copy.ctaCash.trim().length).toBeGreaterThan(0);
      expect(copy.tourCash.trim().length).toBeGreaterThan(0);
      expect(pages).toHaveLength(13);
      for (const page of pages) {
        expect(page.name.trim().length).toBeGreaterThan(0);
        expect(page.description.trim().length).toBeGreaterThan(0);
      }
      if (code !== "IT") {
        expect(copy.returnLabel).not.toBe(presentationCopy("IT").returnLabel);
        expect(pages.find((p) => p.path === "/")?.name).not.toBe("Totem ordini");
      }
    }
  });
});