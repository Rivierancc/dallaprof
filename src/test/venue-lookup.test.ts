import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => new Request("http://localhost/") }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.lookup }) }) }) },
}));

describe("ricerca locale sul server", () => {
  beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); });
  it("non dichiara inesistente un locale quando il servizio non risponde", async () => {
    mocks.lookup.mockResolvedValueOnce({ data: null, error: { message: "unavailable" } });
    mocks.lookup.mockResolvedValueOnce({ data: { id: "venue-1", name: "Locale" }, error: null });
    const { venueBySlug } = await import("@/lib/venue.server");
    await expect(venueBySlug("dallaprof")).rejects.toThrow("Collegamento al locale temporaneamente non disponibile");
    expect((await venueBySlug("dallaprof")).id).toBe("venue-1");
    expect(mocks.lookup).toHaveBeenCalledTimes(2);
  });
  it("mantiene il rifiuto quando il locale è realmente assente", async () => {
    mocks.lookup.mockResolvedValue({ data: null, error: null });
    const { venueBySlug } = await import("@/lib/venue.server");
    await expect(venueBySlug("inesistente")).rejects.toThrow("Locale non trovato");
  });
});