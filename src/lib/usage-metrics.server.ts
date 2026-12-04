import { useSession } from "@tanstack/react-start/server";
import { clampDelta, type UsageSurface } from "@/lib/usage-metrics";
import { MASTER_ACCESS_EXPIRED } from "@/lib/master-access";

export type UsageDelta = {
  touches?: number;
  appOpens?: number;
  appCloses?: number;
  tabOpens?: number;
  tabCloses?: number;
  zCloses?: number;
};

/** Registra solo contatori tecnici anonimi: non salva mai importi, incassi o dati clienti. */
export async function bumpVenueUsage(venueId: string, surface: UsageSurface, delta: UsageDelta): Promise<void> {
  const p_touches = clampDelta(delta.touches, 5000);
  const p_app_opens = clampDelta(delta.appOpens, 100);
  const p_app_closes = clampDelta(delta.appCloses, 100);
  const p_tab_opens = clampDelta(delta.tabOpens, 100);
  const p_tab_closes = clampDelta(delta.tabCloses, 100);
  const p_z_closes = clampDelta(delta.zCloses, 20);
  if (p_touches + p_app_opens + p_app_closes + p_tab_opens + p_tab_closes + p_z_closes === 0) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc("increment_venue_usage", {
      p_venue_id: venueId,
      p_surface: surface,
      p_touches,
      p_app_opens,
      p_app_closes,
      p_tab_opens,
      p_tab_closes,
      p_z_closes,
    });
  } catch {
    // La telemetria non deve mai interrompere o rallentare le operazioni di cassa o totem.
  }
}

export async function requireMasterAccess(): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { staffSessionConfig } = await import("@/lib/staff.server");
  const s = await useSession<{ master?: string }>({ ...staffSessionConfig({}), name: "master-gate", maxAge: 60 * 60 * 4 });
  const { data } = await supabaseAdmin.from("license").select("master_hash").eq("id", 1).maybeSingle();
  const hash = data?.master_hash ?? null;
  if (!hash || s.data.master !== hash.slice(-16)) throw new Error(MASTER_ACCESS_EXPIRED);
}