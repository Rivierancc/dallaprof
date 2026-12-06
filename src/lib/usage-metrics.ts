import { stripSlug } from "@/lib/venue";

export const USAGE_SURFACES = {
  cassa_banco: "Cassa Banco",
  cassa: "Cassa classica",
  totem: "Totem",
  cucina: "Cucina",
  sala: "Sala camerieri",
  back_office: "Back Office",
  menu: "Gestione Menu",
  admin: "Admin",
  display: "Tabellone",
  altro: "Altre pagine",
} as const;

export type UsageSurface = keyof typeof USAGE_SURFACES;
export type UsagePeriod = "today" | "7d" | "30d";

export const USAGE_PERIOD_LABELS: Record<UsagePeriod, string> = {
  today: "Oggi",
  "7d": "Ultimi 7 giorni",
  "30d": "Ultimi 30 giorni",
};

export function isUsageSurface(value: unknown): value is UsageSurface {
  return typeof value === "string" && value in USAGE_SURFACES;
}

export function cleanUsagePeriod(value: unknown): UsagePeriod {
  return value === "7d" || value === "30d" ? value : "today";
}

export function clampDelta(value: unknown, max: number): number {
  const n = Math.floor(Number(value ?? 0));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(n, max);
}

/** Associa il percorso della pagina alla postazione da monitorare. Ignora Super Admin e Presentazione. */
export function surfaceFromPath(pathname: string): UsageSurface | null {
  const clean = stripSlug(pathname).path;
  if (clean === "/superadmin" || clean.startsWith("/superadmin/") || clean === "/presentazione" || clean.startsWith("/api/")) {
    return null;
  }
  if (clean === "/cassa-banco" || clean.startsWith("/cassa-banco/")) return "cassa_banco";
  if (clean === "/cassa" || clean.startsWith("/cassa/")) return "cassa_banco";
  if (clean === "/" || clean === "/ordine-confermato" || clean === "/menu-digitale" || clean === "/vetrina") return "totem";
  if (clean === "/cucina" || clean.startsWith("/cucina/")) return "cucina";
  if (clean === "/sala" || clean.startsWith("/sala/")) return "sala";
  if (clean === "/back-office" || clean.startsWith("/back-office/") || clean === "/report-riordino") return "back_office";
  if (clean === "/menu" || clean.startsWith("/menu/")) return "menu";
  if (clean === "/admin" || clean.startsWith("/admin/") || clean === "/scorte" || clean === "/clienti" || clean === "/cerca-piatti" || clean === "/manuale") return "admin";
  if (clean === "/display" || clean.startsWith("/display/")) return "display";
  return "altro";
}

export type UsageHourlyRow = {
  hour_bucket: string;
  surface: string;
  touches: number;
  app_opens: number;
  app_closes: number;
  tab_opens: number;
  tab_closes: number;
  z_closes: number;
  last_seen_at: string;
};

export type UsageSurfaceSummary = {
  surface: UsageSurface;
  label: string;
  touches: number;
  appOpens: number;
  appCloses: number;
  tabOpens: number;
  tabCloses: number;
  zCloses: number;
  lastSeenAt: string | null;
};

export type UsageHourPoint = {
  hour: number;
  touches: number;
  operations: number;
};

export type VenueUsageDetail = {
  period: UsagePeriod;
  lastSeenAt: string | null;
  activeNow: boolean;
  totals: {
    touches: number;
    appOpens: number;
    appCloses: number;
    tabOpens: number;
    tabCloses: number;
    zCloses: number;
  };
  surfaces: UsageSurfaceSummary[];
  hourly: UsageHourPoint[];
};

export type VenueUsageOverviewItem = {
  lastSeenAt: string | null;
  activeNow: boolean;
  todayTouches: number;
  todayOpens: number;
  todayCloses: number;
};

const ACTIVE_WINDOW_MS = 30 * 60 * 1000;

