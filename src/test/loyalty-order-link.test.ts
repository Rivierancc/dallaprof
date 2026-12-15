import { beforeEach, expect, it, vi } from "vitest";
import { memberBirthdayUse } from "@/lib/loyalty";

const m = vi.hoisted(() => ({ insert: vi.fn(), clear: vi.fn(), memberId: "" as string, shown: null as string | null, linked: 0 }));
vi.mock("@tanstack/react-start", () => ({
  createServerOnlyFn: (f: unknown) => f,
  createServerFn: () => {
    let validate = (d: unknown): unknown => d;
    const b = { inputValidator: (f: typeof validate) => { validate = f; return b; }, handler: (f: (a: { data: unknown }) => unknown) => async (a: { data: unknown }) => f({ data: validate(a.data) }) };
    return b;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ useSession: async (c: { name: string }) => ({ data: c.name.startsWith("kiosk-member") && m.memberId ? { memberId: m.memberId } : {}, update: vi.fn(), clear: m.clear }) }));
vi.mock("@/lib/staff.server", () => ({ staffSessionConfig: () => ({ password: "test" }), staffStatus: async () => ({ unlocked: false }), requireStaff: async () => undefined }));
const CUSTOMER = "00000000-0000-0000-0000-000000000099";
const PRODUCT = "00000000-0000-0000-0000-0000000000a1";
const rows = (table: string) => table === "menu_products" ? { data: [{ id: PRODUCT, category_id: "c1", name: "Toast", price: 10, sold_out: false, extras: [], choice_groups: [], combo_items: [], combo_price: 0, combo_name: "", combo_alts: [], combo_groups: [], combo_extras: [], suggest: false }] }
  : table === "menu_categories" ? { data: [{ id: "c1", name: "Toast", custom_kind: null, custom_price: 0, custom_title: null, custom_excluded: [], choice_groups: [] }] }
  : table === "menu_ingredients" ? { data: [] }
  : table === "kiosk_banner" ? { data: { loyalty: { on: true, welcome_pct: 10 }, settings: {} } }
  : table === "venue_customers" ? { data: { id: CUSTOMER, birth_day: null, birth_month: null, birthday_gift: null, birthday_verified: false } }
  : table === "orders" ? { data: [], count: m.linked, error: null } : { data: null };
vi.mock("@/lib/venue.server", () => {
  const db = { rpc: async () => ({ data: true }), from: (table: string) => {
    const chain = { select: () => chain, eq: () => chain, in: () => chain, limit: () => chain, order: () => chain, maybeSingle: async () => rows(table), insert: async (d: unknown) => { m.insert(table, d); return { error: null }; }, update: () => chain, then: (resolve: (d: unknown) => unknown) => Promise.resolve(rows(table)).then(resolve) };
    return chain;
  } };
  return { currentSlug: () => "test", currentVenueId: async () => "v1", venueAdmin: async () => db };
});
import { createKioskOrder } from "@/lib/menu.functions";

const order = () => createKioskOrder({ data: { dine_option: "qui", items: [{ productId: PRODUCT, name: "Toast", price: 10, qty: 1 }], total: 10, discount: 0, memberId: m.shown } });
const saved = () => m.insert.mock.calls.find((c) => c[0] === "orders")?.[1] as { customer_id: string | null; discount: number; total: number };
beforeEach(() => { vi.clearAllMocks(); m.memberId = ""; m.shown = null; m.linked = 0; });

it("l'ordine di un cliente riconosciuto nasce collegato a lui, con lo sconto di benvenuto al primo ordine", async () => {
  m.memberId = CUSTOMER; m.shown = CUSTOMER;
  await order();
  expect(saved()).toMatchObject({ customer_id: CUSTOMER, discount: 1, total: 9 });
});
it("dal secondo ordine lo sconto di benvenuto non si ripete", async () => {
  m.memberId = CUSTOMER; m.shown = CUSTOMER; m.linked = 1;
  await order();
  expect(saved()).toMatchObject({ customer_id: CUSTOMER, discount: 0, total: 10 });
});
it("senza cliente riconosciuto l'ordine resta anonimo e senza sconto", async () => {
  await order();
  expect(saved()).toMatchObject({ customer_id: null, discount: 0, total: 10 });
});
it("un accesso rimasto in memoria non dà sconti se il cliente non è riconosciuto sullo schermo", async () => {
  m.memberId = CUSTOMER;
  await order();
  expect(saved()).toMatchObject({ customer_id: null, discount: 0, total: 10 });
  expect(m.clear).toHaveBeenCalledTimes(1);
});
it("lo schermo non può dichiarare un cliente che il Totem non ha riconosciuto", async () => {
  m.shown = CUSTOMER;
  await order();
  expect(saved()).toMatchObject({ customer_id: null, discount: 0, total: 10 });
});
it("a ordine inviato il Totem dimentica il cliente", async () => {
  m.memberId = CUSTOMER; m.shown = CUSTOMER;
  await order();
  expect(m.clear).toHaveBeenCalledTimes(1);
});
it("il compleanno si consuma solo quando l'ordine usa regalo o sconto", () => {
  expect(memberBirthdayUse({ year: 2026, ids: ["a"], used: false }, { year: 2026, usedGift: false, usedDiscount: false })).toBeNull();
  expect(memberBirthdayUse({ year: 2026, ids: ["a"], used: false }, { year: 2026, usedGift: true, usedDiscount: false })).toMatchObject({ used: true });
  expect(memberBirthdayUse(null, { year: 2026, usedGift: false, usedDiscount: true })).toEqual({ ids: [], disc_year: 2026 });
});
