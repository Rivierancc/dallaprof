import { describe, expect, it } from "vitest";
import { buildWebManifest, manifestHrefFor, safeStartPath } from "./manifest";

describe("web app manifest per schermata", () => {
  it("apre Cassa Banco dal collegamento Cassa mantenendo il locale", () => {
    const manifest = buildWebManifest("/iemme/cassa", "Iemme System");
    expect(manifest.start_url).toBe("/iemme/cassa");
    expect(manifest.id).toBe("/iemme/cassa");
    expect(manifest.icons[0]?.src).toBe("/api/public/icon?v=iemme&section=cash&size=192");
  });
  it("imposta start_url su /cassa-banco per la Cassa Banco", () => {
    const m = buildWebManifest("/cassa-banco", "Dalla Prof");
    expect(m.start_url).toBe("/cassa-banco");
    expect(m.id).toBe("/cassa-banco");
    expect(m.scope).toBe("/");
    expect(m.short_name).toBe("Cassa Banco");
    expect(m.name).toBe("Cassa Banco · Dalla Prof");
    expect(m.display).toBe("standalone");
    expect(m.icons[0]?.src).toBe("/api/public/icon?v=dallaprof&section=cash&size=192");
  });

  it("mantiene la sigla locale per altri locali come /iemme/cassa-banco", () => {
    const m = buildWebManifest("/iemme/cassa-banco", "Iemme System");
    expect(m.start_url).toBe("/iemme/cassa-banco");
    expect(m.short_name).toBe("Cassa Banco");
    expect(m.icons[0]?.src).toBe("/api/public/icon?v=iemme&section=cash&size=192");
  });

  it("rifiuta percorsi non validi o esterni e ripiega su /", () => {
    expect(safeStartPath("//evil.example/cassa")).toBe("/");
    expect(safeStartPath("https://evil.example/cassa")).toBe("/");
    expect(safeStartPath("/../secret")).toBe("/");
    expect(manifestHrefFor("/cassa-banco", "Dalla Prof")).toBe(
      "/api/public/manifest?start=%2Fcassa-banco&name=Dalla+Prof",
    );
  });
});