import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ staff: vi.fn(), admin: vi.fn(), update: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerOnlyFn: (f: unknown) => f, createServerFn: () => {
  let validate = (v: unknown): unknown => v;
  const builder = { inputValidator: (f: typeof validate) => { validate = f; return builder; }, handler: (f: (v: { data: unknown }) => unknown) => async (v: { data: unknown }) => f({ data: validate(v.data) }) };
  return builder;
} }));
vi.mock('./staff.server', () => ({ requireStaff: mocks.staff }));
vi.mock('./venue.server', () => ({ venueAdmin: mocks.admin }));
import { setCategoryChoices, setProductRules } from './menu.functions';
const id = '11111111-1111-1111-1111-111111111111';
const groups = [{ name: 'Wurstel', min: 1, max: 1, options: [{ name: 'Suino', price: 0 }] }];
beforeEach(() => { vi.resetAllMocks(); mocks.staff.mockResolvedValue(undefined); mocks.maybeSingle.mockResolvedValue({ data: { id }, error: null }); mocks.eq.mockReturnValue({ error: null, select: () => ({ maybeSingle: mocks.maybeSingle }) }); mocks.update.mockReturnValue({ eq: mocks.eq }); mocks.admin.mockResolvedValue({ from: () => ({ update: mocks.update }) }); });
describe('Salvataggi scelte protetti e indipendenti', () => {
 it('richiede il PIN personale prima di scrivere le scelte categoria', async () => { mocks.staff.mockRejectedValue(new Error('PIN richiesto')); await expect(setCategoryChoices({ data: { id, groups } })).rejects.toThrow('PIN'); expect(mocks.admin).not.toHaveBeenCalled(); });
 it('salva solo le scelte della categoria richiesta', async () => { await setCategoryChoices({ data: { id, groups } }); expect(mocks.update).toHaveBeenCalledWith({ choice_groups: groups }); expect(mocks.eq).toHaveBeenCalledWith('id', id); });
 it('rifiuta un gruppo incompleto', async () => { await expect(setCategoryChoices({ data: { id, groups: [{ ...groups[0]!, options: [] }] } })).rejects.toThrow('opzioni'); expect(mocks.update).not.toHaveBeenCalled(); });
 it('permette di togliere tutte le scelte condivise', async () => { await setCategoryChoices({ data: { id, groups: [] } }); expect(mocks.update).toHaveBeenCalledWith({ choice_groups: [] }); });
 it('modificare le scelte del piatto lascia intatto il prezzo del menu', async () => { await setProductRules({ data: { id, groups } }); expect(mocks.update).toHaveBeenCalledWith({ choice_groups: groups }); });
 it('modificare il prezzo del menu lascia intatte le scelte', async () => { await setProductRules({ data: { id, comboPrice: 8.5 } }); expect(mocks.update).toHaveBeenCalledWith({ combo_price: 8.5 }); });
 it('un azzeramento esplicito rimane possibile', async () => { await setProductRules({ data: { id, comboPrice: null, groups: [] } }); expect(mocks.update).toHaveBeenCalledWith({ combo_price: null, choice_groups: [] }); });
});
