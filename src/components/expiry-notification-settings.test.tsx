import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const mocks = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn(), sendTest: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/product-expiry.functions', () => ({ getExpiryNotifications: mocks.read, saveExpiryNotifications: mocks.save, sendTestExpiryEmail: mocks.sendTest, listProductExpiries: vi.fn() }));
import { ExpiryNotificationSettingsPanel } from './expiry-notification-settings';
describe('expiry notification configuration flow', () => {
  beforeEach(() => { cleanup(); vi.clearAllMocks(); });
  it('saves any selected minute with the venue contacts and reads it back', async () => {
    let saved = { email: 'dallaprof2024@gmail.com', phone1: '+393491585678', phone2: '+393355336662', time: '07:30', emailEnabled: true, lastSentDate: null as string | null };
    mocks.read.mockImplementation(async () => saved);
    mocks.save.mockImplementation(async ({ data }: { data: { email: string; phone1: string; phone2: string; time: string } }) => { saved = { ...saved, ...data }; return { ok: true }; });
    mocks.sendTest.mockResolvedValue({ ok: true, to: 'dallaprof2024@gmail.com', dueCount: 1 });
    const renderPanel = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ExpiryNotificationSettingsPanel /></QueryClientProvider>);
    const view = renderPanel();
    const minutes = await screen.findByLabelText('Orario email · Italia — minuti');
    fireEvent.change(minutes, { target: { value: '31' } });
    fireEvent.change(screen.getByLabelText('Orario email · Italia — ore'), { target: { value: '23' } });
    fireEvent.submit(screen.getByRole('form'));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ data: { email: 'dallaprof2024@gmail.com', phone1: '+393491585678', phone2: '+393355336662', time: '23:31' } }));
    view.unmount(); renderPanel();
    await waitFor(() => expect((screen.getByLabelText('Orario email · Italia — minuti') as HTMLSelectElement).value).toBe('31'));
    expect((screen.getByLabelText('Orario email · Italia — ore') as HTMLSelectElement).value).toBe('23');
    fireEvent.click(screen.getByRole('button', { name: /Invia email di prova ora/i }));
    await waitFor(() => expect(mocks.sendTest).toHaveBeenCalledTimes(1));
  });
  it('hides the test email button for other venues', async () => {
    mocks.read.mockResolvedValue({ email: '', phone1: '', phone2: '', time: '07:30', emailEnabled: false, lastSentDate: null });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ExpiryNotificationSettingsPanel /></QueryClientProvider>);
    await screen.findByLabelText('Orario email · Italia — minuti');
    expect(screen.queryByRole('button', { name: /Invia email di prova ora/i })).toBeNull();
  });
});