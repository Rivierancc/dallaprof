import type { DdtDocument } from './ddt';
import { ddtPayloadSchema } from './ddt';
export async function ddtDb() {
  await (await import('./staff.server')).requireManager();
  const db = await (await import('./venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,invoice_mode,status,expires_at').single();
  const { cleanCashMode } = await import('./cash-bank');
  const { invoiceAllowed } = await import('./invoices');
  const today = new Date().toISOString().slice(0, 10);
  if (error || !data || (cleanCashMode(data.cash_mode) === 'off' && !invoiceAllowed(data.invoice_mode, data.status, data.expires_at, today)) || data.status === 'expired' || (data.expires_at && data.expires_at < today)) throw new Error('Cassa non abilitata o licenza scaduta.');
  return db;
}
export function ddtRow(row: { id: string; document_date: string; status: string; year: number | null; number: number | null; custom_number: number | null; revision: number; payload: unknown }): DdtDocument {
  return { id: row.id, date: row.document_date, status: row.status === 'issued' ? 'issued' : row.status === 'cancelled' ? 'cancelled' : 'draft', year: row.year, number: row.number, customNumber: row.custom_number, revision: row.revision, payload: ddtPayloadSchema.parse(row.payload) };
}
