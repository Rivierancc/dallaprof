import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), session: vi.fn(), hashPin: vi.fn(), master: "test-salt:test-hash-for-master" }));
vi.mock("@tanstack/react-start", () => ({
  createServerOnlyFn: (fn: unknown) => fn,
  createServerFn: () => {
    let validate = (data: unknown): unknown => data;
    const builder = {
      inputValidator: (fn: (data: unknown) => unknown) => { validate = fn; return builder; },
      handler: (fn: (args: { data: unknown }) => unknown) => (args: { data?: unknown } = {}) => fn({ data: validate(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ useSession: mocks.session }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { master_hash: mocks.master } }) }) }) }),
} }));
vi.mock("@/lib/staff.server", () => ({ staffSessionConfig: () => ({}), hashPin: mocks.hashPin }));
import { deleteVenue } from "@/lib/license.functions";

describe("Eliminazione protetta del locale", () => {
  const data = { venueId: "12345678-1234-1234-1234-123456789012", confirmationName: "Da Mario", password: "test-password" };
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.session.mockResolvedValue({ data: { master: mocks.master.slice(-16) } });
    mocks.hashPin.mockResolvedValue(mocks.master);
    mocks.rpc.mockResolvedValue({ data: true, error: null });
  });
  it("richiede una sessione Master valida anche conoscendo la password", async () => {
    mocks.session.mockResolvedValue({ data: {} });
    await expect(deleteVenue({ data })).rejects.toThrow("Accesso scaduto");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rifiuta una password Master errata senza cancellare", async () => {
    mocks.hashPin.mockResolvedValue("wrong");
    await expect(deleteVenue({ data })).rejects.toThrow("Password Master errata");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("passa solo il locale e la conferma alla cancellazione atomica, mai la password", async () => {
    expect(await deleteVenue({ data })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith("delete_venue_safely", { p_venue_id: data.venueId, p_confirmation_name: "Da Mario" });
  });
  it("non dichiara successo se il nome non corrisponde", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "Scrivi esattamente il nome del locale per confermare" } });
    await expect(deleteVenue({ data })).rejects.toThrow("Scrivi esattamente");
  });
  it("mantiene il blocco del locale principale", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "Il locale principale custodisce l’accesso Super Admin e non può essere eliminato" } });
    await expect(deleteVenue({ data: { ...data, venueId: "00000000-0000-0000-0000-000000000001" } })).rejects.toThrow("non può essere eliminato");
  });
  it("richiede nome e password per la doppia conferma", () => {
    expect(() => deleteVenue({ data: { ...data, confirmationName: "" } })).toThrow("Inserisci il nome");
    expect(() => deleteVenue({ data: { ...data, password: "" } })).toThrow("password Master");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});