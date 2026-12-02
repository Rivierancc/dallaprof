import { readFileSync } from "node:fs";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { cleanExtras, cleanGroups, groupsValid } from "@/lib/options";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  session: vi.fn(),
  master: "test-master-hash-1234567890123456",
}));
vi.mock("@tanstack/react-start", () => ({
  createServerOnlyFn: (fn: unknown) => fn,
  createServerFn: () => {
    let validate = (data: unknown): unknown => data;
    const builder = {
      inputValidator: (fn: (data: unknown) => unknown) => { validate = fn; return builder; },
      handler: (fn: (args: { data: unknown }) => unknown) =>
        (args: { data?: unknown } = {}) => fn({ data: validate(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ useSession: mocks.session }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: mocks.rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { master_hash: mocks.master } }) }) }) }),
  },
}));
vi.mock("@/lib/staff.server", () => ({
  staffSessionConfig: () => ({}),
  hashPin: async () => "hashed-test-pin",
}));
import { createVenue } from "@/lib/license.functions";

type StarterProduct = { category: string; name: string; price: number; ingredients: string[]; extras?: unknown; choice_groups?: unknown };
type StarterCategory = { slug: string; name: string };
const sql = readFileSync("drizzle/migrations/0048_venue_starter_menu.sql", "utf8");
const blocks = [...sql.matchAll(/\$json\$([\s\S]*?)\$json\$/g)];
const categories = JSON.parse(blocks[0]?.[1] ?? "[]") as StarterCategory[];
const products = JSON.parse(blocks[1]?.[1] ?? "[]") as StarterProduct[];

describe("Menu iniziale concordato", () => {
  it("contiene 21 piatti in 6 categorie, incluse pasta, antipasti, secondi, pizze e hamburger", () => {
    expect(categories.map((c) => c.name)).toEqual(["Antipasti", "Primi piatti", "Secondi piatti", "Pizze", "Hamburger & Panini", "Bevande & Caffetteria"]);
    expect(products).toHaveLength(21);
    expect(categories.map((c) => products.filter((p) => p.category === c.slug).length)).toEqual([3, 4, 3, 4, 3, 4]);
  });
  it("mantiene i prezzi approvati per tutti i 21 piatti", () => {
    expect(products.map((p) => p.price)).toEqual([12, 5, 6, 10, 9.5, 8, 9, 16, 11, 15, 6, 7.5, 8.5, 4, 7, 8.5, 7.5, 1.5, 3, 4.5, 1.2]);
  });
  it("acqua e bibita richiedono una scelta senza sovrapprezzo", () => {
    for (const name of ["Acqua Naturale o Frizzante 50cl", "Bibita in lattina"]) {
      const groups = cleanGroups(products.find((p) => p.name === name)?.choice_groups);
      const group = groups[0];
      expect(group).toBeDefined();
      if (!group) throw new Error("Gruppo mancante");
      expect(groupsValid(groups, {})).toBe(false);
      expect(group.options.map((o) => o.price)).toEqual([0, 0]);
      const option = group.options[0];
      if (!option) throw new Error("Opzione mancante");
      expect(groupsValid(groups, { [group.name]: [option.name] })).toBe(true);
    }
  });
  it("i burger consentono extra a pagamento", () => {
    const classic = products.find((p) => p.name === "Classic Burger");
    expect(cleanExtras(classic?.extras)).toEqual([{ name: "Cheddar", price: 1 }, { name: "Bacon", price: 1.5 }, { name: "Cipolla caramellata", price: 1 }]);
    expect(classic?.ingredients).toContain("Pomodoro");
  });
  it("include traduzioni EN, FR, ES, DE e AR per categorie, descrizioni e ingredienti nella migrazione 0052", () => {
    const trSql = readFileSync("drizzle/migrations/0052_starter_menu_translations.sql", "utf8");
    const trBlocks = [...trSql.matchAll(/\$json\$([\s\S]*?)\$json\$/g)];
    const trCats = JSON.parse(trBlocks[0]?.[1] ?? "[]") as { slug: string; name_tr?: Record<string, string> }[];
    const trProds = JSON.parse(trBlocks[1]?.[1] ?? "[]") as { name: string; ingredients: string[]; extras?: { name: string }[]; description_en?: string; description_fr?: string; description_es?: string; description_de?: string; description_ar?: string }[];
    const trIngs = JSON.parse(trBlocks[2]?.[1] ?? "{}") as Record<string, Record<string, string>>;
    expect(trCats).toHaveLength(6);
    for (const c of trCats) {
      for (const lang of ["EN", "FR", "ES", "DE", "AR"]) expect(c.name_tr?.[lang]?.trim().length).toBeGreaterThan(0);
    }
    expect(trProds).toHaveLength(21);
    for (const p of trProds) {
      expect(p.description_en?.trim().length).toBeGreaterThan(0);
      expect(p.description_fr?.trim().length).toBeGreaterThan(0);
      expect(p.description_es?.trim().length).toBeGreaterThan(0);
      expect(p.description_de?.trim().length).toBeGreaterThan(0);
      expect(p.description_ar?.trim().length).toBeGreaterThan(0);
      for (const ing of [...p.ingredients, ...(p.extras?.map((e) => e.name) ?? [])]) {
        for (const lang of ["EN", "FR", "ES", "DE", "AR"]) expect(trIngs[ing]?.[lang]?.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("Creazione autorizzata dei locali", () => {
  const data = { name: "Locale di prova", slug: "locale-prova", email: "test@example.invalid", pin: "4567", status: "demo", plan: "prova", expires_at: null };
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.session.mockResolvedValue({ data: { master: mocks.master.slice(-16) } });
    mocks.rpc.mockResolvedValue({ data: "new-venue-id", error: null });
  });
  it("pre-carica il menu per impostazione iniziale senza inviare PIN in chiaro", async () => {
    await createVenue({ data });
    expect(mocks.rpc).toHaveBeenCalledWith("create_venue_with_starter_menu", {
      p_name: data.name, p_slug: data.slug, p_email: data.email, p_pin_hash: "hashed-test-pin",
      p_status: "demo", p_plan: "prova", p_starter_menu: true,
    });
  });
  it("consente un locale vuoto spegnendo la scelta", async () => {
    await createVenue({ data: { ...data, starterMenu: false } });
    expect(mocks.rpc).toHaveBeenCalledWith("create_venue_with_starter_menu", expect.objectContaining({ p_starter_menu: false }));
  });
  it("passa la scadenza quando impostata", async () => {
    await createVenue({ data: { ...data, expires_at: "2027-01-10" } });
    expect(mocks.rpc).toHaveBeenCalledWith("create_venue_with_starter_menu", expect.objectContaining({ p_expires_at: "2027-01-10" }));
  });
  it("non crea locali senza sessione Master valida", async () => {
    mocks.session.mockResolvedValue({ data: {} });
    await expect(createVenue({ data })).rejects.toThrow();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("non dichiara creazione riuscita quando il salvataggio fallisce", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "XX000", message: "Creazione fallita" } });
    await expect(createVenue({ data })).rejects.toThrow("Creazione fallita");
  });
});