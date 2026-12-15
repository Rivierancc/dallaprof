import { beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ rpc: vi.fn(), manager: vi.fn(), balance: { opening_balance: 100, float_in: 20, cash_sales: 30, expenses: 10, withdrawals: 25, expected_in_drawer: 115 }, error: false }));
vi.mock('@tanstack/react-start', () => ({
  createServerOnlyFn: (f: unknown) => f,
  createServerFn: () => {
    let validate = (d: unknown): unknown => d;
    const chain = { inputValidator: (f: typeof validate) => { validate = f; return chain; }, handler: (f: (a: { data: unknown }) => unknown) => async (a: { data: unknown }) => f({ data: validate(a.data) }) };
    return chain;
  },
}));
vi.mock('@/lib/staff.server', () => ({ requireManager: m.manager }));
vi.mock('@/lib/venue.server', () => ({ currentVenueId: async () => 'venue-test', venueAdmin: async () => ({
  rpc: (...args: unknown[]) => { m.rpc(...args); return { single: async () => ({ data: m.balance, error: m.error }) }; },
  from: (table: string) => {
    const result = { data: table === 'license' ? { cash_mode: 'standalone', status: 'active' } : [], error: null };
    const chain = { select: () => chain, single: async () => result, gte: () => chain, lte: () => chain, not: () => chain, neq: () => chain, eq: () => chain, order: () => chain, limit: () => chain, then: (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve) };
    return chain;
  },
}) }));
import { cashBackOfficeSummary } from '@/lib/cash-backoffice.functions';
const range = { fromIso: '2026-12-14T23:00:00.000Z', toIso: '2026-12-15T22:59:59.999Z' };
beforeEach(() => { vi.clearAllMocks(); m.error = false; m.balance = { opening_balance: 100, float_in: 20, cash_sales: 30, expenses: 10, withdrawals: 25, expected_in_drawer: 115 }; });
it('usa il riporto aggregato anche se non ci sono incassi caricati nel periodo', async () => {
  const result = await cashBackOfficeSummary({ data: range });
  expect(result.drawer).toEqual({ openingBalance: 100, floatIn: 20, cashSales: 30, expenses: 10, withdrawals: 25, expectedInDrawer: 115 });
  expect(result.revenue.cash).toBe(0);
  expect(m.manager).toHaveBeenCalledOnce();
  expect(m.rpc).toHaveBeenCalledWith('cash_drawer_balance_v', { v: 'venue-test', from_at: range.fromIso, to_at: range.toIso });
});
it('ieri usa la fine di ieri, senza spostare il limite alla data corrente', async () => {
  const yesterday = { fromIso: '2026-12-13T23:00:00.000Z', toIso: '2026-12-14T22:59:59.999Z' };
  await cashBackOfficeSummary({ data: yesterday });
  expect(m.rpc).toHaveBeenCalledWith('cash_drawer_balance_v', { v: 'venue-test', from_at: yesterday.fromIso, to_at: yesterday.toIso });
});
it('senza movimenti il saldo precedente non si azzera', async () => {
  m.balance = { opening_balance: 100, float_in: 0, cash_sales: 0, expenses: 0, withdrawals: 0, expected_in_drawer: 100 };
  expect((await cashBackOfficeSummary({ data: range })).drawer.expectedInDrawer).toBe(100);
});
it('non mostra un falso saldo zero quando il calcolo fallisce', async () => {
  m.error = true;
  await expect(cashBackOfficeSummary({ data: range })).rejects.toThrow('Impossibile calcolare il saldo continuo');
});
it('il saldo rimane protetto dal PIN Titolare', async () => {
  m.manager.mockRejectedValueOnce(new Error('PIN richiesto'));
  await expect(cashBackOfficeSummary({ data: range })).rejects.toThrow('PIN richiesto');
  expect(m.rpc).not.toHaveBeenCalled();
});
