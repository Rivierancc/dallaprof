import { describe, expect, it } from "vitest";
import { presentationPages, presentationUrl } from "@/lib/presentation";
import { stripSlug } from "@/lib/venue";

describe("Presentazione indipendente per locale", () => {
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
});