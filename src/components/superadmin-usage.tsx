import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { isMasterAccessExpired as isExpired } from "@/lib/master-access";
import { getVenueUsageDetail } from "@/lib/usage-metrics.functions";
import { formatLastSeen, USAGE_PERIOD_LABELS, type UsagePeriod } from "@/lib/usage-metrics";

const PERIODS: UsagePeriod[] = ["today", "7d", "30d"];
const fmt = (n: number) => n.toLocaleString("it-IT");

export function SuperAdminUsagePanel({
  venueId,
  venueName,
  onBack,
}: {
  venueId: string;
  venueName: string;
  onBack: () => void;
}) {
  const router = useRouter();
  const load = useServerFn(getVenueUsageDetail);
  const [period, setPeriod] = useState<UsagePeriod>("today");
  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["superadmin-usage", venueId, period],
    queryFn: () => load({ data: { venueId, period } }),
    retry: false,
  });

  useEffect(() => {
    if (isExpired(error)) void router.invalidate();
  }, [error, router]);

  const maxHourTouches = data ? Math.max(1, ...data.hourly.map((h) => h.touches)) : 1;

  return (
    <div className="superadmin-page">
      <main className="mx-auto flex max-w-4xl flex-col gap-6 p-6 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-5xl text-accent sm:text-6xl">Attività · {venueName}</h1>
            <p className="mt-1 text-base text-muted-foreground">
              Solo contatori tecnici anonimi: nessun incasso, importo o dato sensibile viene salvato.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void refetch()} disabled={isFetching}>
              {isFetching ? "Aggiorno…" : "↻ Aggiorna"}
            </Button>
            <Button variant="secondary" onClick={onBack}>← Elenco locali</Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-xl px-5 py-2.5 text-lg font-bold transition-colors ${
                period === p ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
              }`}
            >
              {USAGE_PERIOD_LABELS[p]}
            </button>
          ))}
        </div>

        {!data ? (
          <section className="rounded-2xl bg-card p-6 text-xl">Caricamento statistiche…</section>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <section className="rounded-2xl bg-card p-5">
                <p className="text-sm uppercase tracking-wide text-muted-foreground">Stato sistema</p>
                <p className="mt-2 flex items-center gap-2 text-2xl font-bold">
                  <span className={`inline-block h-3.5 w-3.5 rounded-full ${data.activeNow ? "bg-green-500" : "bg-muted-foreground/50"}`} />
                  {data.activeNow ? "Attivo di recente" : "Fermo"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{formatLastSeen(data.lastSeenAt)}</p>
              </section>

              <section className="rounded-2xl bg-card p-5">
                <p className="text-sm uppercase tracking-wide text-muted-foreground">Tocchi a schermo</p>
                <p className="mt-2 font-display text-5xl text-accent">{fmt(data.totals.touches)}</p>
                <p className="mt-1 text-sm text-muted-foreground">Interazioni rilevate ({USAGE_PERIOD_LABELS[period].toLowerCase()})</p>
              </section>

              <section className="rounded-2xl bg-card p-5">
                <p className="text-sm uppercase tracking-wide text-muted-foreground">Schermate (Apre / Chiude)</p>
                <p className="mt-2 font-display text-5xl">
                  {fmt(data.totals.appOpens)} <span className="text-2xl text-muted-foreground">/ {fmt(data.totals.appCloses)}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">Aperture e chiusure sessione</p>
              </section>

              <section className="rounded-2xl bg-card p-5">
                <p className="text-sm uppercase tracking-wide text-muted-foreground">Conti & Chiusure Z</p>
                <p className="mt-2 font-display text-5xl">
                  {fmt(data.totals.tabOpens)} <span className="text-2xl text-muted-foreground">/ {fmt(data.totals.tabCloses)}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Aperti / Chiusi · Rapporti Z: <strong>{fmt(data.totals.zCloses)}</strong>
                </p>
              </section>
            </div>

            <section className="grid gap-4 rounded-2xl bg-card p-5">
              <h2 className="font-display text-3xl">Dettaglio per postazione</h2>
              {data.surfaces.length === 0 ? (
                <p className="text-lg text-muted-foreground">
                  Nessuna interazione registrata in questo periodo.
                </p>
              ) : (
                <div className="grid gap-3">
                  {data.surfaces.map((s) => (
                    <div
                      key={s.surface}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/30 px-4 py-3"
                    >
                      <div>
                        <p className="text-xl font-bold">{s.label}</p>
                        <p className="text-sm text-muted-foreground">Ultimo contatto: {formatLastSeen(s.lastSeenAt)}</p>
                      </div>
                      <div className="flex flex-wrap gap-4 text-base">
                        <span><strong>{fmt(s.touches)}</strong> tocchi</span>
                        <span><strong>{fmt(s.appOpens)}</strong> aperture / <strong>{fmt(s.appCloses)}</strong> chiusure</span>
                        {(s.tabOpens > 0 || s.tabCloses > 0) && (
                          <span><strong>{fmt(s.tabOpens)}</strong> conti aperti · <strong>{fmt(s.tabCloses)}</strong> chiusi</span>
                        )}
                        {s.zCloses > 0 && <span><strong>{fmt(s.zCloses)}</strong> rapporti Z</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="grid gap-4 rounded-2xl bg-card p-5">
              <h2 className="font-display text-3xl">Fasce orarie di utilizzo (tocchi)</h2>
              <div className="grid grid-cols-12 items-end gap-1.5 pt-2 sm:grid-cols-24">
                {data.hourly.map((h) => {
                  const pct = h.touches > 0 ? Math.max(10, Math.round((h.touches / maxHourTouches) * 100)) : 4;
                  return (
                    <div key={h.hour} className="flex flex-col items-center gap-1" title={`${String(h.hour).padStart(2, "0")}:00 — ${fmt(h.touches)} tocchi`}>
                      <div className="flex h-28 w-full items-end justify-center rounded bg-background/25 p-0.5">
                        <div
                          className={`w-full rounded-sm transition-all ${h.touches > 0 ? "bg-accent" : "bg-muted-foreground/20"}`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground">{String(h.hour).padStart(2, "0")}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}