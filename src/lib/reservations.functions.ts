import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { cleanCashMode } from '@/lib/cash-bank';
import {
  cleanReservationItems,
  itemsTotalEstimate,
  type ReservationItem,
  type ReservationKind,
  type ReservationRecord,
  type ReservationRemindMode,
  type ReservationStatus,
} from '@/lib/reservations';
import type { Json } from '@/integrations/supabase/types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

const cleanKind = (v: unknown): ReservationKind => (v === 'product' ? 'product' : 'table');
const cleanStatus = (v: unknown): ReservationStatus =>
  v === 'seated' || v === 'completed' || v === 'cancelled' ? v : 'confirmed';
const cleanRemind = (v: unknown): ReservationRemindMode =>
  v === 'before_30' || v === 'before_60' || v === 'before_120' || v === 'none' ? v : 'opening';

const reservationDb = createServerOnlyFn(async () => {
  const { requireStaff } = await import('@/lib/staff.server');
  await requireStaff();
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off') throw new Error('Cassa non abilitata per questo locale.');
  if (data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) {
    throw new Error('Licenza del locale scaduta.');
  }
  return db;
});

function mapRow(r: Record<string, unknown>): ReservationRecord {
  return {
    id: String(r['id'] ?? ''),
    kind: cleanKind(r['kind']),
    reservation_date: String(r['reservation_date'] ?? ''),
    reservation_time: String(r['reservation_time'] ?? '12:00'),
    customer_name: String(r['customer_name'] ?? ''),
    customer_phone: String(r['customer_phone'] ?? ''),
    guests: Math.max(1, Number(r['guests']) || 2),
    items: cleanReservationItems(r['items']),
    deposit: Number(r['deposit']) || 0,
    total_estimate: Number(r['total_estimate']) || 0,
    notes: String(r['notes'] ?? ''),
    remind_mode: cleanRemind(r['remind_mode']),
    status: cleanStatus(r['status']),
  };
}

export const listReservations = createServerFn({ method: 'GET' })
  .inputValidator((d: { from: string; to: string }) => {
    const from = typeof d?.from === 'string' && DATE_RE.test(d.from) ? d.from : '';
    const to = typeof d?.to === 'string' && DATE_RE.test(d.to) ? d.to : '';
    if (!from || !to) throw new Error('Intervallo date non valido.');
    return { from, to };
  })
  .handler(async ({ data }) => {
    const db = await reservationDb();
    const [res, banner] = await Promise.all([
      db
        .from('venue_reservations')
        .select('id,kind,reservation_date,reservation_time,customer_name,customer_phone,guests,items,deposit,total_estimate,notes,remind_mode,status')
        .gte('reservation_date', data.from)
        .lte('reservation_date', data.to)
        .order('reservation_date', { ascending: true })
        .order('reservation_time', { ascending: true })
        .limit(500),
      db.from('kiosk_banner').select('reservation_lead_days').maybeSingle(),
    ]);
    if (res.error) throw new Error('Impossibile caricare le prenotazioni.');
    const leadDays = Math.max(0, Math.min(60, Number(banner.data?.reservation_lead_days ?? 2)));
    return {
      reservations: (res.data ?? []).map((r) => mapRow(r as unknown as Record<string, unknown>)),
      leadDays,
    };
  });

export interface SaveReservationInput {
  id?: string;
  kind: ReservationKind;
  reservation_date: string;
  reservation_time: string;
  customer_name: string;
  customer_phone?: string;
  guests?: number;
  items?: ReservationItem[];
  deposit?: number;
  notes?: string;
  remind_mode?: ReservationRemindMode;
  status?: ReservationStatus;
}

