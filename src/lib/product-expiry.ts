import { z } from 'zod';

export interface ProductExpiry {
  id: string;
  product_name: string;
  batch: string;
  quantity: string;
  expiry_date: string;
  notes: string;
  status: 'active' | 'used' | 'discarded';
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
  return days <= 3 ? 'warning' : null;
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