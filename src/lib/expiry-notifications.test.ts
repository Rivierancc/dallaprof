import { describe, expect, it } from 'vitest';
import { buildExpiryEmail, cleanExpiryNotifications, expiryNotificationSchema, expiryWhatsAppLink, publicBannerSettings, readLastExpiryEmailDate, romeNow } from './expiry-notifications';
import type { ProductExpiry } from './product-expiry';
const lot: ProductExpiry = { id: '1', product_name: 'Latte', batch: 'A', quantity: '2 l', notes: '', expiry_date: '2026-12-10', alert_lead_days: 3, status: 'active' };
describe('expiry notification settings', () => {
  it('defaults the notification time to 07:30', () => { expect(cleanExpiryNotifications(null).time).toBe('07:30'); });
  it('leaves other venues contacts empty', () => { expect(cleanExpiryNotifications(null)).toEqual({ email: '', phone1: '', phone2: '', time: '07:30' }); });
  it('accepts any minute and both ends of the day', () => { for (const time of ['00:00', '07:31', '23:59']) expect(expiryNotificationSchema.parse({ email: '', phone1: '', phone2: '', time }).time).toBe(time); });
  it('rejects an invalid clock time', () => { expect(expiryNotificationSchema.safeParse({ email: '', phone1: '', phone2: '', time: '24:00' }).success).toBe(false); });
  it('keeps contacts and email send state out of public settings', () => { expect(publicBannerSettings({ banner: 'A', productExpiryNotifications: { email: 'private@example.com' }, productExpiryEmailState: { lastSentDate: '2026-12-07' } })).toEqual({ banner: 'A' }); });
  it('builds a manual WhatsApp message for each configured recipient', () => { for (const phone of ['+393491585678', '+393355336662']) { const link = expiryWhatsAppLink(phone, [lot], '2026-12-07'); expect(link?.startsWith(`https://wa.me/${phone.slice(1)}?text=`)).toBe(true); expect(decodeURIComponent(link ?? '')).toContain('Lotto A'); } });
  it('does not create messages for missing recipients or handled lots', () => { expect(expiryWhatsAppLink('', [lot], '2026-12-07')).toBeNull(); expect(expiryWhatsAppLink('+393491585678', [{ ...lot, status: 'used' }], '2026-12-07')).toBeNull(); });
  it('skips automatic email when nothing is expiring, but builds a test email', () => {
    expect(buildExpiryEmail([{ ...lot, expiry_date: '2026-12-20' }], '2026-12-07', 'Dalla Prof', false)).toBeNull();
    const testMail = buildExpiryEmail([{ ...lot, expiry_date: '2026-12-20' }], '2026-12-07', 'Dalla Prof', true);
    expect(testMail?.subject).toContain('Prova scadenziario Dalla Prof');
    expect(testMail?.dueCount).toBe(0);
  });
  it('builds danger and warning sections and escapes HTML', () => {
    const todayLot: ProductExpiry = { ...lot, id: '2', product_name: 'Panna <fresca>', expiry_date: '2026-12-07' };
    const mail = buildExpiryEmail([lot, todayLot], '2026-12-07', 'Dalla Prof', false);
    expect(mail?.dueCount).toBe(2);
    expect(mail?.subject).toContain('⚠️');
    expect(mail?.html).toContain('Panna &lt;fresca&gt;');
    expect(mail?.text).toContain('ATTENZIONE');
  });
  it('includes a product in email and WhatsApp using its own alert_lead_days', () => {
    const longLead: ProductExpiry = { ...lot, id: '3', product_name: 'Carne speciale', expiry_date: '2026-12-15', alert_lead_days: 10 };
    const standardLead: ProductExpiry = { ...lot, id: '4', product_name: 'Pane', expiry_date: '2026-12-15', alert_lead_days: 3 };
    const mail = buildExpiryEmail([longLead, standardLead], '2026-12-07', 'Dalla Prof', false);
    expect(mail?.dueCount).toBe(1);
    expect(mail?.text).toContain('Carne speciale');
    expect(mail?.text).not.toContain('Pane');
    const wa = expiryWhatsAppLink('+393491585678', [longLead, standardLead], '2026-12-07');
    expect(decodeURIComponent(wa ?? '')).toContain('Carne speciale');
    expect(decodeURIComponent(wa ?? '')).not.toContain('Pane');
  });
  it('formats Italy date and time and validates last sent date', () => {
    expect(romeNow(new Date('2026-12-07T06:30:00Z'))).toEqual({ today: '2026-12-07', hhmm: '07:30' });
    expect(readLastExpiryEmailDate({ productExpiryEmailState: { lastSentDate: '2026-12-07' } })).toBe('2026-12-07');
    expect(readLastExpiryEmailDate({ productExpiryEmailState: { lastSentDate: 'invalid' } })).toBeNull();
  });
});