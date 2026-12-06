import type { Json } from '@/integrations/supabase/types';
import { EXPIRY_SETTINGS_KEY, publicBannerSettings, settingsObject } from './expiry-notifications';
import { venueAdmin } from './venue.server';

/** Compare-and-swap preserves unrelated edits and keeps notification contacts private. Caller authorizes first. */
export async function writeBannerSettings(value: Record<string, unknown>, notificationsOnly = false) {
  const db = await venueAdmin();
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await db.from('kiosk_banner').select('settings').single();
    if (error || !data) throw new Error('Impostazioni del locale non disponibili.');
    const old = settingsObject(data.settings);
    const next = notificationsOnly
      ? { ...old, [EXPIRY_SETTINGS_KEY]: value }
      : { ...publicBannerSettings(value), ...(old[EXPIRY_SETTINGS_KEY] ? { [EXPIRY_SETTINGS_KEY]: old[EXPIRY_SETTINGS_KEY] } : {}) };
    const result = await db.from('kiosk_banner').update({ settings: next as NonNullable<Json>, updated_at: new Date().toISOString() }).eq('settings', JSON.stringify(data.settings)).select('venue_id');
    if (result.error) throw new Error('Impossibile salvare le impostazioni.');
    if (result.data?.length) return;
  }
  throw new Error('Impostazioni modificate da un’altra postazione: riprova.');
}