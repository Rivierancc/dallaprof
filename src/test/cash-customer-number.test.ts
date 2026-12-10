import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), licenseUpdate: vi.fn(), clear: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({
  createServerOnlyFn: (fn: unknown) => fn,
  createServerFn: () => {
    let validate = (data: unknown): unknown => data;
    const builder = { inputValidator: (fn: (data: unknown) => unknown) => { validate = fn; return builder; }, handler: (fn: (args: { data: unknown }) => unknown) => (args: { data?: unknown } = {}) => fn({ data: validate(args.data) }) };
    return builder;
  },
}));
vi.mock('@tanstack/react-start/server', () => ({ useSession: async () => ({ data: {}, clear: mocks.clear }) }));
vi.mock('@/lib/staff.server', () => ({ staffSessionConfig: () => ({ password: 'x', name: 's' }), requireStaff: async () => undefined, requireManager: async () => undefined }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
vi.mock('@/lib/venue.server', () => ({
  currentVenueId: async () => 'venue-1',
  venueAdmin: async () => ({
    from: () => ({
      select: () => ({ single: async () => ({ data: { cash_mode: 'standalone', status: 'active', expires_at: null, mode: 'fastfood' }, error: null }) }),
      update: (row: unknown) => { mocks.licenseUpdate(row); return Promise.resolve({ error: null }); },
    }),
  }),
}));
import { completeCashClose } from '@/lib/cash-bank.functions';

describe('Riferimento cliente della Cassa', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.rpc.mockResolvedValue({ data: 1, error: null }); });
  it('riparte da Cliente 1 a ogni chiusura cassa, anche senza azzerare il numero del Totem', async () => {
    await completeCashClose({ data: { resetOrderNumber: false } });
    expect(mocks.rpc).toHaveBeenCalledWith('cash_reset_customer_number_v', { v: 'venue-1' });
    expect(mocks.rpc).not.toHaveBeenCalledWith('staff_set_order_number_v', expect.anything());
    expect(mocks.licenseUpdate).toHaveBeenCalledWith({ cash_is_open: false });
  });
});
