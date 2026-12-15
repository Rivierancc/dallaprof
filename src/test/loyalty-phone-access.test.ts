import { beforeEach, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ update: vi.fn(), insert: vi.fn(), filter: vi.fn(), found: true, staff: false }));
vi.mock('@tanstack/react-start', () => ({
 createServerOnlyFn: (f: unknown) => f,
 createServerFn: () => {
  let validate = (d: unknown): unknown => d;
  const b = { inputValidator: (f: typeof validate) => { validate = f; return b; }, handler: (f: (a: { data: unknown }) => unknown) => async (a: { data: unknown }) => f({ data: validate(a.data) }) };
  return b;
 }
}));
vi.mock('@tanstack/react-start/server', () => ({ useSession: async () => ({ update: m.update }) }));
vi.mock('@/lib/staff.server', () => ({ staffStatus: async () => ({ unlocked: m.staff }), staffSessionConfig: () => ({ password: 'test' }) }));
vi.mock('@/lib/venue.server', () => ({ currentSlug: () => 'test', venueAdmin: async () => ({ from: (table: string) => {
 const customer = { id: '00000000-0000-0000-0000-000000000099', name: 'Nome Privato', birth_day: null, birth_month: null, birthday_verified: false };
 const result = () => table === 'venue_customers' ? { data: m.found ? customer : null } : table === 'orders' ? { data: [{ items: [{ productId: 'secret', name: 'Ordine privato', qty: 1, price: 7 }] }], count: 1 } : { data: { loyalty: { on: true } } };
 const chain = { select: () => chain, eq: (k: string, v: unknown) => { m.filter(k, v); return chain; }, ilike: () => chain, in: () => chain, order: () => chain, limit: async () => result(), maybeSingle: async () => result(), single: async () => result(), insert: (d: unknown) => { m.insert(d); return chain; }, then: (resolve: (d: unknown) => unknown) => Promise.resolve(result()).then(resolve) };
 return chain;
} }) }));
import { findCustomer, registerCustomer } from '@/lib/loyalty.functions';
beforeEach(() => { vi.clearAllMocks(); m.found = true; m.staff = false; });
it('riconosce il cliente dal solo cellulare senza PIN', async () => {
 const r = await findCustomer({ data: { phone: '+39 333 123 4567' } });
 expect(r?.id).toBe('00000000-0000-0000-0000-000000000099');
 expect(m.filter).toHaveBeenCalledWith('phone', '3331234567');
 expect(m.update).toHaveBeenCalledWith({ memberId: r?.id });
});
it('il cellulare non rivela nome, preferiti e ordine precedente', async () => {
 const r = await findCustomer({ data: { phone: '3331234567' } });
 expect(r).toMatchObject({ firstName: '', favourites: [], lastOrder: [] });
});
it('un numero sconosciuto non apre una sessione', async () => {
 m.found = false;
 expect(await findCustomer({ data: { phone: '3331234567' } })).toBeNull();
 expect(m.update).not.toHaveBeenCalled();
});
it('email o cellulare non valido non consentono accesso pubblico', async () => {
 expect(await findCustomer({ data: { email: 'test@example.it' } })).toBeNull();
 expect(await findCustomer({ data: { phone: '12' } })).toBeNull();
 expect(m.update).not.toHaveBeenCalled();
});
it('iscrizione senza PIN mantiene nome e consenso obbligatori', async () => {
 const r = await registerCustomer({ data: { phone: '3331234567', name: 'Prova', consent: true } });
 expect(r.id).toBeTruthy();
 expect(m.insert).toHaveBeenCalledWith(expect.objectContaining({ phone: '3331234567', name: 'Prova' }));
 expect(m.insert.mock.calls[0]?.[0]).not.toHaveProperty('pin_hash');
 await expect(registerCustomer({ data: { phone: '3331234567', name: 'Prova', consent: false } })).rejects.toThrow('consenso');
 await expect(registerCustomer({ data: { phone: '3331234567', name: '', consent: true } })).rejects.toThrow('nome');
});

it("anche su un tablet staff il riconoscimento telefonico non rivela lo storico", async () => {
 m.staff = true;
 expect(await findCustomer({ data: { phone: "3331234567" } })).toMatchObject({ firstName: "", favourites: [], lastOrder: [] });
});
