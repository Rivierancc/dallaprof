import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ manager: vi.fn(), db: vi.fn(), single: vi.fn() }));
vi.mock('./staff.server', () => ({ requireManager: mocks.manager }));
vi.mock('./venue.server', () => ({ venueAdmin: mocks.db }));
import { ddtDb } from './ddt.server';
beforeEach(() => { vi.resetAllMocks(); mocks.manager.mockResolvedValue(undefined); mocks.db.mockResolvedValue({ from: () => ({ select: () => ({ single: mocks.single }) }) }); });
describe('Accesso DDT', () => {
 it('blocca accesso senza Titolare prima di consultare il locale', async () => { mocks.manager.mockRejectedValue(new Error('PIN richiesto')); await expect(ddtDb()).rejects.toThrow('PIN'); expect(mocks.db).not.toHaveBeenCalled(); });
 it('blocca un locale con entrambi i moduli spenti', async () => { mocks.single.mockResolvedValue({ data: { cash_mode: 'off', invoice_mode: 'off', status: 'active', expires_at: null }, error: null }); await expect(ddtDb()).rejects.toThrow('non abilitata'); });
 it('permette DDT anche con Riviera Fattura autonoma', async () => { mocks.single.mockResolvedValue({ data: { cash_mode: 'off', invoice_mode: 'standalone', status: 'active', expires_at: null }, error: null }); await expect(ddtDb()).resolves.toBeTruthy(); });
 it('blocca i documenti a licenza scaduta', async () => { mocks.single.mockResolvedValue({ data: { cash_mode: 'standalone', invoice_mode: 'enabled', status: 'expired', expires_at: null }, error: null }); await expect(ddtDb()).rejects.toThrow('scaduta'); });
});
