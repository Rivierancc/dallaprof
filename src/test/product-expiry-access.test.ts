import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ staff: vi.fn(), manager: vi.fn(), requireManager: vi.fn(), from: vi.fn(), insert: vi.fn(), mode: 'alongside' }));
vi.mock('@tanstack/react-start', () => ({
  createServerOnlyFn: (fn: unknown) => fn,
  createServerFn: () => {
    let validate = (data: unknown): unknown => data;
    const builder = { inputValidator: (fn: (data: unknown) => unknown) => { validate = fn; return builder; }, handler: (fn: (args: { data: unknown }) => unknown) => (args: { data?: unknown } = {}) => fn({ data: validate(args.data) }) };
    return builder;
  },
}));
vi.mock('@/lib/staff.server', () => ({ staffStatus: mocks.staff, managerStatus: mocks.manager, requireManager: mocks.requireManager }));
vi.mock('@/lib/venue.server', () => ({ venueAdmin: async () => ({ from: mocks.from }), currentVenueId: async () => '11111111-1111-4111-8111-111111111111' }));
import { getExpiryNotifications, saveExpiryNotifications, listProductExpiries, saveProductExpiry } from '@/lib/product-expiry.functions';
const fields = { product_name: 'Latte', batch: 'L1', quantity: '2 litri', expiry_date: '2026-12-10', alert_lead_days: 5, notes: '', status: 'active' as const };
describe('expiry access', () => {
  beforeEach(() => {
    vi.clearAllMocks(); mocks.mode = 'alongside';
    mocks.staff.mockResolvedValue({ unlocked: false }); mocks.manager.mockResolvedValue({ unlocked: false });
    mocks.requireManager.mockResolvedValue(undefined); mocks.insert.mockResolvedValue({ error: null });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'license') return { select: () => ({ single: async () => ({ data: { cash_mode: mocks.mode, status: 'active', expires_at: null }, error: null }) }) };
      if (table === 'venue_product_expiries') return { insert: mocks.insert, select: () => ({ order: () => ({ limit: async () => ({ data: [{ ...fields, id: 'lot-1' }], error: null }) }) }) };
      throw new Error('Unexpected table');
    });
  });
  it('does not expose products without staff or owner access', async () => { expect(await listProductExpiries()).toEqual([]); expect(mocks.from).not.toHaveBeenCalled(); });
  it('lets authenticated staff read without testing till open state', async () => { mocks.staff.mockResolvedValue({ unlocked: true }); expect((await listProductExpiries())[0]?.product_name).toBe('Latte'); });
  it('allows owner-only session to read', async () => { mocks.manager.mockResolvedValue({ unlocked: true }); expect((await listProductExpiries())[0]?.batch).toBe('L1'); });
  it('rejects edits without owner authorization', async () => { mocks.requireManager.mockRejectedValue(new Error('codice Titolare')); await expect(saveProductExpiry({ data: fields })).rejects.toThrow('Titolare'); expect(mocks.insert).not.toHaveBeenCalled(); });
  it('assigns the current venue on insert', async () => { await saveProductExpiry({ data: fields }); expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ venue_id: '11111111-1111-4111-8111-111111111111', product_name: 'Latte', alert_lead_days: 5 })); });
  it('rejects writes when cash is disabled', async () => { mocks.mode = 'off'; await expect(saveProductExpiry({ data: fields })).rejects.toThrow('non abilitata'); expect(mocks.insert).not.toHaveBeenCalled(); });
  it('does not expose notification contacts without access', async () => { expect(await getExpiryNotifications()).toBeNull(); expect(mocks.from).not.toHaveBeenCalled(); });
  it('requires owner access before notification changes', async () => { mocks.requireManager.mockRejectedValue(new Error('codice Titolare')); await expect(saveExpiryNotifications({ data: { email: 'test@example.com', phone1: '', phone2: '', time: '07:30' } })).rejects.toThrow('Titolare'); expect(mocks.from).not.toHaveBeenCalled(); });
});