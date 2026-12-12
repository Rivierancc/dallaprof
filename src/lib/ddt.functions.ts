import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { Json } from '@/integrations/supabase/types';
import { ddtNumberSchema, ddtNumberTaken, ddtSaveSchema, ddtYear, type DdtDocument } from './ddt';
export const listDdtDocuments = createServerFn({ method: 'GET' }).handler(async (): Promise<DdtDocument[]> => {
  const { ddtDb, ddtRow } = await import('./ddt.server');
  const db = await ddtDb();
  const { data, error } = await db.from('venue_ddt_documents').select('*').order('document_date', { ascending: false }).order('created_at', { ascending: false }).limit(500);
  if (error) throw new Error('Impossibile caricare i DDT.');
  return (data ?? []).map(ddtRow);
});
export const saveDdtDocument = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => ddtSaveSchema.parse(v)).handler(async ({ data }) => {
  const { ddtDb, ddtRow } = await import('./ddt.server');
  const db = await ddtDb();
  const fields = { document_date: data.date, payload: data.payload as unknown as { [key: string]: Json }, status: data.issue ? 'issued' : 'draft', custom_number: data.number };
  const year = ddtYear(data.date);
  if (data.number) {
    const { data: taken } = await db.from('venue_ddt_documents').select('id').eq('year', year).eq('number', data.number).limit(1);
    if (taken?.length) throw new Error(ddtNumberTaken(data.number, year));
  }
  const query = data.id ? db.from('venue_ddt_documents').update(fields).eq('id', data.id).eq('revision', data.revision).eq('status', 'draft') : db.from('venue_ddt_documents').insert({ ...fields, venue_id: await (await import('./venue.server')).currentVenueId() });
  const { data: row, error } = await query.select('*').maybeSingle();
  if (error?.code === '23505' && data.number) throw new Error(ddtNumberTaken(data.number, year));
  if (error || !row) throw new Error('DDT non salvato: potrebbe essere stato aggiornato da un’altra postazione. Riaprilo dall’archivio.');
  return ddtRow(row);
});
export const cancelDdtDocument = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => z.object({ id: z.string().uuid(), revision: z.number().int().positive() }).parse(v)).handler(async ({ data }) => {
  const { ddtDb, ddtRow } = await import('./ddt.server');
  const db = await ddtDb();
  const { data: row, error } = await db.from('venue_ddt_documents').update({ status: 'cancelled' }).eq('id', data.id).eq('revision', data.revision).eq('status', 'issued').select('*').maybeSingle();
  if (error || !row) throw new Error('DDT non annullato. Riaprilo dall’archivio e riprova.');
  return ddtRow(row);
});
export const deleteDdtDocument = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => z.object({ id: z.string().uuid(), revision: z.number().int().positive() }).parse(v)).handler(async ({ data }) => {
  const { ddtDb } = await import('./ddt.server');
  const db = await ddtDb();
  const { data: row, error } = await db.from('venue_ddt_documents').delete().eq('id', data.id).eq('revision', data.revision).select('id').maybeSingle();
  if (error || !row) throw new Error('DDT non eliminato: potrebbe essere stato modificato da un’altra postazione. Riaprilo dall’archivio e riprova.');
  return { id: row.id };
});
export const renumberDdtDocument = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => z.object({ id: z.string().uuid(), revision: z.number().int().positive(), number: ddtNumberSchema }).parse(v)).handler(async ({ data }) => {
  const { ddtDb, ddtRow } = await import('./ddt.server');
  const db = await ddtDb();
  const { data: row, error } = await db.from('venue_ddt_documents').update({ number: data.number }).eq('id', data.id).eq('revision', data.revision).eq('status', 'issued').select('*').maybeSingle();
  if (error?.code === '23505') throw new Error(`Il numero ${data.number} è già usato da un altro DDT dello stesso anno. Scegline uno diverso.`);
  if (error || !row) throw new Error('Numero non cambiato. Riapri il DDT dall’archivio e riprova.');
  return ddtRow(row);
});
export const nextDdtNumber = createServerFn({ method: 'GET' }).inputValidator((v: unknown) => z.object({ year: z.number().int().min(2000).max(2200) }).parse(v)).handler(async ({ data }) => {
  const { ddtDb } = await import('./ddt.server');
  const db = await ddtDb();
  const { data: rows, error } = await db.from('venue_ddt_documents').select('number').eq('year', data.year).order('number', { ascending: false }).limit(1);
  if (error) throw new Error('Numerazione non disponibile.');
  return (rows?.[0]?.number ?? 0) + 1;
});

export const ddtStatus = createServerFn({ method: 'GET' }).handler(async () => {
  const { venueAdmin } = await import('./venue.server');
  const { managerStatus } = await import('./staff.server');
  const { cleanCashMode } = await import('./cash-bank');
  const { invoiceAllowed } = await import('./invoices');
  const { data } = await (await venueAdmin()).from('license').select('cash_mode,invoice_mode,status,expires_at,business_name').single();
  const today = new Date().toISOString().slice(0, 10);
  const active = !!data && data.status !== 'expired' && (!data.expires_at || data.expires_at >= today);
  const invoicesEnabled = !!data && invoiceAllowed(data.invoice_mode, data.status, data.expires_at, today);
  const cashLink = active && cleanCashMode(data?.cash_mode) !== 'off';
  const enabled = cashLink || invoicesEnabled;
  return { enabled, unlocked: enabled && (await managerStatus()).unlocked, invoicesEnabled, cashLink, name: enabled ? data?.business_name ?? '' : '' };
});
export const ddtContacts = createServerFn({ method: 'GET' }).handler(async () => {
  const { ddtDb } = await import('./ddt.server');
  const { partySchema, sellerSchema, EMPTY_SELLER, invoiceAllowed } = await import('./invoices');
  const db = await ddtDb();
  const { data: license } = await db.from('license').select('invoice_profile,invoice_mode,status,expires_at').single();
  const enabled = !!license && invoiceAllowed(license.invoice_mode, license.status, license.expires_at, new Date().toISOString().slice(0, 10));
  const seller = sellerSchema.safeParse(license?.invoice_profile);
  if (!enabled) return { seller: EMPTY_SELLER, clients: [] };
  const { data, error } = await db.from('invoice_clients').select('id,profile').order('updated_at', { ascending: false }).limit(200);
  if (error) throw new Error('Anagrafica non disponibile.');
  return { seller: seller.success ? seller.data : EMPTY_SELLER, clients: (data ?? []).map(c => ({ id: c.id, profile: partySchema.parse(c.profile) })) };
});
