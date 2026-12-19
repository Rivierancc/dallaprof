import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), slug: "damario" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock("@/lib/venue", () => ({ browserSlug: () => mocks.slug, MAIN_VENUE: "dallaprof" }));

describe("Ricerca pubblica limitata al locale", () => {
  beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); mocks.slug = "damario"; });
  it("richiede solo la sigla esatta senza leggere l’elenco", async () => {
    mocks.rpc.mockResolvedValue({ data: "venue-mario", error: null });
    const { browserVenueId } = await import("@/lib/venue-client");
    expect(await browserVenueId()).toBe("venue-mario");
    expect(mocks.rpc).toHaveBeenCalledWith("public_venue_id", { p_slug: "damario" });
  });
  it("non apre un altro locale quando la sigla non esiste", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    const { browserVenueId } = await import("@/lib/venue-client");
    await expect(browserVenueId()).rejects.toThrow("Locale non trovato");
  });
  it("distingue un guasto dal locale assente e riprova senza conservare il fallimento", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: "unavailable" } });
    mocks.rpc.mockResolvedValueOnce({ data: "venue-mario", error: null });
    const { browserVenueId } = await import("@/lib/venue-client");
    await expect(browserVenueId()).rejects.toThrow("Collegamento al locale temporaneamente non disponibile");
    expect(await browserVenueId()).toBe("venue-mario");
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
  it("non conserva una richiesta di rete rifiutata", async () => {
    mocks.rpc.mockRejectedValueOnce(new Error("network failed"));
    mocks.rpc.mockResolvedValueOnce({ data: "venue-mario", error: null });
    const { browserVenueId } = await import("@/lib/venue-client");
    await expect(browserVenueId()).rejects.toThrow("network failed");
    expect(await browserVenueId()).toBe("venue-mario");
  });
});