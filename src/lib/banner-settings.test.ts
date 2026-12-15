import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn(), matches: vi.fn(), selected: vi.fn() }));
vi.mock('./venue.server', () => ({ venueAdmin: async () => ({ from: () => ({ select: () => ({ single: mocks.read }), update: mocks.update }) }) }));
import { writeBannerSettings } from './banner-settings.server';
describe('private notification settings writes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.read.mockResolvedValue({ data: { settings: { text: 'original', productExpiryNotifications: { email: 'private@example.com' } } }, error: null });
    mocks.update.mockReturnValue({ eq: mocks.matches });
    mocks.matches.mockReturnValue({ select: mocks.selected });
    mocks.selected.mockResolvedValue({ data: [{ venue_id: 'venue' }], error: null });
  });
  it('preserves contacts when saving public presentation settings', async () => {
    await writeBannerSettings({ text: 'changed', productExpiryNotifications: { email: 'injected@example.com' } });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ settings: { text: 'changed', productExpiryNotifications: { email: 'private@example.com' } } }));
  });
  it('preserves last email send state when saving public settings', async () => {
    mocks.read.mockResolvedValueOnce({ data: { settings: { text: 'original', productExpiryNotifications: { email: 'private@example.com' }, productExpiryEmailState: { lastSentDate: '2026-12-07' } } }, error: null });
    await writeBannerSettings({ text: 'changed' });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ settings: { text: 'changed', productExpiryNotifications: { email: 'private@example.com' }, productExpiryEmailState: { lastSentDate: '2026-12-07' } } }));
  });
  it('preserves the presentation when saving contacts', async () => {
    await writeBannerSettings({ email: 'owner@example.com', time: '07:30' }, true);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ settings: { text: 'original', productExpiryNotifications: { email: 'owner@example.com', time: '07:30' } } }));
  });
  it('retries conflicts against fresh settings instead of overwriting another workstation', async () => {
    mocks.selected.mockResolvedValueOnce({ data: [], error: null });
    mocks.read.mockResolvedValueOnce({ data: { settings: { text: 'original' } }, error: null }).mockResolvedValue({ data: { settings: { text: 'new concurrent text' } }, error: null });
    await writeBannerSettings({ time: '07:30' }, true);
    expect(mocks.update).toHaveBeenLastCalledWith(expect.objectContaining({ settings: { text: 'new concurrent text', productExpiryNotifications: { time: '07:30' } } }));
  });
  it('salvare il limite conserva presentazione e contatti', async () => {
    await writeBannerSettings({ suggestion_limit: 2 }, false, true);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ settings: { text: 'original', productExpiryNotifications: { email: 'private@example.com' }, suggestion_limit: 2 } }));
  });
  it('salvare altri pannelli non può cancellare il limite', async () => {
    mocks.read.mockResolvedValueOnce({ data: { settings: { suggestion_limit: 1, text: 'original' } }, error: null });
    await writeBannerSettings({ text: 'changed' });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ settings: { text: 'changed', suggestion_limit: 1 } }));
  });

});