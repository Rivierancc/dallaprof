import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, LockKeyhole, ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CashReturnLinks } from "@/components/cash-return-links";
import { companyQuery } from "@/components/company-identity";
import { useCustomer } from "@/lib/customer-context";
import { isRtl, LANGUAGES } from "@/lib/customer";
import { licenseQueryOptions, realOrders } from "@/lib/license";
import { venueModeQuery } from "@/lib/venue-mode";
import { presentationCopy, presentationPages, presentationTrials, SOFTWARE_NAME } from "@/lib/presentation";
import { venuePageTitle } from "@/lib/page-title";
import { availableGuides, selectedGuide } from "@/lib/manual-guides";
import { cleanCashMode } from "@/lib/cash-bank";

const description = "Scopri Riviera Menu Suite: Totem, tablet camerieri, Cassa e Back Office, con menu condiviso e manuali dedicati alle funzioni del locale.";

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
  const { language, setLanguage } = useCustomer();
  const t = presentationCopy(language);
  const cashMode = cleanCashMode(license.cash_mode);
  const pages = presentationPages(mode, language, cashMode);
  const simulation = license.state === "demo" && !realOrders(license);
  const venue = license.business_name || t.fallbackVenue;
  return <main dir={isRtl(language) ? "rtl" : "ltr"} className="presentation-page min-h-screen bg-background text-foreground">
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-5">
        <span className="font-bold">{SOFTWARE_NAME}</span>
        <div className="flex flex-wrap items-center gap-3">
          <CashReturnLinks enabled={cashMode !== "off"} />
          <span className="text-sm text-muted-foreground">{t.configFor.replace("{venue}", venue)}</span>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t.languageLabel}>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLanguage(l.code)}
                aria-pressed={language === l.code}
                aria-label={l.name}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors ${language === l.code ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-foreground hover:border-accent"}`}
              >
                <span aria-hidden="true">{l.flag}</span>
                <span>{l.code}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
    <section className="mx-auto max-w-6xl px-6 pb-10 pt-10 sm:pt-14">
      <p className="mb-6 text-sm font-bold uppercase text-accent">{license.state === "demo" ? t.eyebrowDemo : t.eyebrowLive}</p>
      <h1 className="max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{SOFTWARE_NAME}</h1>
      <p className="mt-4 text-xl">{t.subtitle}</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        {company.logo && <img src={company.logo} alt={t.logoAlt.replace("{venue}", venue)} className="h-20 w-32 object-contain" />}
        <p className="text-lg">{t.preparedFor} <strong>{venue}</strong></p>
      </div>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">{t.intro}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {presentationTrials(mode, cashMode).map((path) => <Button key={path} asChild><Link to={path}>{path === "/sala" ? t.ctaTablet : path === "/cassa" ? t.ctaCash : t.ctaKiosk}<ArrowRight className="size-4" /></Link></Button>)}
        {availableGuides(mode).map((guide) => <Button key={guide} asChild variant="outline"><Link to="/manuale" search={{ guida: guide }}>{guide === "restaurant" ? t.manualRestaurant : t.manualFastFood}</Link></Button>)}
        {cashMode !== "off" && <Button asChild variant="outline"><Link to="/manuale" search={{ guida: selectedGuide(mode) }} hash="cassa-banco"><BookOpen className="size-4" />{t.manualCash}</Link></Button>}
      </div>
    </section>
    <section className="border-t border-border">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <h2 className="text-2xl font-bold">{t.modulesTitle}</h2>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted-foreground">{t.modulesIntro}</p>
        <dl className="mt-6 grid gap-6 md:grid-cols-2">
          {[
            { title: t.fastFoodTitle, text: t.fastFoodDescription },
            { title: t.restaurantTitle, text: t.restaurantDescription },
            { title: t.bothTitle, text: t.bothDescription },
            { title: t.cashTitle, text: t.cashDescription },
          ].map((item) => <div key={item.title} className="min-w-0 border-s-2 border-accent ps-4"><dt className="text-lg font-bold">{item.title}</dt><dd className="mt-2 text-base leading-relaxed text-muted-foreground">{item.text}</dd></div>)}
        </dl>
      </div>
    </section>
    <section className="border-y border-border bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-6 px-6 py-7 md:grid-cols-[1fr_2fr]">
        <div><h2 className="text-xl font-bold">{t.tourTitle}</h2><p className="mt-2 text-sm text-muted-foreground">{simulation && mode === "fast_food" ? t.statusSim : t.statusReal}</p></div>
        <div className="space-y-3 text-base leading-relaxed">
          {cashMode !== "standalone" && mode !== "restaurant" && <p>{simulation ? t.tourSim : t.tourFastFood}</p>}
          {cashMode !== "standalone" && mode !== "fast_food" && <p>{t.tourRestaurant}</p>}
          {cashMode !== "off" && <p>{t.tourCash}</p>}
          <p className="flex items-start gap-2 text-muted-foreground"><LockKeyhole className="mt-1 size-4 shrink-0" /><span>{t.pinNotice}</span></p>
          {(!simulation || mode !== "fast_food") && <p className="text-sm text-muted-foreground">{t.realWarning}</p>}
        </div>
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-6 py-10" aria-label={t.sectionsTitle}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2"><h2 className="text-2xl font-bold">{t.sectionsTitle}</h2><span className="text-sm text-muted-foreground">{t.sectionsCount.replace("{n}", String(pages.length)).replace("{venue}", venue)}</span></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pages.map((page) => <article key={page.path} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2"><span aria-hidden="true" className="text-3xl">{page.icon}</span><span className="text-xs font-bold text-muted-foreground">{page.access === "staff" ? t.accessStaff : page.access === "tablet" ? t.accessTablet : t.accessPublic}</span></div>
          <h3 className="text-lg font-bold">{page.name}</h3>
          <p className="mb-5 mt-2 text-base leading-relaxed text-muted-foreground">{page.description}</p>
          <Button asChild variant="outline" className="mt-auto justify-between"><Link to={page.path} search={page.path === "/manuale" ? { guida: selectedGuide(mode) } : {}}>{t.openPage.replace("{name}", page.name)}<ArrowUpRight className="size-4 shrink-0" /></Link></Button>
          {page.path === "/manuale" && cashMode !== "off" && <Button asChild variant="outline" className="mt-3 justify-between"><Link to="/manuale" search={{ guida: selectedGuide(mode) }} hash="cassa-banco">{t.manualCash}<BookOpen className="size-4 shrink-0" /></Link></Button>}
        </article>)}
      </div>
    </section>
    <footer className="border-t border-border px-6 py-6 text-center text-sm text-muted-foreground">{t.footer.replace("{software}", SOFTWARE_NAME).replace("{venue}", venue)}</footer>
  </main>;
}