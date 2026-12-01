import { describe, expect, it } from "vitest";
import { cashWorkspaceKey, completedCashSlide, readCashWorkspace } from "./cash-workspace";

describe("cassa sul dispositivo", () => {
  it("richiede apertura al primo accesso e dopo la chiusura", () => {
    expect(readCashWorkspace(null)).toBe(false);
    expect(readCashWorkspace("closed")).toBe(false);
    expect(readCashWorkspace("invalid")).toBe(false);
  });
  it("mantiene la sessione aperta dopo la ricarica", () => {
    expect(readCashWorkspace("open")).toBe(true);
  });
  it("conferma solo dopo aver completato lo scorrimento", () => {
    expect(completedCashSlide(99)).toBe(false);
    expect(completedCashSlide(0)).toBe(false);
    expect(completedCashSlide(100)).toBe(true);
  });
  it("mantiene separati i locali sullo stesso dispositivo", () => {
    expect(cashWorkspaceKey("/damario/cassa")).toBe("cash-workspace:damario");
    expect(cashWorkspaceKey("/cassa")).toBe("cash-workspace:dallaprof");
  });
});