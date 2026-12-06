import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { cleanCashMode } from '@/lib/cash-bank';
import { buildExpiryEmail, cleanExpiryNotifications, EXPIRY_SETTINGS_KEY, readLastExpiryEmailDate, romeNow, settingsObject } from '@/lib/expiry-notifications';
import { cleanAlertLeadDays, type ProductExpiry } from '@/lib/product-expiry';
import { MAIN_VENUE } from '@/lib/venue';

export const Route = createFileRoute('/api/public/jobs/expiry-alerts')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { scoped, venueBySlug } = await import('@/lib/venue.server');
        const { claimExpiryEmailDate, restoreExpiryEmailDate } = await import('@/lib/banner-settings.server');
        const { sendEmails } = await import('@/lib/email.server');

        const venue = await venueBySlug(MAIN_VENUE);
        const db = scoped(supabaseAdmin, venue.id);
        const { today, hhmm } = romeNow();

        const { data: lic } = await db.from('license').select('cash_mode,status,expires_at').single();
        if (!lic || cleanCashMode(lic.cash_mode) === 'off' || lic.status === 'expired' || (lic.expires_at && lic.expires_at < today)) {
          return Response.json({ ok: true, skipped: 'license_inactive' });
        }

        const { data: banner } = await db.from('kiosk_banner').select('settings').single();
        const notif = cleanExpiryNotifications(settingsObject(banner?.settings)[EXPIRY_SETTINGS_KEY]);
        if (!notif.email) return Response.json({ ok: true, skipped: 'no_email' });
        if (hhmm < notif.time) return Response.json({ ok: true, skipped: 'before_time', hhmm, target: notif.time });
        if (readLastExpiryEmailDate(banner?.settings) === today) return Response.json({ ok: true, skipped: 'already_sent', today });

        const { data: rows, error: rowsErr } = await db.from('venue_product_expiries').select('id,product_name,batch,quantity,expiry_date,alert_lead_days,notes,status').eq('status', 'active').order('expiry_date').limit(1000);
        if (rowsErr) return Response.json({ ok: false, error: 'Errore lettura scadenziario' }, { status: 500 });

        const list: ProductExpiry[] = (rows ?? []).map(row => ({ ...row, alert_lead_days: cleanAlertLeadDays(row.alert_lead_days), status: 'active' }));
        const mail = buildExpiryEmail(list, today, venue.name, false);
        if (!mail) return Response.json({ ok: true, skipped: 'no_due_items', today });

        const claim = await claimExpiryEmailDate(venue.id, today);
        if (!claim.claimed) return Response.json({ ok: true, skipped: 'already_sent', today });

        try {
          await sendEmails([{ to: notif.email, subject: mail.subject, text: mail.text, html: mail.html }]);
          return Response.json({ ok: true, sent: true, today, dueCount: mail.dueCount });
        } catch (err) {
          await restoreExpiryEmailDate(venue.id, claim.previous);
          console.error('Expiry alert email failed:', err);
          return Response.json({ ok: false, error: 'Invio email non riuscito' }, { status: 500 });
        }
      },
    },
  },
});