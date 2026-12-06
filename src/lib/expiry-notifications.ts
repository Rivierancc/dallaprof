import { z } from 'zod';
import { expiryAlert, expiryLabel, type ProductExpiry } from './product-expiry';

export const EXPIRY_SETTINGS_KEY = 'productExpiryNotifications';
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
  const { [EXPIRY_SETTINGS_KEY]: privateContacts, ...publicSettings } = settingsObject(value);
  void privateContacts;
  return publicSettings;
}
export function expiryWhatsAppLink(phoneNumber: string, rows: ProductExpiry[], today: string): string | null {
  const valid = phone.safeParse(phoneNumber);
  const due = rows.filter(row => expiryAlert(row, today));
  if (!valid.success || !valid.data || !due.length) return null;
  const message = ['Scadenziario prodotti', ...due.map(row => `${row.product_name}${row.batch ? ` · Lotto ${row.batch}` : ''}${row.quantity ? ` · ${row.quantity}` : ''} — ${expiryLabel(row.expiry_date, today)} (${row.expiry_date})`) ].join('\n');
  return `https://wa.me/${valid.data.replace(/^\+/, '')}?text=${encodeURIComponent(message)}`;
}