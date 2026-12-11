import { describe, expect, it } from 'vitest';
import { stockExpiryAlert, validStockExpiry, expiryAlert, expiryAlertKey, expiryDays, validExpiryDate, productExpirySchema, type ProductExpiry } from './product-expiry';

const item: ProductExpiry = { id: 'lot-1', product_name: 'Latte', batch: 'L1', quantity: '2 litri', expiry_date: '2026-12-10', alert_lead_days: 3, notes: '', status: 'active' };
describe('product expiry reminders', () => {
  it('alerts three days before expiry', () => { expect(expiryDays(item.expiry_date, '2026-12-07')).toBe(3); expect(expiryAlert(item, '2026-12-07')).toBe('warning'); expect(expiryAlert(item, '2026-12-06')).toBeNull(); });
  it('repeats two days before expiry with a new daily key', () => { expect(expiryAlert(item, '2026-12-08')).toBe('warning'); expect(expiryAlertKey(item, '2026-12-08')).not.toBe(expiryAlertKey(item, '2026-12-07')); });
  it('repeats one day before expiry', () => { expect(expiryAlert(item, '2026-12-09')).toBe('warning'); expect(expiryAlertKey(item, '2026-12-09')).not.toBe(expiryAlertKey(item, '2026-12-08')); });
  it('signals danger on expiry day', () => { expect(expiryAlert(item, '2026-12-10')).toBe('danger'); });
  it('keeps overdue lots dangerous until handled', () => { expect(expiryAlert(item, '2026-12-11')).toBe('danger'); });
  it('stops reminders for used or discarded lots', () => { expect(expiryAlert({ ...item, status: 'used' }, '2026-12-10')).toBeNull(); expect(expiryAlert({ ...item, status: 'discarded' }, '2026-12-10')).toBeNull(); });
  it('respects custom alert lead days per product', () => {
    const slowReorder: ProductExpiry = { ...item, alert_lead_days: 7 };
    expect(expiryAlert(slowReorder, '2026-12-02')).toBeNull();
    expect(expiryAlert(slowReorder, '2026-12-03')).toBe('warning');
    expect(expiryAlert(slowReorder, '2026-12-10')).toBe('danger');
    const dailyFresh: ProductExpiry = { ...item, alert_lead_days: 1 };
    expect(expiryAlert(dailyFresh, '2026-12-08')).toBeNull();
    expect(expiryAlert(dailyFresh, '2026-12-09')).toBe('warning');
  });
  it('defaults alert_lead_days to 3 and rejects invalid lead days', () => {
    const { id: _id, alert_lead_days: _lead, ...withoutLead } = item;
    expect(productExpirySchema.parse(withoutLead).alert_lead_days).toBe(3);
    expect(productExpirySchema.safeParse({ ...withoutLead, alert_lead_days: 0 }).success).toBe(false);
    expect(productExpirySchema.safeParse({ ...withoutLead, alert_lead_days: -2 }).success).toBe(false);
    expect(productExpirySchema.safeParse({ ...withoutLead, alert_lead_days: 2.5 }).success).toBe(false);
    expect(productExpirySchema.safeParse({ ...withoutLead, alert_lead_days: 400 }).success).toBe(false);
  });
  it('rejects impossible dates and handles year rollover', () => { expect(validExpiryDate('2026-02-30')).toBe(false); expect(validExpiryDate('2028-02-29')).toBe(true); expect(expiryDays('2027-01-01', '2026-12-29')).toBe(3); });
  it('strips caller supplied venue identity', () => { const { id, ...fields } = item; const parsed = productExpirySchema.parse({ ...fields, venue_id: 'other-venue' }); expect(parsed).not.toHaveProperty('venue_id'); expect(parsed.product_name).toBe('Latte'); });
});

describe('stock item expiry date', () => {
  it('has no alert without a date or when the date is far', () => {
    expect(stockExpiryAlert(null, '2026-12-11')).toBeNull();
    expect(stockExpiryAlert('', '2026-12-11')).toBeNull();
    expect(stockExpiryAlert('2026-12-15', '2026-12-11')).toBeNull();
  });
  it('warns in the last three days', () => {
    expect(stockExpiryAlert('2026-12-14', '2026-12-11')).toBe('warning');
    expect(stockExpiryAlert('2026-12-12', '2026-12-11')).toBe('warning');
  });
  it('turns red on the expiry day and after it', () => {
    expect(stockExpiryAlert('2026-12-11', '2026-12-11')).toBe('danger');
    expect(stockExpiryAlert('2026-12-01', '2026-12-11')).toBe('danger');
  });
  it('accepts only complete dates with a plausible year', () => {
    expect(validStockExpiry('2027-01-15')).toBe(true);
    expect(validStockExpiry('0202-01-15')).toBe(false);
    expect(validStockExpiry('2027-02-30')).toBe(false);
  });
});
