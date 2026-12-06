import { describe, expect, it } from 'vitest';
import {
  computeSnoozeUntilMs,
  daysUntilDate,
  isLeadDaysShort,
  isReservationAlertDue,
  monthGridFor,
  weekDatesFor,
  type ReservationRecord,
} from './reservations';

const baseReservation = (overrides: Partial<ReservationRecord> = {}): ReservationRecord => ({
  id: 'res-1',
  kind: 'product',
  reservation_date: '2026-12-06',
  reservation_time: '19:00',
  customer_name: 'Marco Rossi',
  customer_phone: '3331234567',
  guests: 1,
  items: [{ name: 'Torta', qty: 1, price: 35 }],
  deposit: 10,
  total_estimate: 35,
  notes: '',
  remind_mode: 'opening',
  status: 'confirmed',
  ...overrides,
});

describe('reservations calendar and reminders', () => {
  it('computes Monday-to-Sunday week dates', () => {
    // 2026-12-06 is Sunday
    const week = weekDatesFor('2026-12-06');
    expect(week).toHaveLength(7);
    expect(week[0]).toBe('2026-11-30');
    expect(week[6]).toBe('2026-12-06');
  });

  it('builds a full Monday-aligned month grid', () => {
    const grid = monthGridFor('2026-12-06');
    expect(grid.length === 35 || grid.length === 42).toBe(true);
    const inMonth = grid.filter((c) => c.inMonth);
    expect(inMonth).toHaveLength(31);
    expect(inMonth[0]?.date).toBe('2026-12-01');
    expect(inMonth[30]?.date).toBe('2026-12-31');
  });

  it('flags short lead days only for product reservations', () => {
    expect(daysUntilDate('2026-12-08', '2026-12-06')).toBe(2);
    expect(isLeadDaysShort('product', '2026-12-07', '2026-12-06', 2)).toBe(true);
    expect(isLeadDaysShort('product', '2026-12-08', '2026-12-06', 2)).toBe(false);
    expect(isLeadDaysShort('table', '2026-12-06', '2026-12-06', 2)).toBe(false);
  });

  it('evaluates alert due time by remind_mode and status', () => {
    const today = '2026-12-06';
    const at1730 = new Date(2026, 11, 6, 17, 30, 0, 0).getTime();
    const at1810 = new Date(2026, 11, 6, 18, 10, 0, 0).getTime();

    expect(isReservationAlertDue(baseReservation({ remind_mode: 'opening' }), at1730, today)).toBe(true);
    expect(isReservationAlertDue(baseReservation({ remind_mode: 'before_60' }), at1730, today)).toBe(false);
    expect(isReservationAlertDue(baseReservation({ remind_mode: 'before_60' }), at1810, today)).toBe(true);
    expect(isReservationAlertDue(baseReservation({ remind_mode: 'none' }), at1810, today)).toBe(false);
    expect(isReservationAlertDue(baseReservation({ status: 'cancelled' }), at1810, today)).toBe(false);
    expect(isReservationAlertDue(baseReservation({ status: 'completed' }), at1810, today)).toBe(false);
  });

  it('computes snooze targets for quick intervals and custom HH:MM', () => {
    const now = new Date(2026, 11, 6, 10, 0, 0, 0);
    expect(computeSnoozeUntilMs('plus_15', now)).toBe(now.getTime() + 15 * 60_000);
    expect(computeSnoozeUntilMs('plus_60', now)).toBe(now.getTime() + 60 * 60_000);
    const custom = computeSnoozeUntilMs('custom', now, '11:30');
    expect(custom).toBe(new Date(2026, 11, 6, 11, 30, 0, 0).getTime());
  });
});