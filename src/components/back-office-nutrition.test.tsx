// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackOfficeNutrition } from './back-office-nutrition';
import { saveNutritionRecipe } from '@/lib/nutrition.functions';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/nutrition.functions', () => ({
  listNutritionRecipes: vi.fn(async () => []),
  saveNutritionRecipe: vi.fn(async () => ({ id: '11111111-1111-4111-8111-111111111111' })),
  deleteNutritionRecipe: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/lib/menu', () => ({
  menuQueryOptions: {
    queryKey: ['menu-test'],
    queryFn: async () => ({
      categories: [],
      products: [{ id: 'p1', name: 'Toast farcito', ingredients: ['Pancarrè', 'Prosciutto cotto', 'Salsa della casa'] }],
      ingredients: [{ name: 'Prosciutto cotto', allergens: ['latte'] }],
    }),
  },
}));

const save = vi.mocked(saveNutritionRecipe);
// jsdom non disegna: l'anteprima dell'etichetta resta vuota e si prova a parte nel browser.
beforeEach(() => { save.mockClear(); HTMLCanvasElement.prototype.getContext = (() => null) as never; });
afterEach(cleanup);

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><BackOfficeNutrition /></QueryClientProvider>);
}
function typeGrams(label: string, keys: string[]) {
  fireEvent.click(screen.getByRole('button', { name: label }));
  const pad = within(screen.getByRole('dialog', { name: label }));
  for (const key of keys) fireEvent.click(pad.getByRole('button', { name: key }));
  fireEvent.click(pad.getByRole('button', { name: 'Conferma' }));
}

describe('Valori nutrizionali nel Back Office', () => {
  it('calcola i valori da ingrediente e grammi e salva la ricetta', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Nuova ricetta/ }));
    fireEvent.change(screen.getByLabelText('Nome del prodotto'), { target: { value: 'Burro in panetto' } });
    fireEvent.change(screen.getByLabelText('Aggiungi ingrediente'), { target: { value: 'burr' } });
    fireEvent.click(screen.getByRole('button', { name: 'Burro' }));
    expect(screen.getByText('Scrivi i grammi degli ingredienti per vedere i valori.')).toBeTruthy();
    typeGrams('Grammi di Burro', ['2', '5', '0']);
    expect(screen.getByText('3118 kJ / 758 kcal')).toBeTruthy();
    expect(screen.getByText('BURRO.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Salva ricetta/ }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const sent = save.mock.calls[0]?.[0] as unknown as { data: { name: string; ingredients: { name: string; grams: number; allergen: boolean }[] } };
    expect(sent.data.name).toBe('Burro in panetto');
    expect(sent.data.ingredients).toMatchObject([{ name: 'Burro', grams: 250, allergen: true }]);
    expect(await screen.findByText('Ricetta salvata.')).toBeTruthy();
  });

  it('il peso dopo la cottura concentra i valori', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Nuova ricetta/ }));
    fireEvent.change(screen.getByLabelText('Aggiungi ingrediente'), { target: { value: 'zucchero' } });
    fireEvent.click(screen.getByRole('button', { name: 'Zucchero' }));
    typeGrams('Grammi di Zucchero', ['1', '0', '0']);
    expect(screen.getByText('1700 kJ / 400 kcal')).toBeTruthy();
    typeGrams('Peso dopo la cottura in grammi', ['8', '0']);
    expect(screen.getByText('2125 kJ / 500 kcal')).toBeTruthy();
    expect(screen.getByText('Calo in cottura 20%')).toBeTruthy();
  });

  it('non salva una ricetta senza nome', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Nuova ricetta/ }));
    fireEvent.click(screen.getByRole('button', { name: /Salva ricetta/ }));
    expect(await screen.findByText('Scrivi il nome del prodotto.')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it('parte da un piatto del menu, riprende gli allergeni di Scorte e segnala i valori mancanti', async () => {
    open();
    const pick = await screen.findByLabelText('Parti da un piatto del menu');
    fireEvent.change(pick, { target: { value: 'p1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Usa i suoi ingredienti' }));
    expect((screen.getByLabelText('Nome del prodotto') as HTMLInputElement).value).toBe('Toast farcito');
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[1] as HTMLElement).getByRole('button', { name: 'ALLERGENE' })).toBeTruthy();
    expect(within(rows[2] as HTMLElement).getByText(/Valori da inserire/)).toBeTruthy();
    expect(within(rows[0] as HTMLElement).queryByText(/Valori da inserire/)).toBeNull();
  });
});
