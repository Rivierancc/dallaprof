export type ReservationKind = 'table' | 'product';
export type ReservationStatus = 'confirmed' | 'seated' | 'completed' | 'cancelled';
export type ReservationRemindMode = 'opening' | 'before_30' | 'before_60' | 'before_120' | 'none';
export type CalendarViewMode = 'day' | 'week' | 'month';

export interface ReservationItem {
  name: string;
  qty: number;
  price: number;
}

export interface ReservationRecord {
  id: string;
  kind: ReservationKind;
  reservation_date: string; // YYYY-MM-DD
  reservation_time: string; // HH:MM
  customer_name: string;
  customer_phone: string;
  guests: number;
  items: ReservationItem[];
  deposit: number;
  total_estimate: number;
  notes: string;
  remind_mode: ReservationRemindMode;
  status: ReservationStatus;
}

export const REMIND_MODE_LABELS: Record<ReservationRemindMode, string> = {
  opening: 'All’apertura cassa',
  before_30: '30 min prima',
  before_60: '1 ora prima',
  before_120: '2 ore prima',
  none: 'Nessun avviso',
};

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  confirmed: 'Confermata',
  seated: 'Arrivato / In corso',
  completed: 'Completata',
  cancelled: 'Annullata',
};

export const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'] as const;
const MONTH_NAMES = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'] as const;

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return new Date();
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
}

export function addDaysIso(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function addMonthsIso(iso: string, months: number): string {
  const d = parseIsoDate(iso);
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  return toIsoDate(d);
}

export function daysUntilDate(targetIso: string, todayIso: string): number {
  const a = parseIsoDate(todayIso).getTime();
  const b = parseIsoDate(targetIso).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function isLeadDaysShort(kind: ReservationKind, reservationDate: string, todayIso: string, leadDays: number): boolean {
  if (kind !== 'product' || leadDays <= 0) return false;
  return daysUntilDate(reservationDate, todayIso) < leadDays;
}

export function weekDatesFor(anchorIso: string): string[] {
  const d = parseIsoDate(anchorIso);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  const monday = new Date(d);
  monday.setDate(d.getDate() - dow);
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    return toIsoDate(cur);
  });
}

export function monthGridFor(anchorIso: string): { date: string; inMonth: boolean }[] {
  const d = parseIsoDate(anchorIso);
  const year = d.getFullYear();
  const month = d.getMonth();
  const first = new Date(year, month, 1, 12, 0, 0, 0);
  const startOffset = (first.getDay() + 6) % 7;
  const lastDay = new Date(year, month + 1, 0, 12, 0, 0, 0).getDate();
  const totalCells = startOffset + lastDay <= 35 ? 35 : 42;
  const start = new Date(year, month, 1 - startOffset, 12, 0, 0, 0);
  return Array.from({ length: totalCells }, (_, i) => {
    const cur = new Date(start);
    cur.setDate(start.getDate() + i);
    return { date: toIsoDate(cur), inMonth: cur.getMonth() === month };
  });
}

export function formatItalianDate(iso: string): string {
  const d = parseIsoDate(iso);
  const dow = WEEKDAY_SHORT[(d.getDay() + 6) % 7] ?? '';
  const month = MONTH_NAMES[d.getMonth()] ?? '';
  return `${dow} ${d.getDate()} ${month} ${d.getFullYear()}`;
}

export function formatMonthTitle(iso: string): string {
  const d = parseIsoDate(iso);
  return `${MONTH_NAMES[d.getMonth()] ?? ''} ${d.getFullYear()}`;
}

export function cleanReservationItems(raw: unknown): ReservationItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ReservationItem[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const name = typeof r['name'] === 'string' ? r['name'].trim().slice(0, 120) : '';
    if (!name) continue;
    const qty = Math.max(1, Math.min(999, Math.round(Number(r['qty']) || 1)));
    const price = Math.max(0, Math.round((Number(r['price']) || 0) * 100) / 100);
    out.push({ name, qty, price });
  }
  return out;
}

export function itemsTotalEstimate(items: ReservationItem[]): number {
  return Math.round(items.reduce((sum, it) => sum + it.qty * it.price, 0) * 100) / 100;
}

export function reservationTimestampMs(res: Pick<ReservationRecord, 'reservation_date' | 'reservation_time'>): number {
  const d = parseIsoDate(res.reservation_date);
  const m = /^(\d{1,2}):(\d{2})$/.exec(res.reservation_time.trim());
  const hh = m ? Math.min(23, Math.max(0, Number(m[1]))) : 12;
  const mm = m ? Math.min(59, Math.max(0, Number(m[2]))) : 0;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0, 0).getTime();
}

export function isReservationAlertDue(res: ReservationRecord, nowMs: number, todayIso: string): boolean {
  if (res.status !== 'confirmed' && res.status !== 'seated') return false;
  if (res.reservation_date !== todayIso) return false;
  if (res.remind_mode === 'none') return false;
  if (res.remind_mode === 'opening') return true;
  const targetMs = reservationTimestampMs(res);
  const offsetMin = res.remind_mode === 'before_30' ? 30 : res.remind_mode === 'before_60' ? 60 : 120;
  return nowMs >= targetMs - offsetMin * 60_000;
}

export type SnoozePreset = 'plus_15' | 'plus_30' | 'plus_60' | 'plus_120' | 'custom';

export function computeSnoozeUntilMs(preset: SnoozePreset, now: Date, customHHMM?: string): number {
  const base = now.getTime();
  if (preset === 'plus_15') return base + 15 * 60_000;
  if (preset === 'plus_30') return base + 30 * 60_000;
  if (preset === 'plus_60') return base + 60 * 60_000;
  if (preset === 'plus_120') return base + 120 * 60_000;
  const m = /^(\d{1,2}):(\d{2})$/.exec((customHHMM ?? '').trim());
  if (!m) return base + 30 * 60_000;
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(m[1]), Number(m[2]), 0, 0).getTime();
  return target > base ? target : base + 5 * 60_000;
}

export function rangeForCalendar(view: CalendarViewMode, anchorIso: string): { from: string; to: string } {
  if (view === 'day') return { from: anchorIso, to: anchorIso };
  if (view === 'week') {
    const days = weekDatesFor(anchorIso);
    return { from: days[0] ?? anchorIso, to: days[6] ?? anchorIso };
  }
  const cells = monthGridFor(anchorIso);
  return { from: cells[0]?.date ?? anchorIso, to: cells[cells.length - 1]?.date ?? anchorIso };
}