import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { Json } from '@/integrations/supabase/types';
import { ddtSaveSchema, type DdtDocument } from './ddt';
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
  const fields = { document_date: data.date, payload: data.payload as unknown as { [key: string]: Json }, status: data.issue ? 'issued' : 'draft' };
  const query = data.id ? db.from('venue_ddt_documents').update(fields).eq('id', data.id).eq('revision', data.revision).eq('status', 'draft') : db.from('venue_ddt_documents').insert({ ...fields, venue_id: await (await import('./venue.server')).currentVenueId() });
  const { data: row, error } = await query.select('*').maybeSingle();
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
