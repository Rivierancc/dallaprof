import { createServerFn } from "@tanstack/react-start";
import {
  clampDelta,
  cleanUsagePeriod,
  isRecentlyActive,
  isUsageSurface,
  periodStartIso,
  summarizeUsageRows,
  type UsageHourlyRow,
  type UsagePeriod,
  type UsageSurface,
  type VenueUsageDetail,
  type VenueUsageOverviewItem,
} from "@/lib/usage-metrics";

/** Riceve i contatori aggregati di tocchi e aperture/chiusure schermata dal dispositivo del locale. */
export const recordUsagePing = createServerFn({ method: "POST" })
  .inputValidator((d: { surface: string; touches?: number; appOpens?: number; appCloses?: number }) => {
    const surface: UsageSurface = isUsageSurface(d.surface) ? d.surface : "altro";
    return {
      surface,
      touches: clampDelta(d.touches, 5000),
      appOpens: clampDelta(d.appOpens, 20),
      appCloses: clampDelta(d.appCloses, 20),
    };
  })
  .handler(async ({ data }) => {
    if (data.touches + data.appOpens + data.appCloses === 0) return { ok: true };
    const { staffStatus, kitchenAccessStatus, staffSessionConfig } = await import("@/lib/staff.server");
    let authorized = (await staffStatus()).unlocked || (data.surface === "cucina" && (await kitchenAccessStatus()).unlocked);
    if (!authorized) {
      const { useSession } = await import("@tanstack/react-start/server");
      const { currentSlug } = await import("@/lib/venue.server");
      const ts = await useSession<{ id?: string }>({ ...staffSessionConfig(), name: `sala-tablet-${currentSlug()}` });
      authorized = Boolean(ts.data.id);
    }
    if (!authorized) return { ok: true };
    const { currentVenueId } = await import("@/lib/venue.server");
    const { bumpVenueUsage } = await import("@/lib/usage-metrics.server");
    await bumpVenueUsage(await currentVenueId(), data.surface, {
      touches: data.touches,
      appOpens: data.appOpens,
      appCloses: data.appCloses,
    });
    return { ok: true };
  });

/** Registra il solo conteggio di una chiusura giornaliera (Rapporto Z), protetto da sessione staff. */
export const recordZReportUsage = createServerFn({ method: "POST" }).handler(async () => {
  const { requireStaff } = await import("@/lib/staff.server");
  await requireStaff();
  const { currentVenueId } = await import("@/lib/venue.server");
  const { bumpVenueUsage } = await import("@/lib/usage-metrics.server");
  await bumpVenueUsage(await currentVenueId(), "back_office", { zCloses: 1 });
  return { ok: true };
});

/** Panoramica leggera per l'elenco locali in Super Admin: solo stato presenza, tocchi e aperture/chiusure di oggi. */
export const getVenuesUsageOverview = createServerFn({ method: "GET" }).handler(
  async (): Promise<Record<string, VenueUsageOverviewItem>> => {
    const { requireMasterAccess } = await import("@/lib/usage-metrics.server");
    await requireMasterAccess();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date();
    const startToday = periodStartIso("today", now);
    const start30d = periodStartIso("30d", now);

    const { data, error } = await supabaseAdmin
      .from("venue_usage_hourly")
      .select("venue_id,hour_bucket,touches,app_opens,app_closes,tab_opens,tab_closes,z_closes,last_seen_at")
      .gte("hour_bucket", start30d)
      .limit(5000);
    if (error) throw new Error("Impossibile leggere le statistiche d'uso");

    const out: Record<string, VenueUsageOverviewItem> = {};
    const todayMs = Date.parse(startToday);

    for (const row of data ?? []) {
      const vid = row.venue_id;
      const cur = out[vid] ?? { lastSeenAt: null, activeNow: false, todayTouches: 0, todayOpens: 0, todayCloses: 0 };
      if (row.last_seen_at && (!cur.lastSeenAt || Date.parse(row.last_seen_at) > Date.parse(cur.lastSeenAt))) {
        cur.lastSeenAt = row.last_seen_at;
      }
      if (Date.parse(row.hour_bucket) >= todayMs) {
        cur.todayTouches += Math.max(0, Number(row.touches ?? 0));
        cur.todayOpens += Math.max(0, Number(row.app_opens ?? 0)) + Math.max(0, Number(row.tab_opens ?? 0));
        cur.todayCloses += Math.max(0, Number(row.app_closes ?? 0)) + Math.max(0, Number(row.tab_closes ?? 0)) + Math.max(0, Number(row.z_closes ?? 0));
      }
      cur.activeNow = isRecentlyActive(cur.lastSeenAt, now);
      out[vid] = cur;
    }
    return out;
  },
);

/** Dettaglio tecnico anonimo per un singolo locale in Super Admin (zero incassi, zero importi). */
export const getVenueUsageDetail = createServerFn({ method: "GET" })
  .inputValidator((d: { venueId: string; period?: string }) => {
    const venueId = String(d.venueId ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(venueId)) {
      throw new Error("Locale non valido");
    }
    return { venueId, period: cleanUsagePeriod(d.period) as UsagePeriod };
  })
  .handler(async ({ data }): Promise<VenueUsageDetail> => {
    const { requireMasterAccess } = await import("@/lib/usage-metrics.server");
    await requireMasterAccess();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date();
    const fromIso = periodStartIso(data.period, now);

    const [rowsRes, latestRes] = await Promise.all([
      supabaseAdmin
        .from("venue_usage_hourly")
        .select("hour_bucket,surface,touches,app_opens,app_closes,tab_opens,tab_closes,z_closes,last_seen_at")
        .eq("venue_id", data.venueId)
        .gte("hour_bucket", fromIso)
        .order("hour_bucket", { ascending: true })
        .limit(3000),
      supabaseAdmin
        .from("venue_usage_hourly")
        .select("last_seen_at")
        .eq("venue_id", data.venueId)
        .order("last_seen_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (rowsRes.error) throw new Error("Impossibile leggere il dettaglio utilizzo");

    return summarizeUsageRows(
      (rowsRes.data ?? []) as UsageHourlyRow[],
      data.period,
      now,
      latestRes.data?.last_seen_at ?? null,
    );
  });