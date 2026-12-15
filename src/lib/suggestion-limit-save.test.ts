import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ staff: vi.fn(), write: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
 let validate = (v: unknown): unknown => v;
 const builder = { inputValidator: (f: typeof validate) => { validate = f; return builder; }, handler: (f: (v: { data: unknown }) => unknown) => async (v: { data: unknown }) => f({ data: validate(v.data) }) }; return builder;
} }));
vi.mock('./staff.server', () => ({ requireStaff: mocks.staff }));
vi.mock('./banner-settings.server', () => ({ writeBannerSettings: mocks.write }));
import { saveSuggestionLimit } from './suggestion-limit.functions';
beforeEach(() => { vi.resetAllMocks(); });
describe('Salvataggio limite suggerimenti', () => {
 it('richiede accesso del personale', async () => { mocks.staff.mockRejectedValue(new Error('PIN')); await expect(saveSuggestionLimit({ data: { limit: 1 } })).rejects.toThrow('PIN'); expect(mocks.write).not.toHaveBeenCalled(); });
 it('salva solo il massimo senza sovrascrivere le altre impostazioni', async () => { await saveSuggestionLimit({ data: { limit: 2 } }); expect(mocks.write).toHaveBeenCalledWith({ suggestion_limit: 2 }, false, true); });
 it.each([-1, 1.5, 1000])('rifiuta il massimo non valido %s', async limit => { await expect(saveSuggestionLimit({ data: { limit } })).rejects.toThrow(); expect(mocks.write).not.toHaveBeenCalled(); });
});
