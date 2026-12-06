import { describe, expect, it } from 'vitest';
import { cleanExpiryNotifications, expiryNotificationSchema, expiryWhatsAppLink, publicBannerSettings } from './expiry-notifications';
import type { ProductExpiry } from './product-expiry';
const lot: ProductExpiry = { id: '1', product_name: 'Latte', batch: 'A', quantity: '2 l', notes: '', expiry_date: '2026-12-10', status: 'active' };
describe('expiry notification settings', () => {
  it('defaults the notification time to 07:30', () => { expect(cleanExpiryNotifications(null).time).toBe('07:30'); });
  it('leaves other venues contacts empty', () => { expect(cleanExpiryNotifications(null)).toEqual({ email: '', phone1: '', phone2: '', time: '07:30' }); });
  it('accepts any minute and both ends of the day', () => { for (const time of ['00:00', '07:31', '23:59']) expect(expiryNotificationSchema.parse({ email: '', phone1: '', phone2: '', time }).time).toBe(time); });
  it('rejects an invalid clock time', () => { expect(expiryNotificationSchema.safeParse({ email: '', phone1: '', phone2: '', time: '24:00' }).success).toBe(false); });
  it('keeps contacts out of public settings', () => { expect(publicBannerSettings({ banner: 'A', productExpiryNotifications: { email: 'private@example.com' } })).toEqual({ banner: 'A' }); });
  it('builds a manual WhatsApp message for each configured recipient', () => { for (const phone of ['+393491585678', '+393355336662']) { const link = expiryWhatsAppLink(phone, [lot], '2026-12-07'); expect(link?.startsWith(`https://wa.me/${phone.slice(1)}?text=`)).toBe(true); expect(decodeURIComponent(link ?? '')).toContain('Lotto A'); } });
  it('does not create messages for missing recipients or handled lots', () => { expect(expiryWhatsAppLink('', [lot], '2026-12-07')).toBeNull(); expect(expiryWhatsAppLink('+393491585678', [{ ...lot, status: 'used' }], '2026-12-07')).toBeNull(); });
});