// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DdtWorkspace } from './ddt-workspace';
import { blankDdt } from '@/lib/ddt';
import { deleteDdtDocument, saveDdtDocument } from '@/lib/ddt.functions';
vi.mock('@tanstack/react-start', () => ({ useServerFn: (f: unknown) => f }));
vi.mock('@tanstack/react-router', () => ({ useBlocker: vi.fn(), Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock('@/lib/ddt.functions', () => ({ listDdtDocuments: vi.fn(async () => []), ddtContacts: vi.fn(async () => ({ clients: [], seller: { name: 'Forno', vat: '01894140092', taxCode: '', address: 'Via Roma', zip: '16100', city: 'Genova', province: 'GE' } })), saveDdtDocument: vi.fn(async ({ data }) => ({ ...data, id: '11111111-1111-4111-8111-111111111111', status: data.issue ? 'issued' : 'draft', number: data.issue ? 1 : null, year: data.issue ? 2026 : null, revision: 2 })), cancelDdtDocument: vi.fn(), renumberDdtDocument: vi.fn(), nextDdtNumber: vi.fn(async () => 3), deleteDdtDocument: vi.fn(async ({ data }) => ({ id: data.id })) }));
vi.mock('@/lib/menu', () => ({ menuQueryOptions: { queryKey: ['menu'], queryFn: async () => ({ products: [] }) } }));
afterEach(() => { cleanup(); vi.mocked(saveDdtDocument).mockClear(); vi.mocked(deleteDdtDocument).mockClear(); });
const saved = () => { const d = blankDdt('2026-12-12'); d.id = '11111111-1111-4111-8111-111111111111'; d.payload.recipient.name = 'Cliente'; return d; };
const slide = () => { const s = screen.getByRole('slider'); fireEvent.click(s); fireEvent.keyDown(s, { key: 'Enter' }); for (let i = 0; i < 10; i++) fireEvent.keyDown(s, { key: 'ArrowRight' }); fireEvent.keyDown(s, { key: 'Enter' }); fireEvent.keyDown(s, { key: 'Enter' }); };
function open(docs: unknown[] = []) {
 const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
 qc.setQueryData(['ddt-documents'], docs);
 qc.setQueryDefaults(['ddt-documents'], { staleTime: Infinity });
 return render(<QueryClientProvider client={qc}><DdtWorkspace name="Forno" invoicesEnabled cashLink /></QueryClientProvider>);
}
describe('Schermata DDT', () => {
 it('copia l’emittente e non conferma una nuova bozza non salvata', async () => {
  open(); fireEvent.click(await screen.findByRole('button', { name: 'Nuovo DDT' }));
  expect((screen.getByLabelText('Mittente Nome / Ragione sociale') as HTMLInputElement).value).toBe('Forno');
  expect((screen.getByLabelText('Mittente Indirizzo completo, CAP e città') as HTMLInputElement).value).toBe('Via Roma, 16100 Genova GE');
  expect((screen.getByRole('button', { name: 'Conferma e assegna numero' }) as HTMLButtonElement).disabled).toBe(true);
  expect(saveDdtDocument).not.toHaveBeenCalled();
 });
 it('mostra subito il numero progressivo che la bozza prenderà', async () => {
  open(); fireEvent.click(await screen.findByRole('button', { name: 'Nuovo DDT' }));
  expect(await screen.findByText('Bozza · DDT n. 3/2026')).toBeTruthy();
 });
 it('dall’archivio elimina solo dopo lo slide completo', async () => {
  const d = saved(); open([d]);
  fireEvent.click(await screen.findByRole('button', { name: 'Elimina Bozza DDT Cliente' }));
  expect(deleteDdtDocument).not.toHaveBeenCalled();
  slide();
  await waitFor(() => expect(deleteDdtDocument).toHaveBeenCalledTimes(1));
  expect(vi.mocked(deleteDdtDocument).mock.calls[0]?.[0]).toEqual({ data: { id: d.id, revision: 1 } });
  expect(await screen.findByText('DDT eliminato dall’archivio.')).toBeTruthy();
 });
 it('in compilazione elimina il documento aperto e torna all’archivio', async () => {
  const d = saved(); open([d]); fireEvent.click(await screen.findByRole('button', { name: /^Bozza DDT Cliente/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Elimina' }));
  expect(deleteDdtDocument).not.toHaveBeenCalled();
  slide();
  await waitFor(() => expect(deleteDdtDocument).toHaveBeenCalledTimes(1));
  expect(await screen.findByRole('heading', { name: 'Archivio DDT' })).toBeTruthy();
 });
 it('una bozza mai salvata si scarta senza chiamare il server', async () => {
  open(); fireEvent.click(await screen.findByRole('button', { name: 'Nuovo DDT' }));
  fireEvent.click(screen.getByRole('button', { name: 'Elimina' })); slide();
  expect(await screen.findByText('Bozza eliminata.')).toBeTruthy();
  expect(deleteDdtDocument).not.toHaveBeenCalled();
 });
 it('la conferma di una bozza salvata richiede un secondo consenso', async () => {
  const d = blankDdt('2026-12-12'); d.id = '11111111-1111-4111-8111-111111111111';
  d.payload.sender = { name: 'Forno', address: 'Via Roma', vat: '01894140092', taxCode: '' };
  d.payload.recipient = { ...d.payload.sender, name: 'Cliente' }; d.payload.carrier = 'Mittente'; d.payload.lines[0]!.description = 'Biscotti';
  open([d]); fireEvent.click(await screen.findByRole('button', { name: /^Bozza DDT Cliente/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Conferma e assegna numero' }));
  expect(saveDdtDocument).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /^Conferma DDT$/ }));
  await waitFor(() => expect(saveDdtDocument).toHaveBeenCalledTimes(1));
  expect(vi.mocked(saveDdtDocument).mock.calls[0]?.[0]).toMatchObject({ data: { id: d.id, issue: true, revision: 1 } });
  expect(await screen.findByText('DDT confermato. Ora puoi scaricare il PDF.')).toBeTruthy();
 });
});
