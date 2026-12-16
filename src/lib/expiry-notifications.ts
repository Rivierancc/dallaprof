import { z } from 'zod';
import { expiryAlert, expiryLabel, type ProductExpiry } from './product-expiry';
import { RECIPES_SETTINGS_KEY } from './recipes';

export const EXPIRY_SETTINGS_KEY = 'productExpiryNotifications';
export const EXPIRY_EMAIL_STATE_KEY = 'productExpiryEmailState';
const phone = z.string().trim().transform(value => value.replace(/[\s()-]/g, '')).refine(value => !value || /^\+?[1-9]\d{6,14}$/.test(value), 'Numero WhatsApp non valido');
export const expiryNotificationSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).refine(value => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Indirizzo email non valido'),
  phone1: phone,
  phone2: phone,
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Orario non valido'),
});
export type ExpiryNotificationSettings = z.infer<typeof expiryNotificationSchema>;
export function cleanExpiryNotifications(value: unknown): ExpiryNotificationSettings {
  const parsed = expiryNotificationSchema.safeParse(value);
  return parsed.success ? parsed.data : { email: '', phone1: '', phone2: '', time: '07:30' };
}
export function settingsObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function publicBannerSettings(value: unknown): Record<string, unknown> {
  const { [EXPIRY_SETTINGS_KEY]: privateContacts, [EXPIRY_EMAIL_STATE_KEY]: privateEmailState, [RECIPES_SETTINGS_KEY]: privateRecipes, ...publicSettings } = settingsObject(value);
  void privateContacts;
  void privateEmailState; void privateRecipes;
  return publicSettings;
}
export function readLastExpiryEmailDate(settings: unknown): string | null {
  const raw = settingsObject(settingsObject(settings)[EXPIRY_EMAIL_STATE_KEY])['lastSentDate'];
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}
export function romeNow(now = new Date()): { today: string; hhmm: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  const hh = get('hour') === '24' ? '00' : get('hour');
  return { today: `${get('year')}-${get('month')}-${get('day')}`, hhmm: `${hh}:${get('minute')}` };
}
const escHtml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function buildExpiryEmail(rows: ProductExpiry[], today: string, venueName: string, isTest = false) {
  const due = rows.filter(row => expiryAlert(row, today) !== null).sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
  if (!isTest && !due.length) return null;
  const danger = due.filter(row => expiryAlert(row, today) === 'danger');
  const warning = due.filter(row => expiryAlert(row, today) === 'warning');
  const line = (row: ProductExpiry) => `${row.product_name}${row.batch ? ` · Lotto ${row.batch}` : ''}${row.quantity ? ` · ${row.quantity}` : ''} — ${expiryLabel(row.expiry_date, today)} (${row.expiry_date})${row.notes ? ` · ${row.notes}` : ''}`;
  const subject = !due.length
    ? `Prova scadenziario ${venueName} — Invio email attivo`
    : `${isTest ? '[PROVA] ' : ''}${danger.length ? '⚠️ ' : ''}Scadenziario ${venueName}: ${danger.length ? `${danger.length} urgenti` : ''}${danger.length && warning.length ? ' e ' : ''}${warning.length ? `${warning.length} in arrivo` : ''}`;
  const textParts = [
    isTest ? `Email di prova dello scadenziario di ${venueName} (${today}).` : `Riepilogo scadenziario prodotti di ${venueName} (${today}).`,
    ...(!due.length ? ['', 'Nessun prodotto in allerta scadenza oggi.'] : []),
    ...(danger.length ? ['', 'ATTENZIONE · Scadono oggi o scaduti:', ...danger.map(r => `- ${line(r)}`)] : []),
    ...(warning.length ? ['', 'Prossimi alla scadenza:', ...warning.map(r => `- ${line(r)}`)] : []),
  ];
  const section = (title: string, color: string, items: ProductExpiry[]) => items.length
    ? `<h2 style="margin:20px 0 8px;font-size:16px;color:${color}">${escHtml(title)}</h2><ul style="margin:0;padding-left:20px">${items.map(r => `<li style="margin:6px 0">${escHtml(line(r))}</li>`).join('')}</ul>`
    : '';
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.5;color:#111"><h1 style="margin:0 0 8px;font-size:20px">${escHtml(isTest ? `Prova scadenziario · ${venueName}` : `Scadenziario prodotti · ${venueName}`)}</h1><p style="margin:0 0 12px;color:#555">Data di riferimento: ${escHtml(today)}</p>${!due.length ? '<p>Nessun prodotto in allerta scadenza oggi. L’invio automatico è configurato correttamente.</p>' : ''}${section('ATTENZIONE · Scadono oggi o scaduti', '#b91c1c', danger)}${section('Prossimi alla scadenza', '#b45309', warning)}</div>`;
  return { subject, text: textParts.join('\n'), html, dueCount: due.length };
}
export function expiryWhatsAppLink(phoneNumber: string, rows: ProductExpiry[], today: string): string | null {
  const valid = phone.safeParse(phoneNumber);
  const due = rows.filter(row => expiryAlert(row, today));
  if (!valid.success || !valid.data || !due.length) return null;
  const message = ['Scadenziario prodotti', ...due.map(row => `${row.product_name}${row.batch ? ` · Lotto ${row.batch}` : ''}${row.quantity ? ` · ${row.quantity}` : ''} — ${expiryLabel(row.expiry_date, today)} (${row.expiry_date})`) ].join('\n');
  return `https://wa.me/${valid.data.replace(/^\+/, '')}?text=${encodeURIComponent(message)}`;
}
