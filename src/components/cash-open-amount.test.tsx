import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CashOpenAmount } from './cash-open-amount';
vi.mock('./cash-text-field', () => ({ CashTextField: ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => <input aria-label={label} value={value} onChange={e => onChange(e.target.value)} /> }));
beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
afterEach(cleanup);
function setup() {
  const confirm = vi.fn(async () => {});
  render(<CashOpenAmount line={null} categories={[{ id: 'e571b367-1807-41db-98e2-a11236de68c4', name: 'Yogurt', slug: 'yogurt', image: '', image_path: '', position: 1, custom_kind: 'none', custom_price: 0, custom_title: '', custom_title_en: '', custom_title_fr: '', custom_title_es: '', custom_title_de: '', custom_title_ar: '', custom_excluded: [], name_tr: {}, strip: 0, cash_color: '' }]} initialVat={10} onClose={() => {}} onConfirm={confirm} />);
  fireEvent.click(screen.getByRole('button', { name: '2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salva anche nel menu' }));
  fireEvent.change(screen.getByLabelText('Descrizione importo libero'), { target: { value: 'Vaschetta yogurt' } });
  return confirm;
}
describe('destinazione del nuovo articolo', () => {
  it('non sceglie automaticamente la prima categoria e manda la destinazione dedicata', async () => {
    const confirm = setup();
    expect((screen.getByRole('combobox', { name: 'Categoria dell’articolo' }) as HTMLSelectElement).value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: /Salva nel menu e aggiungi/ }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith({ name: 'Vaschetta yogurt', price: 2, vat: 10 }, { categoryId: '', newCategory: 'Articoli da Cassa', showOnTotem: false }));
  });
  it('salva nella categoria scelta senza cambiare prezzo e IVA', async () => {
    const confirm = setup();
    fireEvent.change(screen.getByRole('combobox', { name: 'Categoria dell’articolo' }), { target: { value: 'e571b367-1807-41db-98e2-a11236de68c4' } });
    fireEvent.click(screen.getByRole('button', { name: /Salva nel menu e aggiungi/ }));
    await waitFor(() => expect(confirm).toHaveBeenCalledWith({ name: 'Vaschetta yogurt', price: 2, vat: 10 }, { categoryId: 'e571b367-1807-41db-98e2-a11236de68c4', newCategory: '', showOnTotem: false }));
  });
});
