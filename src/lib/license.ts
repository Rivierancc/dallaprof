import { queryOptions } from "@tanstack/react-query";
import { cleanCashMode, type CashMode } from "@/lib/cash-bank";

export type LicenseState = "active" | "demo" | "expired";
export type DemoRules = { max_products: number; orders: "real" | "simulate"; badge: boolean };
export type PublicLicense = {
  state: LicenseState;
  plan: string;
  expires_at: string | null;
  demo: DemoRules;
  business_name: string;
  cash_mode?: CashMode;
  cash_totem_sync?: boolean;
  cash_is_open?: boolean;
};
export const MODES = { fast_food: "🍔 Solo Fast Food", restaurant: "🍽️ Solo Ristorante", both: "🍔+🍽️ Fast Food + Ristorante" } as const;
export type VenueMode = keyof typeof MODES;
export const cleanMode = (m: unknown): VenueMode => (m === "restaurant" || m === "both" ? m : "fast_food");
export const PLANS = { prova: "Prova", mensile: "Mensile", stagionale: "Stagionale", annuale: "Annuale", perpetua: "Perpetua" } as const;

export function cleanDemo(raw: unknown): DemoRules {
  const r = (raw && typeof raw === "object" ? raw : {}) as any;
  const n = Math.trunc(Number(r.max_products));
  return {
    max_products: Number.isFinite(n) && n >= 0 ? Math.min(n, 999) : 6,
    orders: r.orders === "simulate" ? "simulate" : "real",
    badge: r.badge !== false,
  };
}

export function cleanPublicLicense(raw: unknown): PublicLicense {
  const r = (raw && typeof raw === "object" ? raw : {}) as any;
  const state: LicenseState = r.state === "demo" || r.state === "expired" ? r.state : "active";
  return {
    state,
    plan: String(r.plan ?? ""),
    expires_at: r.expires_at ? String(r.expires_at) : null,
    demo: cleanDemo(r.demo),
    business_name: String(r.business_name ?? ""),
    cash_mode: cleanCashMode(r.cash_mode),
    cash_totem_sync: Boolean(r.cash_totem_sync),
    cash_is_open: r.cash_is_open !== false,
  };
}

/** Il locale dispone di un Totem attivo (non Solo Ristorante e non Solo Cassa Banco). */
export function hasVenueTotem(mode: unknown, cashMode: unknown): boolean {
  return (mode === "fast_food" || mode === "both") && cleanCashMode(cashMode) !== "standalone";
}

/** Il Totem è in standby oscurato perché collegato alla cassa e la cassa risulta chiusa. */
export function isTotemPausedByCash(l?: PublicLicense | null): boolean {
  return Boolean(l && l.cash_mode !== "off" && l.cash_totem_sync && l.cash_is_open === false);
}

/** Quanti piatti si possono ancora aggiungere: null = nessun limite. */
export function productsLeft(l: PublicLicense, current: number): number | null {
  if (l.state !== "demo") return null;
  return Math.max(0, l.demo.max_products - current);
}
/** Il totem può mandare ordini veri in cassa? */
export const realOrders = (l: PublicLicense) => l.state === "active" || (l.state === "demo" && l.demo.orders === "real");

export const licenseQueryOptions = queryOptions({
  queryKey: ["license"],
  queryFn: async () => (await import("@/lib/license.functions")).getLicenseState(),
  staleTime: 5_000,
  refetchInterval: 10_000,
});
