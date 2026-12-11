import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InvoiceSdiHelp } from './invoice-sdi-help';
import { EMPTY_PARTY, EMPTY_SELLER, invoiceFileName, type InvoiceDocument } from '@/lib/invoices';

afterEach(cleanup);
const doc = {
  id: 'd1', status: 'prepared', revision: 2, number: 1, year: 2026, xml: '<x/>', sdi_receipt: '', created_at: '',
  payload: { date: '2026-12-11', seller: { ...EMPTY_SELLER, name: 'Emittente', vat: '01234567890' }, buyer: { ...EMPTY_PARTY, name: 'Cliente', vat: '09876543210' } },
} as unknown as InvoiceDocument;

describe('Guida all’invio della fattura', () => {
  it('il passo 1 scarica il file e mostra lo stesso nome del file scaricato', () => {
    const onDownload = vi.fn();
    render(<InvoiceSdiHelp doc={doc} onDownload={onDownload} />);
    fireEvent.click(screen.getByRole('button', { name: 'Scarica XML' }));
    expect(onDownload).toHaveBeenCalledTimes(1);
    expect(invoiceFileName(doc)).toBe('IT01234567890_3KLMP.xml');
    expect(screen.getByText('IT01234567890_3KLMP.xml')).toBeTruthy();
  });
  it('il passo 2 apre il portale ufficiale in una nuova scheda', () => {
    render(<InvoiceSdiHelp doc={doc} onDownload={() => {}} />);
    const link = screen.getByRole('link', { name: 'Apri Fatture e Corrispettivi' });
    expect(link.getAttribute('href')).toBe('https://ivaservizi.agenziaentrate.gov.it/portale/');
    expect(link.getAttribute('target')).toBe('_blank');
  });
});
