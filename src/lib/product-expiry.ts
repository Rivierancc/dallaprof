import { z } from 'zod';

export const DEFAULT_EXPIRY_ALERT_DAYS = 3;
export const MIN_EXPIRY_ALERT_DAYS = 1;
export const MAX_EXPIRY_ALERT_DAYS = 365;

export interface ProductExpiry {
  id: string;
  product_name: string;
  batch: string;
  quantity: string;
  expiry_date: string;
  alert_lead_days: number;
  notes: string;
  status: 'active' | 'used' | 'discarded';
}

export function cleanAlertLeadDays(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(n) && n >= MIN_EXPIRY_ALERT_DAYS && n <= MAX_EXPIRY_ALERT_DAYS ? n : DEFAULT_EXPIRY_ALERT_DAYS;
}

export function validExpiryDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const productExpirySchema = z.object({
  id: z.string().uuid().optional(),
  product_name: z.string().trim().min(1).max(120),
  batch: z.string().trim().max(120),
  quantity: z.string().trim().max(80),
  expiry_date: z.string().refine(validExpiryDate, 'Data di scadenza non valida'),
  alert_lead_days: z.number().int('Inserisci un numero intero di giorni').min(MIN_EXPIRY_ALERT_DAYS, 'Inserisci almeno 1 giorno di anticipo').max(MAX_EXPIRY_ALERT_DAYS, 'Massimo 365 giorni di anticipo').default(DEFAULT_EXPIRY_ALERT_DAYS),
  notes: z.string().trim().max(500),
  status: z.enum(['active', 'used', 'discarded']),
});

export function expiryDays(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
}

export function expiryAlert(item: ProductExpiry, today: string): 'warning' | 'danger' | null {
  if (item.status !== 'active') return null;
  const days = expiryDays(item.expiry_date, today);
  if (days <= 0) return 'danger';
  return days <= cleanAlertLeadDays(item.alert_lead_days) ? 'warning' : null;
}

export function expiryLabel(date: string, today: string): string {
  const days = expiryDays(date, today);
  if (days < 0) return `Scaduto da ${-days} giorni`;
  if (days === 0) return 'ATTENZIONE · Scade oggi';
  return days === 1 ? 'Scade domani' : `Scade tra ${days} giorni`;
}

export function expiryAlertKey(item: ProductExpiry, today: string): string {
  return `${today}:${item.id}:${item.expiry_date}`;
}

/** Data di scadenza accettata su una voce di Scorte: una data vera con un anno plausibile, così le cifre scritte a metà non vengono salvate. */
export function validStockExpiry(value: string): boolean {
  return validExpiryDate(value) && value >= '2000-01-01' && value <= '2100-12-31';
}

/** Scadenza scritta su una voce di Scorte: rossa dal giorno della scadenza, gialla nei giorni di anticipo, nessun avviso se è lontana o non impostata. */
export function stockExpiryAlert(date: string | null | undefined, today: string, leadDays = DEFAULT_EXPIRY_ALERT_DAYS): 'warning' | 'danger' | null {
  if (!date || !validExpiryDate(date)) return null;
  const days = expiryDays(date, today);
  if (days <= 0) return 'danger';
  return days <= leadDays ? 'warning' : null;
}
