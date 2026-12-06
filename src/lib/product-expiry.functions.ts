import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { cleanCashMode } from './cash-bank';
import { cleanAlertLeadDays, productExpirySchema, type ProductExpiry } from './product-expiry';
import { buildExpiryEmail, cleanExpiryNotifications, EXPIRY_SETTINGS_KEY, expiryNotificationSchema, readLastExpiryEmailDate, romeNow, settingsObject, type ExpiryNotificationSettings } from './expiry-notifications';
import { MAIN_VENUE } from './venue';

const expiryDb = createServerOnlyFn(async (write: boolean) => {
  const { requireManager, staffStatus, managerStatus } = await import('@/lib/staff.server');
  if (write) await requireManager();
  else if (!(await staffStatus()).unlocked && !(await managerStatus()).unlocked) return null;
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off' || data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) throw new Error('Cassa non abilitata o licenza scaduta.');
  return db;
});

export const listProductExpiries = createServerFn({ method: 'GET' }).handler(async (): Promise<ProductExpiry[]> => {
  const db = await expiryDb(false);
  if (!db) return [];
  const { data, error } = await db.from('venue_product_expiries').select('id,product_name,batch,quantity,expiry_date,alert_lead_days,notes,status').order('expiry_date').limit(1000);
  if (error) throw new Error('Impossibile caricare lo scadenziario.');
  return (data ?? []).map(row => ({ ...row, alert_lead_days: cleanAlertLeadDays(row.alert_lead_days), status: row.status === 'used' || row.status === 'discarded' ? row.status : 'active' }));
});

export const getExpiryNotifications = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await expiryDb(false);
  if (!db) return null;
  const { data, error } = await db.from('kiosk_banner').select('settings').single();
  if (error) throw new Error('Impostazioni avvisi non disponibili.');
  const { currentSlug } = await import('@/lib/venue.server');
  return {
    ...cleanExpiryNotifications(settingsObject(data?.settings)[EXPIRY_SETTINGS_KEY]),
    emailEnabled: currentSlug() === MAIN_VENUE,
    lastSentDate: readLastExpiryEmailDate(data?.settings),
  };
});

export const saveExpiryNotifications = createServerFn({ method: 'POST' })
  .inputValidator((input: ExpiryNotificationSettings) => expiryNotificationSchema.parse(input))
  .handler(async ({ data }) => {
    await expiryDb(true);
    const { writeBannerSettings } = await import('./banner-settings.server');
    await writeBannerSettings(data, true);
    return { ok: true };
  });

export const sendTestExpiryEmail = createServerFn({ method: 'POST' }).handler(async () => {
  const db = await expiryDb(true);
  if (!db) throw new Error('Accesso non autorizzato.');
  const { currentSlug, venueBySlug } = await import('@/lib/venue.server');
  if (currentSlug() !== MAIN_VENUE) throw new Error('Invio email automatico attivo solo per Dalla Prof.');
  const { data: banner, error: bErr } = await db.from('kiosk_banner').select('settings').single();
  if (bErr) throw new Error('Impostazioni avvisi non disponibili.');
  const notif = cleanExpiryNotifications(settingsObject(banner?.settings)[EXPIRY_SETTINGS_KEY]);
  if (!notif.email) throw new Error('Inserisci e salva prima un indirizzo email.');
  const { data: rows, error: rErr } = await db.from('venue_product_expiries').select('id,product_name,batch,quantity,expiry_date,alert_lead_days,notes,status').eq('status', 'active').order('expiry_date').limit(1000);
  if (rErr) throw new Error('Impossibile leggere lo scadenziario.');
  const list: ProductExpiry[] = (rows ?? []).map(row => ({ ...row, alert_lead_days: cleanAlertLeadDays(row.alert_lead_days), status: 'active' }));
  const venue = await venueBySlug(MAIN_VENUE);
  const { today } = romeNow();
  const mail = buildExpiryEmail(list, today, venue.name, true)!;
  const { sendEmails } = await import('@/lib/email.server');
  await sendEmails([{ to: notif.email, subject: mail.subject, text: mail.text, html: mail.html }]);
  return { ok: true as const, to: notif.email, dueCount: mail.dueCount };
});

export const saveProductExpiry = createServerFn({ method: 'POST' })
  .inputValidator((input: Omit<ProductExpiry, 'id' | 'alert_lead_days'> & { id?: string; alert_lead_days?: number }) => productExpirySchema.parse(input))
  .handler(async ({ data }) => {
    const db = await expiryDb(true);
    if (!db) throw new Error('Accesso non autorizzato.');
    const { id, ...fields } = data;
    const payload = { ...fields, updated_at: new Date().toISOString() };
    if (id) {
      const { error } = await db.from('venue_product_expiries').update(payload).eq('id', id).select('id').single();
      if (error) throw new Error('Impossibile aggiornare la scadenza.');
    } else {
      const { currentVenueId } = await import('@/lib/venue.server');
      const { error } = await db.from('venue_product_expiries').insert({ ...payload, venue_id: await currentVenueId() });
      if (error) throw new Error('Impossibile salvare la scadenza.');
    }
    return { ok: true };
  });