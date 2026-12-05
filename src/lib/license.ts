import { cleanInvoiceMode, type InvoiceMode } from "@/lib/invoices";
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
  invoice_mode?: InvoiceMode;
};
export const MODES = { fast_food: "🍔 Solo Fast Food", restaurant: "🍽️ Solo Ristorante", both: "🍔+🍽️ Fast Food + Ristorante" } as const;
export type VenueMode = keyof typeof MODES;
export const cleanMode = (m: unknown): VenueMode => (m === "restaurant" || m === "both" ? m : "fast_food");
export const PLANS = { prova: "Prova", mensile: "Mensile", stagionale: "Stagionale", annuale: "Annuale", perpetua: "Perpetua" } as const;
export const MAX_TABLETS_CEILING = 50;

export function cleanMaxTablets(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n)) return null;
  if (n < 0) return 0;
  return Math.min(n, MAX_TABLETS_CEILING);
}

export function tabletLimitError(activeCount: number, maxTablets: number | null): string | null {
  if (maxTablets === null) return null;
  if (maxTablets === 0) return "Nessun tablet cameriere attivo per questo locale. Contatta il fornitore per attivarli.";
  if (activeCount >= maxTablets) {
    return `Hai raggiunto il limite di ${maxTablets} ${maxTablets === 1 ? "tablet cameriere attivabile" : "tablet camerieri attivabili"} per questo locale. Contatta il fornitore per aggiungerne altri.`;
  }
  return null;
}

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
    invoice_mode: cleanInvoiceMode(r.invoice_mode),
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
