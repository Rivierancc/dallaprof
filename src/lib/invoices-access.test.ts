import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ staff: vi.fn(), db: vi.fn(), single: vi.fn() }));
vi.mock("@/lib/staff.server", () => ({ requireManager: mocks.staff }));
vi.mock("@/lib/venue.server", () => ({ venueAdmin: mocks.db }));
import { invoiceDb } from "./invoices.server";
beforeEach(() => {
  vi.resetAllMocks();
  mocks.staff.mockResolvedValue(undefined);
  mocks.db.mockResolvedValue({ from: () => ({ select: () => ({ single: mocks.single }) }) });
});
describe("permessi Riviera Fattura", () => {
  it("blocca gli accessi senza PIN prima di leggere documenti", async () => {
    mocks.staff.mockRejectedValue(new Error("PIN richiesto"));
    await expect(invoiceDb()).rejects.toThrow("PIN");
    expect(mocks.db).not.toHaveBeenCalled();
  });
  it("blocca anche il personale se il fornitore ha spento la funzione", async () => {
    mocks.single.mockResolvedValue({
      data: { invoice_mode: "off", status: "active", expires_at: null },
      error: null,
    });
    await expect(invoiceDb()).rejects.toThrow("non abilitata");
  });
  it("consente il modulo autonomo senza dipendere dalla cassa", async () => {
    mocks.single.mockResolvedValue({
      data: { invoice_mode: "standalone", status: "active", expires_at: null, invoice_profile: {} },
      error: null,
    });
    expect((await invoiceDb()).license.invoice_mode).toBe("standalone");
  });
});
