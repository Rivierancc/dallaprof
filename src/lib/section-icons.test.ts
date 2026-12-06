import { describe, expect, it } from "vitest";
import { iconHrefFor, safeIconSection, sectionForPath } from "./section-icons";
import { buildWebManifest } from "./manifest";

describe("page and venue identity in icons", () => {
  it("keeps the venue for favicon, Apple icon and both manifest icons", () => {
    expect(iconHrefFor("/iemme/cucina")).toBe("/api/public/icon?v=iemme&section=kitchen&size=64");
    expect(iconHrefFor("/iemme/cucina", 180)).toBe("/api/public/icon?v=iemme&section=kitchen&size=180");
    const manifest = buildWebManifest("/iemme/cucina", "Iemme System");
    expect(manifest.icons.map(icon => icon.src)).toEqual([
      "/api/public/icon?v=iemme&section=kitchen&size=192",
      "/api/public/icon?v=iemme&section=kitchen&size=512",
    ]);
    expect(manifest.start_url).toBe("/iemme/cucina");
    expect(manifest.id).toBe("/iemme/cucina");
  });
  it("selects sections independently of venue and nested page", () => {
    expect(sectionForPath("/fatture")).toBe("invoices");
    expect(sectionForPath("/iemme/admin/")).toBe("admin");
    expect(sectionForPath("/iemme/ordine-confermato/123")).toBe("totem");
    expect(iconHrefFor("/menu")).toContain("v=dallaprof&section=menu");
  });
  it("never treats inherited properties or arbitrary inputs as sections", () => {
    expect(safeIconSection("__proto__")).toBe("totem");
    expect(safeIconSection("../../secret")).toBe("totem");
    expect(safeIconSection("invoices")).toBe("invoices");
  });
});