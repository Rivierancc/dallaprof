import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PasskeyLogin, PasskeyManager } from "@/components/passkey";
import { SuperManual } from "@/components/super-manual";
import { createVenue, getLicense, listVenues, masterLogin, requestMasterReset, resetMasterWithCode, getRecoveryEmail, saveRecoveryEmail, resetVenuePin, resetVenueManagerPin, masterLogout, masterStatus, saveLicense, type LicenseRow } from "@/lib/license.functions";
import { INVOICE_MODES, cleanInvoiceMode } from "@/lib/invoices";
import { MAX_TABLETS_CEILING, MODES, PLANS, cleanMaxTablets, cleanMode } from "@/lib/license";
import { gateFlags } from "@/lib/gate";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { isMasterAccessExpired as isExpired } from "@/lib/master-access";
import { PresentationShare } from "@/components/presentation-share";
import { VenueDelete } from "@/components/venue-delete";
import { CASH_MODES, cleanCashMode } from "@/lib/cash-bank";
import { SuperAdminUsagePanel } from "@/components/superadmin-usage";
import { getVenuesUsageOverview } from "@/lib/usage-metrics.functions";
import { formatLastSeen } from "@/lib/usage-metrics";
import { DeviceInstallShare } from "@/components/device-install-share";

export const Route = createFileRoute("/superadmin")({
  loader: () => masterStatus(),
  head: () => ({ meta: [
    { title: "Super Admin — Riviera Menu Suite" }, { name: "description", content: "Gestione riservata di locali, licenze e menu iniziali di Riviera Menu Suite." },
    { property: "og:title", content: "Super Admin — Riviera Menu Suite" }, { property: "og:description", content: "Gestione riservata di locali, licenze e menu iniziali di Riviera Menu Suite." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow, noarchive" },
  ] }),
  component: SuperAdmin,
});

const input = "superadmin-field w-full rounded-xl border px-4 py-3 text-xl";

function PwInput({ value, onChange, placeholder, auto }: { value: string; onChange: (v: string) => void; placeholder: string; auto: string }) {
  const [show, setShow] = useState(false);
  return <div className="relative">
    <input type={show ? "text" : "password"} autoComplete={auto} placeholder={placeholder} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className={input + " pr-16"} />
    <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Nascondi password" : "Mostra password"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-3 py-1 text-2xl">{show ? "🙈" : "👁️"}</button>
  </div>;
}
function pwCheck(pw: string, again: string) {
  if (pw.length < 8) return "La password deve avere almeno 8 caratteri";
  if (pw !== again) return "Le due password non coincidono";
  return "";
}

function SuperAdmin() {
  const st = Route.useLoaderData();
  return st.unlocked ? <Venues /> : <Login configured={st.configured} />;
}

function Login({ configured }: { configured: boolean }) {
  const router = useRouter();
  const login = useServerFn(masterLogin);
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [err, setErr] = useState(""); const [forgot, setForgot] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (!configured) { const c = pwCheck(pw, pw2); if (c) return setErr(c); }
    const r = await login({ data: configured ? { password: pw, ...gateFlags() } : { password: "", newPassword: pw, ...gateFlags() } }).catch(() => ({ ok: false, reason: "Errore" }));
    if (r.ok) router.invalidate(); else setErr(r.reason);
  };
  return <div className="superadmin-page"><main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
    <h1 className="font-display text-6xl text-accent">Area riservata</h1>
    <p className="text-lg text-muted-foreground">{configured ? "Inserisci la password Master." : "Prima volta: scegli la password Master (almeno 8 caratteri). Devi essere già entrato in Admin con il PIN del personale su questo dispositivo."}</p>
    {configured && <PasskeyLogin />}
    <form onSubmit={submit} className="flex flex-col gap-4">
      <PwInput value={pw} onChange={setPw} placeholder="Password Master" auto={configured ? "current-password" : "new-password"} />
      {!configured && <PwInput value={pw2} onChange={setPw2} placeholder="Ripeti la password" auto="new-password" />}
      {!configured && pw2 && <p className="text-lg">{pw === pw2 ? "✅ Le password coincidono" : "❌ Le password non coincidono"}</p>}
      {err && <p className="text-lg text-destructive">{err}</p>}
      <Button type="submit" className="h-14 text-xl">{configured ? "Entra" : "Imposta password"}</Button>
    </form>
    {configured && <button type="button" onClick={() => setForgot(!forgot)} className="text-lg underline">Password dimenticata?</button>}
    {forgot && <ForgotMaster />}
  </main></div>;
}