export const saveReservation = createServerFn({ method: 'POST' })
  .inputValidator((d: SaveReservationInput) => {
    const customer_name = String(d?.customer_name ?? '').trim().slice(0, 120);
    if (!customer_name) throw new Error('Inserisci il nome del cliente.');
    if (!DATE_RE.test(String(d?.reservation_date ?? ''))) throw new Error('Data non valida.');
    if (!TIME_RE.test(String(d?.reservation_time ?? ''))) throw new Error('Orario non valido.');
    const kind = cleanKind(d?.kind);
    const items = kind === 'product' ? cleanReservationItems(d?.items) : [];
    if (kind === 'product' && items.length === 0) throw new Error('Aggiungi almeno un prodotto ordinato.');
    const guests = Math.max(1, Math.min(200, Math.round(Number(d?.guests) || 2)));
    const deposit = Math.max(0, Math.round((Number(d?.deposit) || 0) * 100) / 100);
    const total_estimate = kind === 'product' ? itemsTotalEstimate(items) : 0;
    return {
      ...(d?.id ? { id: String(d.id).trim() } : {}),
      kind,
      reservation_date: d.reservation_date,
      reservation_time: d.reservation_time,
      customer_name,
      customer_phone: String(d?.customer_phone ?? '').trim().slice(0, 40),
      guests,
      items,
      deposit,
      total_estimate,
      notes: String(d?.notes ?? '').trim().slice(0, 500),
      remind_mode: cleanRemind(d?.remind_mode),
      status: cleanStatus(d?.status),
    };
  })
  .handler(async ({ data }) => {
    const db = await reservationDb();
    const { currentVenueId } = await import('@/lib/venue.server');
    const payload = {
      kind: data.kind,
      reservation_date: data.reservation_date,
      reservation_time: data.reservation_time,
      customer_name: data.customer_name,
      customer_phone: data.customer_phone,
      guests: data.guests,
      items: data.items as unknown as NonNullable<Json>,
      deposit: data.deposit,
      total_estimate: data.total_estimate,
      notes: data.notes,
      remind_mode: data.remind_mode,
      status: data.status,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { data: updated, error } = await db
        .from('venue_reservations')
        .update(payload)
        .eq('id', data.id)
        .select('id,kind,reservation_date,reservation_time,customer_name,customer_phone,guests,items,deposit,total_estimate,notes,remind_mode,status')
        .single();
      if (error || !updated) throw new Error('Impossibile aggiornare la prenotazione.');
      return mapRow(updated as unknown as Record<string, unknown>);
    }
    const { data: inserted, error } = await db
      .from('venue_reservations')
      .insert({ ...payload, venue_id: await currentVenueId() })
      .select('id,kind,reservation_date,reservation_time,customer_name,customer_phone,guests,items,deposit,total_estimate,notes,remind_mode,status')
      .single();
    if (error || !inserted) throw new Error('Impossibile salvare la prenotazione.');
    return mapRow(inserted as unknown as Record<string, unknown>);
  });

export const setReservationStatus = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string; status: ReservationStatus }) => {
    const id = String(d?.id ?? '').trim();
    if (!id) throw new Error('Prenotazione non trovata.');
    return { id, status: cleanStatus(d?.status) };
  })
  .handler(async ({ data }) => {
    const db = await reservationDb();
    const { error } = await db
      .from('venue_reservations')
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq('id', data.id);
    if (error) throw new Error('Impossibile aggiornare lo stato.');
    return { ok: true as const };
  });

export const deleteReservation = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string }) => {
    const id = String(d?.id ?? '').trim();
    if (!id) throw new Error('Prenotazione non trovata.');
    return { id };
  })
  .handler(async ({ data }) => {
    const db = await reservationDb();
    const { error } = await db.from('venue_reservations').delete().eq('id', data.id);
    if (error) throw new Error('Impossibile eliminare la prenotazione.');
    return { ok: true as const };
  });

export const setReservationLeadDays = createServerFn({ method: 'POST' })
  .inputValidator((d: { leadDays: number }) => {
    const leadDays = Math.max(0, Math.min(60, Math.round(Number(d?.leadDays) || 0)));
    return { leadDays };
  })
  .handler(async ({ data }) => {
    const db = await reservationDb();
    const { error } = await db.from('kiosk_banner').update({ reservation_lead_days: data.leadDays });
    if (error) throw new Error('Impossibile salvare i giorni di anticipo.');
    return { leadDays: data.leadDays };
  });