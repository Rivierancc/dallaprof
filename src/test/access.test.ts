import { describe, it, expect } from "vitest";
import { validatePinChange, canOpenCashBySlide, kitchenAccessDecision, validTrustedCashDevice, validTrustedKitchenDevice, validStaffVersion } from "@/lib/access";
import { canExitKiosk } from "@/lib/customer";

describe("Access code changes", () => {
  it("accepts numeric codes of 4 to 12 digits", () => {
    expect(() => validatePinChange("1234", "5678", "5678")).not.toThrow();
    expect(() => validatePinChange("1234", "123456789012", "123456789012")).not.toThrow();
    for (const next of ["123", "1234567890123", "abcd"]) expect(() => validatePinChange("1234", next, next)).toThrow();
  });
  it("requires matching confirmation", () => { expect(() => validatePinChange("1234", "5678", "5679")).toThrow(); });
  it("rejects unchanged codes", () => { expect(() => validatePinChange("1234", "1234", "1234")).toThrow(); });
  it("invalidates previous staff sessions after a PIN change", () => {
    expect(validStaffVersion({ unlocked: true }, "initial")).toBe(true);
    expect(validStaffVersion({ unlocked: true, version: "old" }, "new")).toBe(false);
    expect(validStaffVersion({ unlocked: true, version: "new" }, "new")).toBe(true);
    expect(validStaffVersion({ unlocked: false, version: "new" }, "new")).toBe(false);
  });
  it("accepts the new local exit code and rejects the old one", () => {
    expect(canExitKiosk("5678", "5678")).toBe(true);
    expect(canExitKiosk("1234", "5678")).toBe(false);
  });
  it("riconosce un dispositivo solo se ha inserito il PIN attualmente in vigore", () => {
    expect(validTrustedCashDevice({ trusted: true, version: "v1" }, "v1")).toBe(true);
    expect(validTrustedCashDevice({ trusted: true, version: "old" }, "new")).toBe(false);
    expect(validTrustedCashDevice({ version: "v1" }, "v1")).toBe(false);
    expect(validTrustedCashDevice({}, "initial")).toBe(false);
  });
  it("apre con lo scorrimento solo se acceso per il locale e su un dispositivo riconosciuto", () => {
    expect(canOpenCashBySlide(true, true)).toBe(true);
    expect(canOpenCashBySlide(true, false)).toBe(false);
    expect(canOpenCashBySlide(false, true)).toBe(false);
  });
});

describe("Tablet cucina ricordato", () => {
  it("apre solo la Cucina senza diventare accesso personale completo", () => {
    expect(kitchenAccessDecision({ fullAccess: false, deviceRemembered: true })).toEqual({
      unlocked: true,
      fullAccess: false,
      deviceRemembered: true,
    });
    expect(kitchenAccessDecision({ fullAccess: false, deviceRemembered: false }).unlocked).toBe(false);
    expect(kitchenAccessDecision({ fullAccess: true, deviceRemembered: false })).toEqual({
      unlocked: true,
      fullAccess: true,
      deviceRemembered: false,
    });
  });

  it("decade quando cambia la versione del PIN personale", () => {
    expect(validTrustedKitchenDevice({ trusted: true, version: "v1" }, "v1")).toBe(true);
    expect(validTrustedKitchenDevice({ trusted: true, version: "v1" }, "v2")).toBe(false);
    expect(validTrustedKitchenDevice({ trusted: false, version: "v1" }, "v1")).toBe(false);
  });
});