const STATUS: Record<string, [string, string]> = { active: ["Attivo", "bg-green-600"], demo: ["In prova", "bg-yellow-500"], expired: ["Scaduto", "bg-red-600"] };
const PAGES: [string, string][] = [["", "Totem"], ["/cucina", "Cucina"], ["/display", "Tabellone"], ["/menu", "Menu"], ["/admin", "Admin"]];

export function Venues() {
  const router = useRouter();
  const list = useServerFn(listVenues); const logout = useServerFn(masterLogout);
  const loadUsage = useServerFn(getVenuesUsageOverview);
  const { data, refetch, error } = useQuery({ queryKey: ["venues"], queryFn: () => list(), retry: false });
  const { data: usageMap, refetch: refetchUsage } = useQuery({ queryKey: ["venues-usage-overview"], queryFn: () => loadUsage(), retry: false });
  useEffect(() => {
    if (isExpired(error)) void router.invalidate();
  }, [error, router]);
  const [open, setOpen] = useState<string | null>(null);
  const [usageVenue, setUsageVenue] = useState<{ id: string; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [manual, setManual] = useState(false);
  if (manual) return <SuperManual onBack={() => setManual(false)} />;
  if (pwOpen) return <MasterPassword onBack={() => setPwOpen(false)} />;
  if (usageVenue) return <SuperAdminUsagePanel venueId={usageVenue.id} venueName={usageVenue.name} onBack={() => { setUsageVenue(null); void refetchUsage(); }} />;
  if (open) return <LicensePanel venueId={open} onBack={() => { setOpen(null); void refetch(); }} />;
  return <div className="superadmin-page"><main className="mx-auto flex max-w-4xl flex-col gap-6 p-6 pb-24">
    <div className="flex items-center justify-between gap-4">
      <h1 className="font-display text-6xl text-accent">I tuoi locali</h1>
      <Button variant="secondary" onClick={async () => { await logout({ data: gateFlags() }); router.invalidate(); }}>Esci</Button>
    </div>
    <div className="flex flex-wrap gap-3">
      <Button onClick={() => setAdding(!adding)} className="h-14 px-8 text-xl">{adding ? "Chiudi" : "+ Nuovo locale"}</Button>
      <Button variant="secondary" onClick={() => setPwOpen(true)} className="h-14 px-8 text-xl">🔑 Password e Face ID</Button>
      <Button variant="secondary" onClick={() => setManual(true)} className="h-14 px-8 text-xl">📖 Manuale fornitore</Button>
    </div>
    {adding && <NewVenue onDone={(id) => { setAdding(false); void refetch(); setOpen(id); }} />}
    {error && <section role="alert" className="grid gap-3 p-5 text-lg">
      <p>Non è stato possibile caricare i locali: {error.message}</p>
      <Button variant="secondary" onClick={() => void refetch()}>Riprova</Button>
    </section>}
    {!error && !data && <p className="text-xl">Caricamento…</p>}
    {!error && data?.length === 0 && <section className="rounded-2xl p-6 text-xl">
      Non ci sono ancora locali. Usa «+ Nuovo locale» per aggiungerne uno.
    </section>}
    {!error && data && data.length > 0 && <div className="grid gap-3">
      {data.map((v) => { const [label, color] = STATUS[v.status] ?? STATUS["expired"]!; const u = usageMap?.[v.id]; return (
        <div key={v.id} data-status={v.status} className="superadmin-venue-card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`rounded-full px-3 py-1 text-sm font-bold text-black ${color}`}>{label}</span>
            <span className="font-display text-3xl">{v.name}</span>
            <span className="text-muted-foreground">/{v.slug}</span>
            <span className="ml-auto text-muted-foreground"><span className="mr-2 rounded bg-secondary px-2">{MODES[cleanMode(v.mode)]}</span><span className={v.plan === "perpetua" ? "rounded bg-blue-600 px-2 text-white" : ""}>{PLANS[v.plan as keyof typeof PLANS] ?? v.plan}</span>{v.expires_at ? ` · scade il ${new Date(v.expires_at).toLocaleDateString("it-IT")}` : ""}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className={`inline-block h-2.5 w-2.5 rounded-full ${u?.activeNow ? "bg-green-500" : "bg-muted-foreground/45"}`} />
              {u ? formatLastSeen(u.lastSeenAt) : "Nessuna attività rilevata"}
            </span>
            {u && <span>Oggi: <strong>{u.todayTouches.toLocaleString("it-IT")}</strong> tocchi · <strong>{u.todayOpens}</strong> aperture · <strong>{u.todayCloses}</strong> chiusure</span>}
            {cleanMode(v.mode) !== "fast_food" && (
              <span>📱 Tablet sala: <strong>{v.active_tablets}{v.max_tablets !== null ? `/${v.max_tablets}` : " (illimitati)"}</strong></span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {PAGES.filter(([p]) => v.invoice_mode === "standalone" ? false : v.cash_mode === "standalone" ? ["/menu", "/admin"].includes(p) : cleanMode(v.mode) !== "restaurant" || (p !== "" && p !== "/display")).map(([p, l]) => <a key={l} href={`/${v.slug}${p}`} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-1 text-base">{l} ↗</a>)}
            {v.invoice_mode !== "standalone" && v.cash_mode !== "standalone" && cleanMode(v.mode) !== "fast_food" && <a href={`/${v.slug}/sala`} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-1 text-base">Sala ↗</a>}
            {v.invoice_mode !== "standalone" && v.cash_mode !== "off" && <a href={`/${v.slug}/cassa`} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-1 text-base">Cassa ↗</a>}
            <Button asChild variant="outline" size="sm"><a href={`/${v.slug}/fatture`} target="_blank" rel="noreferrer">Riviera Fattura ↗</a></Button>
            {v.invoice_mode !== "standalone" && <PresentationShare slug={v.slug} />}
            <div className="ml-auto flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setUsageVenue({ id: v.id, name: v.name })}>📊 Attività</Button>
              <Button size="sm" onClick={() => setOpen(v.id)}>Licenza e dati</Button>
            </div>
          </div>
          <DeviceInstallShare venue={v} />
        </div>); })}
    </div>}
  </main></div>;
}

function NewVenue({ onDone }: { onDone: (id: string) => void }) {
  const router = useRouter();
  const create = useServerFn(createVenue);
  const [f, setF] = useState({ name: "", slug: "", email: "", pin: "", status: "demo", plan: "prova", expires_at: "" });
  const [starterMenu, setStarterMenu] = useState(true);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((o) => ({ ...o, [k]: v, ...(k === "name" && !o.slug ? {} : {}) }));
  const auto = (name: string) => name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "").slice(0, 40);
  const submit = async () => {
    setErr(""); setBusy(true);
    try { const r = await create({ data: { ...f, expires_at: f.expires_at || null, starterMenu } }); onDone(r.id); }
    catch (e) { if (isExpired(e)) { await router.invalidate(); return; } setErr(e instanceof Error ? e.message : "Errore"); }
    finally { setBusy(false); }
  };
  const field = (k: keyof typeof f, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="flex flex-col gap-1 text-lg">{label}
    <input value={f[k]} onChange={(e) => k === "name" ? setF((o) => ({ ...o, name: e.target.value, slug: o.slug && o.slug !== auto(o.name) ? o.slug : auto(e.target.value) })) : set(k, e.target.value)} className={input} {...extra} /></label>;
  return <section className="grid gap-4 rounded-2xl bg-card p-5">
    <h2 className="font-display text-4xl">Nuovo locale</h2>
    {field("name", "Nome del locale *")}
    {field("slug", "Nome breve per il link * (solo lettere minuscole, numeri, trattini)")}
    {f.slug && <p className="text-muted-foreground">Totem: {typeof window !== "undefined" ? window.location.origin : ""}/{f.slug}</p>}
    {field("email", "Email del titolare *", { type: "email" })}
    {field("pin", "PIN del personale * (4–12 cifre, il titolare potrà cambiarlo)", { inputMode: "numeric" })}
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="flex flex-col gap-1 text-lg">Stato
        <select value={f.status} onChange={(e) => set("status", e.target.value)} className={input}>
          <option value="demo">In prova (demo)</option><option value="active">Attivo</option><option value="expired">Scaduto</option></select></label>
      <label className="flex flex-col gap-1 text-lg">Piano
        <select value={f.plan} onChange={(e) => set("plan", e.target.value)} className={input}>
          {Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {field("expires_at", "Scadenza", { type: "date" })}
    </div>
    <div className="flex items-center justify-between gap-4 border-y py-4">
      <label htmlFor="starter-menu" className="text-lg">Pre-carica menu di prova
        <span className="mt-1 block text-base text-muted-foreground">21 piatti · Antipasti, Primi, Secondi, Pizze, Hamburger, Bevande e Caffetteria</span>
      </label>
      <Switch id="starter-menu" checked={starterMenu} onCheckedChange={setStarterMenu} disabled={busy} />
    </div>
    {err && <p className="text-lg text-destructive">⚠️ {err}</p>}
    <Button disabled={busy} onClick={submit} className="h-14 text-xl">{busy ? "Creazione…" : "Crea locale"}</Button>
  </section>;
}

function LicensePanel({ venueId, onBack }: { venueId: string; onBack: () => void }) {
  const router = useRouter(); const qc = useQueryClient();
  const load = useServerFn(getLicense); const save = useServerFn(saveLicense);
  const logout = useServerFn(masterLogout);
  const { data } = useQuery({ queryKey: ["license-full", venueId], queryFn: () => load({ data: { venueId } }) });
  const [d, setD] = useState<(LicenseRow & { active_tablets?: number }) | null>(null);
  const [msg, setMsg] = useState("");
  if (!d && data) setD(data);
  if (!d) return <div className="superadmin-page"><main className="p-10 text-2xl">Caricamento…</main></div>;
  const set = (k: keyof LicenseRow, v: unknown) => setD((o) => ({ ...(o ?? d), [k]: v } as LicenseRow));
  const text = (k: keyof LicenseRow, label: string, req = false) => <label className="flex flex-col gap-1 text-lg">
    <span>{label}{req && " *"}</span><input value={String(d[k] ?? "")} onChange={(e) => set(k, e.target.value)} className={input} />
  </label>;
  const doSave = async () => {
    setMsg("");
    try { await save({ data: { ...d, venueId } }); setMsg("✅ Salvato"); qc.invalidateQueries({ queryKey: ["license"] }); }
    catch (e) { if (isExpired(e)) { await router.invalidate(); return; } setMsg("⚠️ " + (e instanceof Error ? e.message : "Errore")); }
  };
  return <div className="superadmin-page"><main className="mx-auto flex max-w-3xl flex-col gap-8 p-6 pb-24">
    <div className="flex items-center justify-between gap-4">
      <h1 className="font-display text-6xl text-accent">Licenza del locale</h1>
      <div className="flex gap-2"><Button variant="secondary" onClick={onBack}>← Elenco locali</Button>
      <Button variant="secondary" onClick={async () => { await logout({ data: gateFlags() }); router.invalidate(); }}>Esci</Button></div>
    </div>

    <section className="grid gap-4 rounded-2xl bg-card p-5">
      <h2 className="font-display text-4xl">Stato e piano</h2>
      {text("business_name", "Nome del locale / insegna", true)}
      {text("owner_email", "Email del titolare", true)}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-lg">Stato licenza *
          <select value={d.status} onChange={(e) => set("status", e.target.value)} className={input}>
            <option value="demo">In prova (demo)</option><option value="active">Attivo (abbonamento)</option><option value="expired" disabled={d.plan === "perpetua"}>Scaduto{d.plan === "perpetua" ? " (non con Perpetua)" : ""}</option>
          </select></label>
        <label className="flex flex-col gap-1 text-lg">Tipo di piano *
          <select value={d.plan} onChange={(e) => { set("plan", e.target.value); if (e.target.value === "perpetua") { set("expires_at", null); if (d.status === "expired") set("status", "active"); } }} className={input}>
            {Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
        <label className="flex flex-col gap-1 text-lg">Data di scadenza
          <input type="date" disabled={d.plan === "perpetua"} value={d.expires_at ?? ""} onChange={(e) => set("expires_at", e.target.value || null)} className={`${input} disabled:opacity-50`} /></label>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          aria-pressed={d.plan === "annuale"}
          onClick={() => { const t = new Date(); t.setFullYear(t.getFullYear() + 1); set("plan", "annuale"); set("expires_at", t.toISOString().slice(0, 10)); }}
          className={`rounded-xl px-5 py-3 text-lg font-bold ${d.plan === "annuale" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
        >📅 Annuale (scade tra 1 anno)</button>
        <button
          type="button"
          aria-pressed={d.plan === "perpetua"}
          onClick={() => { set("plan", "perpetua"); set("expires_at", null); set("status", "active"); }}
          className={`rounded-xl px-5 py-3 text-lg font-bold ${d.plan === "perpetua" ? "bg-blue-600 text-white ring-4 ring-blue-300" : "bg-secondary text-secondary-foreground"}`}
        >♾️ Perpetua (nessuna scadenza)</button>
      </div>
      <div className="grid gap-2"><span className="text-lg">Modalità del locale (la decidi solo tu)</span>
        <div className="flex flex-wrap gap-3">{Object.entries(MODES).map(([k, v]) => (
          <button key={k} type="button" onClick={() => set("mode", k)} aria-pressed={cleanMode(d.mode) === k}
            className={`rounded-xl px-5 py-3 text-lg font-bold ${cleanMode(d.mode) === k ? "bg-primary text-primary-foreground ring-4 ring-ring" : "bg-secondary text-secondary-foreground"}`}>{v}</button>))}</div></div>
      {cleanMode(d.mode) !== "fast_food" && (
        <div className="grid gap-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-lg font-semibold">📱 Tablet camerieri attivabili</span>
            <span className="text-sm text-muted-foreground">Configurati nel locale: <strong>{data?.active_tablets ?? 0}</strong></span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => set("max_tablets", null)}
              aria-pressed={d.max_tablets === null}
              className={`rounded-xl px-4 py-2.5 text-base font-bold ${d.max_tablets === null ? "bg-primary text-primary-foreground ring-4 ring-ring" : "bg-secondary text-secondary-foreground"}`}
            >
              Illimitati
            </button>
            <button
              type="button"
              onClick={() => set("max_tablets", d.max_tablets ?? Math.max(1, data?.active_tablets ?? 1))}
              aria-pressed={d.max_tablets !== null}
              className={`rounded-xl px-4 py-2.5 text-base font-bold ${d.max_tablets !== null ? "bg-primary text-primary-foreground ring-4 ring-ring" : "bg-secondary text-secondary-foreground"}`}
            >
              Numero massimo
            </button>
            {d.max_tablets !== null && (
              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" size="sm" aria-label="Riduci numero massimo tablet" onClick={() => set("max_tablets", Math.max(0, (d.max_tablets ?? 1) - 1))}>−</Button>
                <input
                  type="number"
                  min={0}
                  max={MAX_TABLETS_CEILING}
                  aria-label="Numero massimo di tablet camerieri"
                  value={d.max_tablets}
                  onChange={(e) => set("max_tablets", cleanMaxTablets(e.target.value) ?? 0)}
                  className={`${input} w-24 text-center`}
                />
                <Button type="button" variant="secondary" size="sm" aria-label="Aumenta numero massimo tablet" onClick={() => set("max_tablets", Math.min(MAX_TABLETS_CEILING, (d.max_tablets ?? 0) + 1))}>+</Button>
              </div>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {d.max_tablets === null
              ? "Il locale può attivare tutti i tablet camerieri che desidera da Admin."
              : d.max_tablets === 0
                ? "Con 0 il locale non può aggiungere nuovi tablet camerieri."
                : `Il locale può attivare al massimo ${d.max_tablets} ${d.max_tablets === 1 ? "tablet cameriere" : "tablet camerieri"}.`}
          </p>
          {d.max_tablets !== null && (data?.active_tablets ?? 0) > d.max_tablets && (
            <p className="text-sm font-medium text-amber-500">
              Il locale ha già {data?.active_tablets} tablet configurati: quelli esistenti restano attivi ma non potrà aggiungerne altri finché non rientra nel limite.
            </p>
          )}
        </div>
      )}
      <p className="text-muted-foreground">Superata la data di scadenza il locale passa automaticamente a «Scaduto».</p>
      <label className="grid gap-2 text-lg">Cassa
        <select className={input} value={cleanCashMode(d.cash_mode)} onChange={(e) => set("cash_mode", cleanCashMode(e.target.value))}>
          {Object.entries(CASH_MODES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="grid gap-2 text-lg">Riviera Fattura
        <select aria-label="Abilitazione Riviera Fattura" className={input} value={cleanInvoiceMode(d.invoice_mode)} onChange={e => set("invoice_mode", cleanInvoiceMode(e.target.value))}>
          {Object.entries(INVOICE_MODES).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <p className="text-sm text-muted-foreground">Spenta: nessun pulsante in cassa. In cassa: sezione dedicata e accesso autonomo. Solo Riviera Fattura: ingresso direttamente nelle fatture, anche senza Cassa. Premi Salva per applicare la scelta.</p>
    </section>

    <section className="grid gap-4 rounded-2xl bg-card p-5">
      <h2 className="font-display text-4xl">Regole della demo</h2>
      <label className="flex flex-col gap-1 text-lg">Numero massimo di piatti
        <input type="number" min={0} value={d.demo.max_products} onChange={(e) => set("demo", { ...d.demo, max_products: Number(e.target.value) })} className={input} /></label>
      <label className="flex flex-col gap-1 text-lg">Ordini al totem
        <select value={d.demo.orders} onChange={(e) => set("demo", { ...d.demo, orders: e.target.value })} className={input}>
          <option value="simulate">Solo simulazione (non arrivano in cassa)</option><option value="real">Ordini reali consentiti</option>
        </select></label>
      <label className="flex items-center gap-3 text-lg"><input type="checkbox" className="size-6" checked={d.demo.badge} onChange={(e) => set("demo", { ...d.demo, badge: e.target.checked })} /> Mostra la scritta «Modalità dimostrativa» sul totem</label>
    </section>

    <section className="grid gap-4 rounded-2xl bg-card p-5">
      <h2 className="font-display text-4xl">Dati per fattura (facoltativi)</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("company_name", "Ragione sociale")}{text("vat", "Partita IVA / Codice fiscale")}
        {text("address", "Indirizzo")}{text("city", "Città")}
        {text("sdi", "Codice univoco SDI")}{text("pec", "PEC")}
        {text("phone", "Cellulare / WhatsApp")}
      </div>
      <label className="flex flex-col gap-1 text-lg">Note interne
        <textarea rows={4} value={d.notes} onChange={(e) => set("notes", e.target.value)} className={input} /></label>
    </section>

    <div className="sticky bottom-4 flex items-center gap-4">
      <Button onClick={doSave} className="h-16 px-10 font-display text-3xl">Salva</Button>
      {msg && <span className="rounded-xl bg-card px-4 py-2 text-lg">{msg}</span>}
    </div>

    <section className="grid gap-3 rounded-2xl bg-card p-5">
      <h2 className="font-display text-4xl">PIN del personale</h2>
      <p className="text-muted-foreground">Serve per entrare in Cucina, Cassa, Menu e Admin di questo locale. Il titolare può cambiarlo anche da solo.</p>
      <PinReset venueId={venueId} />
    </section>
    {data && <VenueDelete venueId={venueId} name={data.business_name} protectedVenue={data.deletionProtected} onDeleted={onBack} />}
  </main></div>;
}

function MasterPassword({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const login = useServerFn(masterLogin); const logout = useServerFn(masterLogout);
  const [oldPw, setOldPw] = useState(""); const [newPw, setNewPw] = useState(""); const [newPw2, setNewPw2] = useState(""); const [msg, setMsg] = useState("");
  const changePw = async () => {
    const c = pwCheck(newPw, newPw2); if (c) return setMsg("⚠️ " + c);
    const r = await login({ data: { password: oldPw, newPassword: newPw, ...gateFlags() } }).catch(() => ({ ok: false, reason: "Errore" }));
    setMsg(r.ok ? "✅ Password cambiata" : "⚠️ " + r.reason); if (r.ok) { setOldPw(""); setNewPw(""); setNewPw2(""); }
  };
  return <div className="superadmin-page"><main className="mx-auto flex max-w-xl flex-col gap-6 p-6 pb-24">
    <div className="flex items-center justify-between gap-4">
      <h1 className="font-display text-6xl text-accent">La mia password</h1>
      <div className="flex gap-2"><Button variant="secondary" onClick={onBack}>← Elenco locali</Button>
        <Button variant="secondary" onClick={async () => { await logout({ data: gateFlags() }); router.invalidate(); }}>Esci</Button></div>
    </div>
    <section className="grid gap-4 rounded-2xl bg-card p-5">
      <p className="text-lg text-muted-foreground">È la password con cui entri in quest'area riservata. Vale per tutti i locali ed è diversa dal PIN del personale.</p>
      <PwInput value={oldPw} onChange={setOldPw} placeholder="Password attuale" auto="current-password" />
      <PwInput value={newPw} onChange={setNewPw} placeholder="Nuova password (min. 8)" auto="new-password" />
      <PwInput value={newPw2} onChange={setNewPw2} placeholder="Ripeti la nuova password" auto="new-password" />
      {newPw2 && <p className="text-lg">{newPw === newPw2 ? "✅ Le password coincidono" : "❌ Le password non coincidono"}</p>}
      <Button onClick={changePw} className="h-14 text-xl">Cambia password</Button>
      {msg && <p className="rounded-xl bg-background px-4 py-2 text-lg">{msg}</p>}
    </section>
    <RecoveryEmail />
    <PasskeyManager />
  </main></div>;
}

function PinReset({ venueId }: { venueId: string }) {
  const router = useRouter();
  const reset = useServerFn(resetVenuePin);
  const resetMgr = useServerFn(resetVenueManagerPin);
  const [pin, setPin] = useState(""); const [show, setShow] = useState(false);
  const [mgrPin, setMgrPin] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  return <div className="grid gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <input aria-label="Nuovo PIN del personale" type={show ? "text" : "password"} inputMode="numeric" maxLength={12} placeholder="Nuovo PIN staff"
        value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setMsg(""); }} className={`${input} w-44`} />
      <button type="button" aria-label="Mostra o nascondi PIN" onClick={() => setShow(!show)} className="text-2xl">👁️</button>
      <Button size="sm" disabled={busy || pin.length < 4} onClick={async () => {
        setBusy(true); setMsg("");
        try { await reset({ data: { venueId, pin } }); setPin(""); setMsg("✅ PIN personale reimpostato"); }
        catch (e) { if (isExpired(e)) { await router.invalidate(); return; } setMsg(`⚠️ ${e instanceof Error ? e.message : "Errore"}`); }
        finally { setBusy(false); }
      }}>Reimposta PIN staff</Button>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <input aria-label="Nuovo codice Titolare" type={show ? "text" : "password"} inputMode="numeric" maxLength={12} placeholder="Codice Titolare"
        value={mgrPin} onChange={(e) => { setMgrPin(e.target.value.replace(/\D/g, "")); setMsg(""); }} className={`${input} w-44`} />
      <Button size="sm" variant="secondary" disabled={busy || mgrPin.length < 4} onClick={async () => {
        setBusy(true); setMsg("");
        try { await resetMgr({ data: { venueId, pin: mgrPin } }); setMgrPin(""); setMsg("✅ Codice Titolare impostato"); }
        catch (e) { if (isExpired(e)) { await router.invalidate(); return; } setMsg(`⚠️ ${e instanceof Error ? e.message : "Errore"}`); }
        finally { setBusy(false); }
      }}>Imposta codice Titolare</Button>
    </div>
    {msg && <span className="text-lg">{msg}</span>}
  </div>;
}

function ForgotMaster() {
  const router = useRouter();
  const ask = useServerFn(requestMasterReset); const reset = useServerFn(resetMasterWithCode);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false); const [code, setCode] = useState(""); const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [msg, setMsg] = useState("");
  const request = async () => {
    if (!email.trim()) return setMsg("⚠️ Inserisci la tua email di recupero");
    setMsg("Invio…");
    const r = await ask({ data: { email: email.trim() } }).catch((e) => ({ ok: false as const, reason: e instanceof Error ? e.message : "Errore" }));
    if (r.ok) { setSent(true); setMsg(""); } else setMsg("⚠️ " + r.reason);
  };
  const confirmReset = async () => {
    const c = pwCheck(pw, pw2); if (c) return setMsg("⚠️ " + c);
    const r = await reset({ data: { code, newPassword: pw, ...gateFlags() } }).catch(() => ({ ok: false as const, reason: "Errore" }));
    if (r.ok) router.invalidate(); else setMsg("⚠️ " + r.reason);
  };
  return <section className="grid gap-3 rounded-xl bg-card p-4 text-lg">
    {!sent ? <>
      <p>Inserisci la tua email di recupero: se corrisponde, ti mandiamo un codice di sblocco.</p>
      <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="tua@email.it" aria-label="Email di recupero" className="h-14 rounded-2xl bg-background px-4 text-xl" />
      <Button onClick={() => void request()}>✉️ Invia codice</Button>
    </> : <>
      <p>Se l'email corrisponde a quella di recupero, il codice è stato inviato (vale 15 minuti).</p>
      <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={48} placeholder="Incolla il codice ricevuto via email" aria-label="Codice" className="h-14 rounded-2xl bg-background px-4 font-mono text-lg tracking-wider" />
      <PwInput value={pw} onChange={setPw} placeholder="Nuova password (min. 8)" auto="new-password" />
      <PwInput value={pw2} onChange={setPw2} placeholder="Ripeti la nuova password" auto="new-password" />
      <Button onClick={() => void confirmReset()}>Imposta nuova password</Button>
      <button type="button" className="underline" onClick={() => void request()}>Invia un nuovo codice</button></>}
    {msg && <p>{msg}</p>}
  </section>;
}

function RecoveryEmail() {
  const get = useServerFn(getRecoveryEmail); const save = useServerFn(saveRecoveryEmail);
  const { data } = useQuery({ queryKey: ["recovery-email"], queryFn: () => get() });
  const [v, setV] = useState<string | null>(null); const [msg, setMsg] = useState("");
  const val = v ?? data?.email ?? "";
  return <section className="grid gap-3 rounded-2xl bg-card p-5">
    <h2 className="font-display text-4xl">✉️ Email di recupero</h2>
    <p className="text-lg text-muted-foreground">Se dimentichi la password, il codice di sblocco arriva qui.</p>
    <input value={val} onChange={(e) => setV(e.target.value)} type="email" placeholder="tua@email.it" aria-label="Email di recupero" className="h-14 rounded-2xl bg-background px-4 text-xl" />
    <Button onClick={async () => { setMsg("Salvo…"); try { await save({ data: { email: val } }); setMsg("✅ Salvata"); } catch (e) { setMsg("⚠️ " + (e instanceof Error ? e.message : "Errore")); } }}>Salva email</Button>
    {msg && <p className="text-lg">{msg}</p>}
  </section>;
}
