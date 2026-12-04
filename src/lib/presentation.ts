import type { Language } from "@/lib/customer";
import type { LicenseState, VenueMode } from "@/lib/license";
import { PRESENTATION_COPY, type PresentationCopy, type PresentationPath } from "@/lib/presentation-copy";
import { MAIN_VENUE, stripSlug, validSlug } from "@/lib/venue";
import { availableGuides } from "@/lib/manual-guides";
import { cleanCashMode, type CashMode } from "@/lib/cash-bank";

export const SOFTWARE_NAME = "Riviera Menu Suite";

export type PresentationPage = {
  path: PresentationPath;
  name: string;
  icon: string;
  description: string;
  access: "public" | "staff" | "tablet";
  mode?: "fast_food" | "restaurant";
};

const PAGE_META: Omit<PresentationPage, "name" | "description">[] = [
  { path: "/", icon: "🖥️", access: "public", mode: "fast_food" },
  { path: "/menu-digitale", icon: "📱", access: "public" },
  { path: "/cassa", icon: "💳", access: "staff" },
  { path: "/cassa-banco", icon: "🧾", access: "staff" },
  { path: "/back-office", icon: "🗂️", access: "staff" },
  { path: "/cucina", icon: "👨‍🍳", access: "staff" },
  { path: "/display", icon: "📺", access: "public", mode: "fast_food" },
  { path: "/sala", icon: "🍽️", access: "tablet", mode: "restaurant" },
  { path: "/vetrina", icon: "🖼️", access: "public", mode: "fast_food" },
  { path: "/menu", icon: "📋", access: "staff" },
  { path: "/scorte", icon: "📦", access: "staff" },
  { path: "/cerca-piatti", icon: "🔎", access: "staff" },
  { path: "/clienti", icon: "👥", access: "staff", mode: "fast_food" },
  { path: "/admin", icon: "⚙️", access: "staff" },
  { path: "/manuale", icon: "📖", access: "public" },
];

export function presentationCopy(language: Language = "IT"): PresentationCopy {
  return PRESENTATION_COPY[language] ?? PRESENTATION_COPY.IT;
}

export function presentationPages(mode: VenueMode, language: Language = "IT", cashMode: CashMode = "off"): PresentationPage[] {
  const localized = presentationCopy(language).pages;
  const cashOn = cleanCashMode(cashMode) !== "off";
  return PAGE_META
    .filter((page) => !page.mode || mode === "both" || page.mode === mode)
    .filter((page) => (page.path !== "/cassa-banco" && page.path !== "/back-office") || cashOn)
    .filter((page) => page.path !== "/cassa" || !cashOn)
    .map((page) => ({ ...page, ...localized[page.path] }));
}

export function presentationTrials(mode: VenueMode, cashMode: CashMode = "off"): ("/" | "/sala" | "/cassa-banco")[] {
  const cash = cleanCashMode(cashMode);
  if (cash === "standalone") return ["/cassa-banco"];
  const base: ("/" | "/sala" | "/cassa-banco")[] = availableGuides(mode).map((guide) => guide === "restaurant" ? "/sala" : "/");
  if (cash !== "off") base.push("/cassa-banco");
  return base;
}

/** Share one explicit venue, including when Admin is opened without a slug. */
export function presentationUrl(origin: string, slug: string | null) {
  const venue = slug ?? MAIN_VENUE;
  if (!validSlug(venue)) throw new Error("Nome breve del locale non valido");
  return new URL(`/${venue}/presentazione`, origin).href;
}

export function presentationTourKey(slug: string | null) {
  return `presentation_tour:${slug ?? MAIN_VENUE}`;
}

/** Mostra il ritorno alla presentazione sulle pagine dei locali demo o durante una visita partita dalla presentazione. */
export function showPresentationReturn(pathname: string, licenseState: LicenseState | undefined, fromPresentation: boolean) {
  const clean = stripSlug(pathname).path;
  if (clean === "/presentazione" || clean === "/superadmin") return false;
  return licenseState === "demo" || fromPresentation;
}