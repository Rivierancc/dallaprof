// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackOfficeAccess, type BackOfficeAccessData } from './back-office-access';

vi.mock('@tanstack/react-start', () => ({
  useServerFn: (fn: unknown) => fn,
}));

vi.mock('@/lib/cash-backoffice.functions', () => ({
  getCashSlideUnlock: vi.fn(),
  saveCashSlideUnlock: vi.fn(),
  saveCashTotemSync: vi.fn(),
}));

afterEach(cleanup);

function renderAccess(props: Parameters<typeof BackOfficeAccess>[0]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BackOfficeAccess {...props} />
    </QueryClientProvider>,
  );
}

describe('BackOfficeAccess', () => {
  it('permette di passare da PIN a entrata rapida con scorrimento e viceversa senza far sparire i pulsanti', async () => {
    const initial: BackOfficeAccessData = { slideUnlock: true, totemSync: false, hasTotem: true, cashIsOpen: true };
    const saveSlide = vi.fn(async (next: boolean) => ({ slideUnlock: next }));

    renderAccess({ loadSetting: async () => initial, saveSlide });

    const slideBtn = await screen.findByRole('button', { name: /Entrata rapida con scorrimento/i });
    const pinBtn = screen.getByRole('button', { name: /Richiedi PIN del personale/i });

    await waitFor(() => expect(slideBtn.getAttribute('aria-pressed')).toBe('true'));
    expect(pinBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(pinBtn);
    await waitFor(() => expect(saveSlide).toHaveBeenCalledWith(false));
    await waitFor(() => expect(pinBtn.getAttribute('aria-pressed')).toBe('true'));
    expect(slideBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(slideBtn);
    await waitFor(() => expect(saveSlide).toHaveBeenCalledWith(true));
    await waitFor(() => expect(slideBtn.getAttribute('aria-pressed')).toBe('true'));
    expect(pinBtn.getAttribute('aria-pressed')).toBe('false');
  });

  it('mantiene visibili entrambi i pulsanti e consente di salvare anche se la lettura iniziale fallisce', async () => {
    const saveSlide = vi.fn(async (next: boolean) => ({ slideUnlock: next }));

    renderAccess({
      loadSetting: async () => { throw new Error('Errore temporaneo'); },
      saveSlide,
    });

    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: /Riprova/i })).toBeTruthy();

    const slideBtn = screen.getByRole('button', { name: /Entrata rapida con scorrimento/i });
    const pinBtn = screen.getByRole('button', { name: /Richiedi PIN del personale/i });
    expect(slideBtn).toBeTruthy();
    expect(pinBtn).toBeTruthy();

    fireEvent.click(slideBtn);
    await waitFor(() => expect(saveSlide).toHaveBeenCalledWith(true));
    await waitFor(() => expect(slideBtn.getAttribute('aria-pressed')).toBe('true'));
  });
});