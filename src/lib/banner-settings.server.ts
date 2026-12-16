import type { Json } from '@/integrations/supabase/types';
import { EXPIRY_EMAIL_STATE_KEY, EXPIRY_SETTINGS_KEY, publicBannerSettings, readLastExpiryEmailDate, settingsObject } from './expiry-notifications';
import { scoped, venueAdmin } from './venue.server';
import { SUGGESTION_LIMIT_KEY } from './suggestion-limit';
import { RECIPES_SETTINGS_KEY } from './recipes';

/** Compare-and-swap preserves unrelated edits and keeps notification contacts private. Caller authorizes first. */
export async function writeBannerSettings(value: Record<string, unknown>, notificationsOnly = false, patchOnly = false) {
  const db = await venueAdmin();
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await db.from('kiosk_banner').select('settings').single();
    if (error || !data) throw new Error('Impostazioni del locale non disponibili.');
    const old = settingsObject(data.settings);
    const next = patchOnly ? { ...old, ...value } : notificationsOnly
      ? { ...old, [EXPIRY_SETTINGS_KEY]: value }
      : {
        ...publicBannerSettings(value),
        ...(old[SUGGESTION_LIMIT_KEY] !== undefined ? { [SUGGESTION_LIMIT_KEY]: old[SUGGESTION_LIMIT_KEY] } : {}),
        ...(old[RECIPES_SETTINGS_KEY] !== undefined ? { [RECIPES_SETTINGS_KEY]: old[RECIPES_SETTINGS_KEY] } : {}),
            ...(old[EXPIRY_SETTINGS_KEY] ? { [EXPIRY_SETTINGS_KEY]: old[EXPIRY_SETTINGS_KEY] } : {}),
        ...(old[EXPIRY_EMAIL_STATE_KEY] ? { [EXPIRY_EMAIL_STATE_KEY]: old[EXPIRY_EMAIL_STATE_KEY] } : {}),
      };
    const result = await db.from('kiosk_banner').update({ settings: next as NonNullable<Json>, updated_at: new Date().toISOString() }).eq('settings', JSON.stringify(data.settings)).select('venue_id');
    if (result.error) throw new Error('Impossibile salvare le impostazioni.');
    if (result.data?.length) return;
  }
  throw new Error('Impostazioni modificate da un’altra postazione: riprova.');
}

/** Registra in modo atomico il giorno di invio per impedire email duplicate. */
export async function claimExpiryEmailDate(venueId: string, today: string): Promise<{ claimed: boolean; previous: string | null }> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = scoped(supabaseAdmin, venueId);
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await db.from('kiosk_banner').select('settings').single();
    if (error || !data) return { claimed: false, previous: null };
    const old = settingsObject(data.settings);
    const previous = readLastExpiryEmailDate(old);
    if (previous === today) return { claimed: false, previous };
    const next = { ...old, [EXPIRY_EMAIL_STATE_KEY]: { lastSentDate: today } };
    const result = await db.from('kiosk_banner').update({ settings: next as NonNullable<Json>, updated_at: new Date().toISOString() }).eq('settings', JSON.stringify(data.settings)).select('venue_id');
    if (!result.error && result.data?.length) return { claimed: true, previous };
  }
  return { claimed: false, previous: null };
}

/** Ripristina la data precedente se l'invio dell'email fallisce. */
export async function restoreExpiryEmailDate(venueId: string, previous: string | null) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = scoped(supabaseAdmin, venueId);
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await db.from('kiosk_banner').select('settings').single();
    if (error || !data) return;
    const old = settingsObject(data.settings);
    const next = { ...old };
    if (previous) next[EXPIRY_EMAIL_STATE_KEY] = { lastSentDate: previous };
    else delete next[EXPIRY_EMAIL_STATE_KEY];
    const result = await db.from('kiosk_banner').update({ settings: next as NonNullable<Json>, updated_at: new Date().toISOString() }).eq('settings', JSON.stringify(data.settings)).select('venue_id');
    if (!result.error && result.data?.length) return;
  }
}
