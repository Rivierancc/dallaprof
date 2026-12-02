import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, LockKeyhole, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { companyQuery } from "@/components/company-identity";
import { licenseQueryOptions, realOrders } from "@/lib/license";
import { venueModeQuery } from "@/lib/venue-mode";
import { presentationPages, SOFTWARE_NAME } from "@/lib/presentation";
import { venuePageTitle } from "@/lib/page-title";

const description = "Scopri Riviera Menu Suite: totem, menu digitale, cassa, cucina e gestione del locale, con collegamenti per provare ogni sezione.";

export const Route = createFileRoute("/presentazione")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(companyQuery),
      context.queryClient.ensureQueryData(licenseQueryOptions),
      context.queryClient.ensureQueryData(venueModeQuery),
    ]);
  },
  head: ({ matches }) => ({ meta: [
    { title: venuePageTitle("Presentazione", matches) },
    { name: "description", content: description },
    { property: "og:title", content: venuePageTitle("Presentazione", matches) },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Presentation,
  errorComponent: () => <main className="presentation-page p-8"><h1 className="text-2xl font-bold">Presentazione non disponibile</h1><p>Ricarica la pagina per riprovare.</p></main>,
  notFoundComponent: () => <main className="presentation-page p-8"><h1 className="text-2xl font-bold">Locale non trovato</h1></main>,
});

function Presentation() {
  const { data: company } = useSuspenseQuery(companyQuery);
  const { data: license } = useSuspenseQuery(licenseQueryOptions);
  const { data: mode } = useSuspenseQuery(venueModeQuery);
  const pages = presentationPages(mode);
  const simulation = license.state === "demo" && !realOrders(license);
  return <main className="presentation-page min-h-screen bg-background text-foreground">
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-5">
        <span className="font-bold">{SOFTWARE_NAME}</span>
        <span className="text-sm text-muted-foreground">Configurazione per {license.business_name || "questo locale"}</span>
      </div>
    </header>
    <section className="mx-auto max-w-6xl px-6 pb-10 pt-10 sm:pt-14">
      <p className="mb-6 text-sm font-bold uppercase text-accent">{license.state === "demo" ? "Ambiente dimostrativo" : "Presentazione del gestionale"}</p>
      <h1 className="max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{SOFTWARE_NAME}</h1>
      <p className="mt-4 text-xl">Piattaforma gestionale per la ristorazione</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        {company.logo && <img src={company.logo} alt={`Logo di ${license.business_name || "questo locale"}, destinatario della presentazione`} className="h-20 w-32 object-contain" />}
        <p className="text-lg">Presentazione preparata per <strong>{license.business_name || "questo locale"}</strong></p>
      </div>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">Esplora questa configurazione di Riviera Menu Suite: dal menu alla comanda, dalla cucina alla cassa, scopri le sezioni dal punto di vista dei clienti e del personale.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild><Link to={mode === "restaurant" ? "/menu-digitale" : "/"}> {mode === "restaurant" ? "Consulta il menu" : "Prova il totem"}<ArrowRight className="size-4" /></Link></Button>
        <Button asChild variant="outline"><Link to="/manuale">Apri il manuale</Link></Button>
      </div>
    </section>
    <section className="border-y border-border bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-6 px-6 py-7 md:grid-cols-[1fr_2fr]">
        <div><h2 className="text-xl font-bold">Il percorso di prova</h2><p className="mt-2 text-sm text-muted-foreground">{simulation ? "Questo locale usa ordini simulati." : "Questo locale può ricevere ordini reali."}</p></div>
        <div className="space-y-3 text-base leading-relaxed">
          {simulation ? <p>Puoi scegliere e personalizzare i piatti al totem, ma la simulazione non invia ordini alla cassa o alla cucina.</p> : mode === "restaurant" ? <p>Apri un tavolo in Sala, invia una comanda in Cucina e consulta il conto in Cassa.</p> : <p>Scegli un piatto al Totem, conferma l’incasso in Cassa e segui la preparazione in Cucina e sul Tabellone.</p>}
          <p className="flex items-start gap-2 text-muted-foreground"><LockKeyhole className="mt-1 size-4 shrink-0" /><span>Per le sezioni riservate chiedi il PIN al responsabile. La Sala richiede il PIN di un tablet autorizzato. Nessun codice è incluso in questo link.</span></p>
          {!simulation && <p className="text-sm text-muted-foreground">Le operazioni effettuate sono reali. Prima delle prove, il responsabile deve disattivare la stampa fiscale e verificare le stampanti automatiche.</p>}
        </div>
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-6 py-10" aria-label="Sezioni del locale">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2"><h2 className="text-2xl font-bold">Entra nel locale</h2><span className="text-sm text-muted-foreground">{pages.length} sezioni · {license.business_name}</span></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pages.map((page) => <article key={page.path} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2"><span aria-hidden="true" className="text-3xl">{page.icon}</span><span className="text-xs font-bold text-muted-foreground">{page.access === "staff" ? "PIN personale" : page.access === "tablet" ? "PIN tablet" : "Accesso libero"}</span></div>
          <h3 className="text-lg font-bold">{page.name}</h3>
          <p className="mb-5 mt-2 text-base leading-relaxed text-muted-foreground">{page.description}</p>
          <Button asChild variant="outline" className="mt-auto justify-between"><Link to={page.path}>Apri {page.name}<ArrowUpRight className="size-4 shrink-0" /></Link></Button>
        </article>)}
      </div>
    </section>
    <footer className="border-t border-border px-6 py-6 text-center text-sm text-muted-foreground">Software: {SOFTWARE_NAME} · Presentazione preparata per {license.business_name || "questo locale"}</footer>
  </main>;
}