import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  sessions: {} as Record<string, Record<string, unknown>>,
  credentials: null as { pin_hash: string; version: string; manager_pin_hash: string | null; manager_version: string } | null,
}));

vi.mock("@tanstack/react-start/server", () => ({
  useSession: vi.fn(async (cfg: { name: string }) => ({
    data: state.sessions[cfg.name] ?? {},
    update: vi.fn(),
    clear: vi.fn(),
  })),
}));

vi.mock("@/lib/venue.server", () => ({
  currentSlug: () => "dallaprof",
  venueAdmin: vi.fn(async () => ({
    from: () => ({
      select: () => ({
        maybeSingle: async () => ({ data: state.credentials, error: null }),
      }),
    }),
  })),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { master_hash: null }, error: null }),
        }),
      }),
    }),
  },
}));

import { hashPin, managerStatus, matchesManagerPin, requireManager } from "@/lib/staff.server";

describe("Accesso Back Office senza codice Titolare separato", () => {
  beforeEach(() => {
    process.env["SESSION_SECRET"] = "test-secret-value-for-sessions-32chars";
    state.sessions = {};
    state.credentials = null;
  });

  it("consente l'accesso diretto al Back Office con sessione personale attiva se manager_pin_hash non è impostato", async () => {
    const pinHash = await hashPin("1234", "salt1");
    state.credentials = { pin_hash: pinHash, version: "v1", manager_pin_hash: null, manager_version: "mv1" };
    state.sessions["kitchen-gate-dallaprof"] = { unlocked: true, version: "v1" };

    expect(await managerStatus()).toEqual({ unlocked: true, configured: false });
    await expect(requireManager()).resolves.toBeUndefined();
    expect(await matchesManagerPin("1234", state.credentials)).toBe(true);
    expect(await matchesManagerPin("9999", state.credentials)).toBe(false);
  });

  it("rifiuta l'accesso senza sessione attiva anche se manager_pin_hash non è impostato", async () => {
    const pinHash = await hashPin("1234", "salt1");
    state.credentials = { pin_hash: pinHash, version: "v1", manager_pin_hash: null, manager_version: "mv1" };

    expect(await managerStatus()).toEqual({ unlocked: false, configured: false });
    await expect(requireManager()).rejects.toThrow("PIN del personale");
  });

  it("richiede il codice Titolare separato quando manager_pin_hash è configurato", async () => {
    const pinHash = await hashPin("1234", "salt1");
    const mgrHash = await hashPin("5678", "salt2");
    state.credentials = { pin_hash: pinHash, version: "v1", manager_pin_hash: mgrHash, manager_version: "mv1" };
    state.sessions["kitchen-gate-dallaprof"] = { unlocked: true, version: "v1" };

    expect(await managerStatus()).toEqual({ unlocked: false, configured: true });
    await expect(requireManager()).rejects.toThrow("codice Titolare");
    expect(await matchesManagerPin("1234", state.credentials)).toBe(false);
    expect(await matchesManagerPin("5678", state.credentials)).toBe(true);
  });
});