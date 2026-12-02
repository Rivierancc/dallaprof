import type { LicenseState, VenueMode } from "@/lib/license";
import { MAIN_VENUE, stripSlug, validSlug } from "@/lib/venue";

export const SOFTWARE_NAME = "Riviera Menu Suite";

export type PresentationPage = {
  path: "/" | "/menu-digitale" | "/cassa" | "/cucina" | "/display" | "/sala" | "/vetrina" | "/menu" | "/scorte" | "/cerca-piatti" | "/clienti" | "/admin" | "/manuale";
  name: string;
  icon: string;
  description: string;
  access: "public" | "staff" | "tablet";
  mode?: "fast_food" | "restaurant";
};

const PAGES: PresentationPage[] = [
  { path: "/", name: "Totem ordini", icon: "🖥️", description: "Il cliente sceglie i piatti, personalizza ingredienti ed extra e riceve il numero da presentare alla cassa.", access: "public", mode: "fast_food" },
  { path: "/menu-digitale", name: "Menu digitale", icon: "📱", description: "Categorie, foto e prezzi da consultare sul telefono, anche in più lingue. Non raccoglie ordini.", access: "public" },
  { path: "/cassa", name: "Punto cassa", icon: "💳", description: "Il personale conferma l’incasso in contanti o con carta e invia gli ordini pagati in cucina. Gestisce anche i conti dei tavoli.", access: "staff" },
  { path: "/cucina", name: "Monitor cucina", icon: "👨‍🍳", description: "Comande aggiornate in tempo reale: piatti da preparare, ingredienti, ordini pronti e consegne.", access: "staff" },
  { path: "/display", name: "Tabellone clienti", icon: "📺", description: "Mostra i numeri degli ordini in preparazione e pronti da ritirare, con avvisi sonori.", access: "public", mode: "fast_food" },
  { path: "/sala", name: "Sala e tavoli", icon: "🍽️", description: "I camerieri aprono i tavoli, aggiungono piatti e inviano le comande in cucina; il conto si chiude in cassa.", access: "tablet", mode: "restaurant" },
  { path: "/vetrina", name: "Vetrina del locale", icon: "🖼️", description: "Foto, video e piatti con prezzi su uno schermo dedicato, con QR code per consultare il menu.", access: "public", mode: "fast_food" },
  { path: "/menu", name: "Gestione menu", icon: "📋", description: "Categorie, piatti, prezzi, foto, offerte e ingredienti modificabili dal personale del locale.", access: "staff" },
  { path: "/scorte", name: "Scorte e allergeni", icon: "📦", description: "Disponibilità degli ingredienti, soglie da riordinare, allergeni e prodotti surgelati. Si attiva dall’Admin.", access: "staff" },
  { path: "/cerca-piatti", name: "Cerca piatti", icon: "🔎", description: "Ricerca nel catalogo per nome, ingrediente o fascia di prezzo.", access: "staff" },
  { path: "/clienti", name: "Rubrica clienti", icon: "👥", description: "Schede cliente, storico, preferenze, compleanni e iniziative di fidelizzazione del locale.", access: "staff", mode: "fast_food" },
  { path: "/admin", name: "Admin del locale", icon: "⚙️", description: "Logo, lingue, schermi, codici e impostazioni condivise: il centro di controllo del locale.", access: "staff" },
  { path: "/manuale", name: "Manuale", icon: "📖", description: "Istruzioni consultabili con ricerca per conoscere le funzioni e le impostazioni disponibili.", access: "public" },
];

export function presentationPages(mode: VenueMode) {
  return PAGES.filter((page) => !page.mode || mode === "both" || page.mode === mode);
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