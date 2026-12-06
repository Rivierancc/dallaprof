import { describe, expect, it } from "vitest";
import { DEVICE_ROLES, availableDeviceRoles, deviceRole, deviceTarget, installationPath, installEnvironment } from "./device-install";
import { buildWebManifest } from "./manifest";

describe("postazioni dedicate", () => {
  for (const [role, meta] of Object.entries(DEVICE_ROLES)) {
    it(`installa ${role} senza aprire un'altra postazione`, () => {
      const target = deviceTarget(`/iemme/installa/${role}`);
      expect(target).toBe(`/iemme${meta.path === "/" ? "" : meta.path}`);
      expect(buildWebManifest(target, "Iemme System").start_url).toBe(target);
    });
  }
  it("consente icone Cassa e Sala separate sullo stesso apparecchio", () => {
    const cash = buildWebManifest(deviceTarget("/iemme/installa/cassa"), "Iemme System");
    const sala = buildWebManifest(deviceTarget("/iemme/installa/sala"), "Iemme System");
    expect(cash.id).toBe("/iemme/cassa");
    expect(sala.id).toBe("/iemme/sala");
    expect(cash.id).not.toBe(sala.id);
  });
  it("non interpreta installa come un locale", () => { expect(deviceTarget("/installa/cassa")).toBe("/cassa"); });
  it("identifica l'icona Totem con il locale", () => { expect(buildWebManifest(deviceTarget("/iemme/installa/totem"), "Iemme System").name).toBe("Totem · Iemme System"); });
  it("non accetta ruoli arbitrari", () => { expect(deviceRole("__proto__")).toBeNull(); expect(deviceTarget("/iemme/installa/superadmin")).toBe("/iemme/installa/superadmin"); });
  it("mantiene il locale nei collegamenti inviati", () => { expect(installationPath("iemme", "cassa")).toBe("/iemme/installa/cassa"); });
  it("non propone la cassa se spenta", () => { expect(availableDeviceRoles({ mode: "both", cash_mode: "off", invoice_mode: "off" })).not.toContain("cassa"); });
  it("propone solo fatture per il modulo autonomo", () => { expect(availableDeviceRoles({ mode: "both", cash_mode: "standalone", invoice_mode: "standalone" })).toEqual(["fatture"]); });
  it("riconosce iPad con identificazione desktop", () => { expect(installEnvironment("Macintosh Safari", 5)).toBe("apple"); });
  it("indirizza i browser incorporati verso il browser del dispositivo", () => { expect(installEnvironment("Android wv")).toBe("embedded"); });
});