export function isRecentlyActive(lastSeenAt: string | null, now = new Date()): boolean {
  if (!lastSeenAt) return false;
  const ts = Date.parse(lastSeenAt);
  if (!Number.isFinite(ts)) return false;
  return now.getTime() - ts <= ACTIVE_WINDOW_MS;
}

export function periodStartIso(period: UsagePeriod, now = new Date()): string {
  const d = new Date(now);
  if (period === "today") {
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }
  const days = period === "7d" ? 7 : 30;
  d.setTime(d.getTime() - days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

export function summarizeUsageRows(
  rows: UsageHourlyRow[],
  period: UsagePeriod,
  now = new Date(),
  overallLastSeen: string | null = null,
): VenueUsageDetail {
  const totals = { touches: 0, appOpens: 0, appCloses: 0, tabOpens: 0, tabCloses: 0, zCloses: 0 };
  const bySurface = new Map<UsageSurface, UsageSurfaceSummary>();
  const hourly: UsageHourPoint[] = Array.from({ length: 24 }, (_, hour) => ({ hour, touches: 0, operations: 0 }));
  let lastSeenAt = overallLastSeen;

  for (const row of rows) {
    const surface: UsageSurface = isUsageSurface(row.surface) ? row.surface : "altro";
    const touches = Math.max(0, Number(row.touches ?? 0));
    const appOpens = Math.max(0, Number(row.app_opens ?? 0));
    const appCloses = Math.max(0, Number(row.app_closes ?? 0));
    const tabOpens = Math.max(0, Number(row.tab_opens ?? 0));
    const tabCloses = Math.max(0, Number(row.tab_closes ?? 0));
    const zCloses = Math.max(0, Number(row.z_closes ?? 0));
    const seen = row.last_seen_at || null;

    totals.touches += touches;
    totals.appOpens += appOpens;
    totals.appCloses += appCloses;
    totals.tabOpens += tabOpens;
    totals.tabCloses += tabCloses;
    totals.zCloses += zCloses;

    if (seen && (!lastSeenAt || Date.parse(seen) > Date.parse(lastSeenAt))) {
      lastSeenAt = seen;
    }

    const existing = bySurface.get(surface) ?? {
      surface,
      label: USAGE_SURFACES[surface],
      touches: 0,
      appOpens: 0,
      appCloses: 0,
      tabOpens: 0,
      tabCloses: 0,
      zCloses: 0,
      lastSeenAt: null,
    };
    existing.touches += touches;
    existing.appOpens += appOpens;
    existing.appCloses += appCloses;
    existing.tabOpens += tabOpens;
    existing.tabCloses += tabCloses;
    existing.zCloses += zCloses;
    if (seen && (!existing.lastSeenAt || Date.parse(seen) > Date.parse(existing.lastSeenAt))) {
      existing.lastSeenAt = seen;
    }
    bySurface.set(surface, existing);

    const bucketDate = new Date(row.hour_bucket);
    const hour = bucketDate.getHours();
    const slot = hourly[hour];
    if (slot) {
      slot.touches += touches;
      slot.operations += appOpens + tabOpens + tabCloses + zCloses;
    }
  }

  const surfaces = [...bySurface.values()].sort(
    (a, b) => (b.touches + b.tabOpens + b.tabCloses + b.appOpens) - (a.touches + a.tabOpens + a.tabCloses + a.appOpens),
  );

  return {
    period,
    lastSeenAt,
    activeNow: isRecentlyActive(lastSeenAt, now),
    totals,
    surfaces,
    hourly,
  };
}

export function formatLastSeen(iso: string | null, now = new Date()): string {
  if (!iso) return "Nessuna attività rilevata";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "Nessuna attività rilevata";
  const diffMin = Math.max(0, Math.floor((now.getTime() - ts) / 60_000));
  if (diffMin < 2) return "Attivo ora";
  if (diffMin < 60) return `${diffMin} min fa`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? "ora" : "ore"} fa`;
  return new Date(ts).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}