import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CategoryChoicesEditor } from './category-choices';
import type { MenuCategory } from '@/lib/menu.functions';
vi.mock('@tanstack/react-start', () => ({ useServerFn: (f: unknown) => f, createServerOnlyFn: (f: unknown) => f, createServerFn: () => { const fn = () => undefined; Object.assign(fn, { inputValidator: () => fn, handler: () => fn }); return fn; } }));
afterEach(cleanup);
const category = { id: 'hotdog', name: 'Hot dog', choice_groups: [] } as unknown as MenuCategory;
const menu = { products: [], categories: [category] };
describe('Editor scelte categoria', () => {
 it('permette di creare una scelta obbligatoria e salvarla solo dopo le opzioni', () => {
   const save = vi.fn(); render(<CategoryChoicesEditor category={category} menu={menu} onSave={save} />);
   fireEvent.click(screen.getByRole('button', { name: 'Scelte condivise · Hot dog (0) ▼' }));
   fireEvent.change(screen.getByLabelText('Nome nuova scelta condivisa'), { target: { value: 'Scelta wurstel' } });
   fireEvent.click(screen.getByRole('button', { name: 'Aggiungi gruppo condiviso' }));
   expect(screen.getByRole('button', { name: 'Salva scelte condivise' })).toBeDisabled();
   fireEvent.change(screen.getByPlaceholderText('es. Ketchup'), { target: { value: 'Suino' } });
   fireEvent.click(screen.getByRole('button', { name: '+ Opzione' }));
   fireEvent.change(screen.getByPlaceholderText('es. Ketchup'), { target: { value: 'Pollo/tacchino' } });
   fireEvent.click(screen.getByRole('button', { name: '+ Opzione' }));
   expect(save).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button', { name: 'Salva scelte condivise' }));
   expect(save).toHaveBeenCalledWith([{ name: 'Scelta wurstel', min: 1, max: 1, options: [{ name: 'Suino', price: 0 }, { name: 'Pollo/tacchino', price: 0 }] }]);
 });
 it('annulla le modifiche senza salvare', () => { const save = vi.fn(); render(<CategoryChoicesEditor category={category} menu={menu} onSave={save} />); fireEvent.click(screen.getByRole('button', { name: 'Scelte condivise · Hot dog (0) ▼' })); fireEvent.change(screen.getByLabelText('Nome nuova scelta condivisa'), { target: { value: 'Salsa' } }); fireEvent.click(screen.getByRole('button', { name: 'Aggiungi gruppo condiviso' })); fireEvent.click(screen.getByRole('button', { name: 'Annulla modifiche' })); expect(screen.queryByText('Salsa', { exact: true })).not.toBeInTheDocument(); expect(save).not.toHaveBeenCalled(); });
 it('un tocco su Elimina apre la conferma senza togliere il gruppo', () => { const c = { ...category, choice_groups: [{ name: 'Wurstel', min: 1, max: 1, options: [{ name: 'Suino', price: 0 }] }] }; render(<CategoryChoicesEditor category={c} menu={menu} onSave={vi.fn()} />); fireEvent.click(screen.getByRole('button', { name: 'Scelte condivise · Hot dog (1) ▼' })); fireEvent.click(screen.getByRole('button', { name: 'Elimina gruppo Wurstel' })); expect(screen.getByRole('dialog')).toBeInTheDocument(); expect(screen.getByText('Wurstel', { exact: true })).toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: /^Annulla$/ })); expect(screen.getByText('Wurstel', { exact: true })).toBeInTheDocument(); });
});
