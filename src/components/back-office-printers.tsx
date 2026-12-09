import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Printer, Save, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrinterPageLink } from "@/components/printer-page-link";
import { companyQuery } from "@/components/company-identity";
import { bannerQueryOptions } from "@/components/display-banner";
import { BackOfficeFiscalList } from "@/components/back-office-fiscal-list";
import { BackOfficeSumupAir } from "@/components/back-office-sumup-air";
import { licenseQueryOptions } from "@/lib/license";
import { saveBanner } from "@/lib/menu.functions";
import { kitchenStatus } from "@/lib/kitchen.functions";
import { recordZReportUsage } from "@/lib/usage-metrics.functions";
import {
  cleanVenuePrinters,
  loadPrinter,
  printTicket,
  printTotemTicket,
  resolvePrinters,
  savePrinter,
  scanPrinters,
  type ExtraPrinter,
  type ExtraPrinterRole,
  type PrinterCfg,
  type VenuePrinters,
} from "@/lib/epson";
import {
  DEFAULT_FISCAL_CONFIG,
  fiscalConfigKey,
  fiscalExtrasKey,
  readExtraFiscalPrinters,
  readFiscalConfig,
  type ExtraFiscalPrinter,
  type FiscalConfig,
} from "@/lib/epson-fiscal";
import type { MenuData } from "@/lib/order-lines";

const ROLE_LABELS: Record<ExtraPrinterRole, string> = {
  kitchen: "Cucina",
  bar: "Bar / Bevande",
  pizzeria: "Pizzeria",
  totem: "Banco / Totem",
  other: "Altro reparto",
};

const TEST_ORDER = () => ({
  id: "test",
  order_number: 0,
  dine_option: "qui",
  items: [{ id: "t", name: "PROVA STAMPA", price: 5, qty: 1 }],
  total: 5,
  discount: 0,
  payment_method: "cash" as const,
  status: "awaiting_payment",
  created_at: new Date().toISOString(),
});

function NonFiscalCard({
  title,
  subtitle,
  autoLabel,
  cfg,
  onChange,
  onTest,
  testing,
  extra,
  onExtraChange,
  onRemove,
}: {
  title: string;
  subtitle: string;
  autoLabel: string;
  cfg: PrinterCfg;
  onChange: (next: PrinterCfg) => void;
  onTest: () => void;
  testing: boolean;
  extra?: ExtraPrinter;
  onExtraChange?: (next: ExtraPrinter) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="rounded-xl border bg-background p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {extra && onExtraChange ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label="Nome stampante"
                value={extra.name}
                onChange={(e) => onExtraChange({ ...extra, name: e.target.value })}
                placeholder="Es. Stampante Bar"
                className="w-full max-w-[14rem] rounded-lg border bg-card px-3 py-1.5 text-sm font-bold"
              />
              <select
                aria-label="Reparto stampante"
                value={extra.role}
                onChange={(e) => onExtraChange({ ...extra, role: e.target.value as ExtraPrinterRole })}
                className="rounded-lg border bg-card px-2.5 py-1.5 text-xs font-semibold"
              >
                {(Object.keys(ROLE_LABELS) as ExtraPrinterRole[]).map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
          ) : (
            <h3 className="text-base font-bold">{title}</h3>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-md border bg-card px-2.5 py-1 font-mono text-xs font-bold">
            IP: {cfg.ip.trim() || "Non impostato"}
          </span>
          {onRemove && (
            <Button size="sm" variant="ghost" aria-label={`Rimuovi ${title}`} onClick={onRemove}>
              <Trash2 size={16} className="text-destructive" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-semibold">
          Indirizzo IP (es. 192.168.1.8)
          <input
            aria-label={`IP ${title}`}
            value={cfg.ip}
            onChange={(e) => onChange({ ...cfg, ip: e.target.value.trim() })}
            placeholder="192.168.1.8"
            inputMode="decimal"
            autoComplete="off"
            className="rounded-lg border bg-card px-3 py-2 font-mono text-sm font-normal"
          />
        </label>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={cfg.auto} onChange={(e) => onChange({ ...cfg, auto: e.target.checked })} className="size-4 shrink-0" />
            <span>{autoLabel}</span>
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={cfg.https} onChange={(e) => onChange({ ...cfg, https: e.target.checked })} className="size-4 shrink-0" />
            <span>Collegamento HTTPS</span>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={testing || !cfg.ip.trim()} onClick={onTest}>
          <Printer size={15} />
          {testing ? "Stampa in corso…" : "Stampa di prova"}
        </Button>
        <PrinterPageLink config={cfg} name={title} />
      </div>
    </div>
  );
}

export function BackOfficePrinters({ menu }: { menu?: MenuData | undefined }) {
  const { data: banner } = useQuery(bannerQueryOptions);
  const { data: company } = useQuery(companyQuery);
  const { data: license } = useQuery(licenseQueryOptions);
  const qc = useQueryClient();
  const checkStaff = useServerFn(kitchenStatus);
  const trackZReport = useServerFn(recordZReportUsage);

  const [draft, setDraft] = useState<VenuePrinters | null>(null);
  const [fiscalPrimary, setFiscalPrimary] = useState<FiscalConfig>(DEFAULT_FISCAL_CONFIG);
  const [fiscalExtras, setFiscalExtras] = useState<ExtraFiscalPrinter[]>([]);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [nets, setNets] = useState("192.168.1, 192.168.0");
  const [scan, setScan] = useState<{ done: number; total: number; found: string[] } | null>(null);

  useEffect(() => {
    if (!draft && banner) setDraft(resolvePrinters(banner as Record<string, unknown>, loadPrinter()));
  }, [banner, draft]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setFiscalPrimary(readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname))));
    setFiscalExtras(readExtraFiscalPrinters(localStorage.getItem(fiscalExtrasKey(window.location.pathname))));
  }, []);

  const verifyStaff = async () => {
    const res = await checkStaff();
    if (!res.unlocked) throw new Error("Sessione personale scaduta: sblocca di nuovo con il PIN.");
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setStatus("");
    try {
      const clean = cleanVenuePrinters(draft);
      const fresh = await qc.fetchQuery(bannerQueryOptions);
      await saveBanner({ data: { settings: { ...fresh, printers: clean } as never } });
      savePrinter(clean.kitchen);
      setDraft(clean);
      await qc.invalidateQueries({ queryKey: ["banner"] });
      setStatus("Configurazione stampanti salvata.");
    } catch (e) {
      setStatus(`Non salvato: ${e instanceof Error ? e.message : "errore"}`);
    } finally {
      setSaving(false);
    }
  };

  const testPrinter = async (id: string, cfg: PrinterCfg, asTotem: boolean) => {
    setTestingId(id);
    setStatus("");
    try {
      const sample = TEST_ORDER();
      if (asTotem) await printTotemTicket(cfg, sample, menu, { title: license?.business_name, logoUrl: company?.logo });
      else await printTicket(cfg, sample, menu);
      setStatus("Prova stampata correttamente.");
    } catch (e) {
      setStatus(`Stampa non riuscita: ${e instanceof Error ? e.message : "stampante non raggiungibile"}`);
    } finally {
      setTestingId(null);
    }
  };

  const addExtraPrinter = () => {
    if (!draft) return;
    const extras = draft.extras ?? [];
    const next: ExtraPrinter = {
      id: `extra-${Date.now().toString(36)}`,
      name: `Stampante ${extras.length + 1}`,
      role: "bar",
      ip: "",
      https: true,
      auto: true,
    };
    setDraft({ ...draft, extras: [...extras, next] });
  };

  const runScan = async () => {
    const subnets = nets.split(",").map((s) => s.trim().split(".").slice(0, 3).join(".")).filter(Boolean);
    setScan({ done: 0, total: 1, found: [] });
    const found = await scanPrinters(subnets, draft?.totem.https ?? true, (done, total) =>
      setScan((p) => ({ done, total, found: p?.found ?? [] })),
    );
    setScan({ done: 1, total: 1, found });
  };

  if (!draft) {
    return <section className="cash-bo-card bg-card text-sm text-muted-foreground">Caricamento impostazioni stampanti…</section>;
  }

  const summaryItems = [
    { label: "Banco / Totem", ip: draft.totem.ip, state: draft.totem.auto ? "Stampa auto attiva" : "Solo manuale" },
    { label: "Cucina (Comande)", ip: draft.kitchen.ip, state: draft.kitchen.auto ? "Stampa auto attiva" : "Solo manuale" },
    ...(draft.extras ?? []).map((e) => ({ label: `${e.name} (${ROLE_LABELS[e.role]})`, ip: e.ip, state: e.auto ? "Stampa auto attiva" : "Solo manuale" })),
    { label: "Fiscale RT Principale", ip: fiscalPrimary.ip, state: fiscalPrimary.auto ? "Scontrino fiscale ATTIVO" : "Modalità prova (spento)" },
    ...fiscalExtras.map((f) => ({ label: f.name, ip: f.ip, state: f.auto ? "Scontrino fiscale ATTIVO" : "Modalità prova (spento)" })),
  ];

  return (
    <div className="space-y-4">
      <section className="cash-bo-card bg-card space-y-3">
        <div>
          <h2 className="text-lg font-bold">Riepilogo indirizzi IP delle stampanti</h2>
          <p className="text-sm text-muted-foreground">Tutti gli indirizzi configurati sul locale e il loro stato attuale.</p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {summaryItems.map((item, idx) => (
            <div key={idx} className="rounded-lg border bg-background p-3">
              <span className="block text-xs font-bold uppercase text-muted-foreground">{item.label}</span>
              <strong className="mt-1 block font-mono text-base font-extrabold">{item.ip.trim() || "Non impostato"}</strong>
              <span className="mt-0.5 block text-xs text-muted-foreground">{item.state}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="cash-bo-card bg-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Stampanti Comande e Banco (Epson TM)</h2>
            <p className="text-sm text-muted-foreground">Indirizzi condivisi del locale per talloncini, ricevute di banco e comande cucina.</p>
          </div>
          <Button size="sm" variant="outline" onClick={addExtraPrinter}>
            <Plus size={16} />Aggiungi stampante
          </Button>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <NonFiscalCard
            title="Stampante Banco / Totem"
            subtitle="Stampa ricevute di banco e talloncini del Totem."
            autoLabel="Stampa automatica al Totem"
            cfg={draft.totem}
            onChange={(totem) => { setStatus(""); setDraft({ ...draft, totem }); }}
            onTest={() => void testPrinter("totem", draft.totem, true)}
            testing={testingId === "totem"}
          />
          <NonFiscalCard
            title="Stampante Cucina Principale"
            subtitle="Stampa le comande per i cuochi al pagamento o con Paga dopo."
            autoLabel="Stampa comanda in automatico"
            cfg={draft.kitchen}
            onChange={(kitchen) => { setStatus(""); setDraft({ ...draft, kitchen }); }}
            onTest={() => void testPrinter("kitchen", draft.kitchen, false)}
            testing={testingId === "kitchen"}
          />
          {(draft.extras ?? []).map((extra) => (
            <NonFiscalCard
              key={extra.id}
              title={extra.name}
              subtitle="Stampante aggiuntiva di reparto"
              autoLabel="Stampa automatica attiva"
              cfg={extra}
              extra={extra}
              onExtraChange={(next) => setDraft({ ...draft, extras: (draft.extras ?? []).map((x) => (x.id === extra.id ? next : x)) })}
              onChange={(cfg) => setDraft({ ...draft, extras: (draft.extras ?? []).map((x) => (x.id === extra.id ? { ...x, ...cfg } : x)) })}
              onTest={() => void testPrinter(extra.id, extra, extra.role === "totem")}
              testing={testingId === extra.id}
              onRemove={() => setDraft({ ...draft, extras: (draft.extras ?? []).filter((x) => x.id !== extra.id) })}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={saving} onClick={() => void save()}>
            <Save size={16} />
            {saving ? "Salvataggio…" : "Salva stampanti"}
          </Button>
          {status && <p role="status" className="text-sm font-semibold">{status}</p>}
        </div>

        <div className="rounded-xl border bg-background p-4 space-y-3">
          <p className="text-sm font-bold">Cerca stampanti nella rete Wi-Fi</p>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Sottoreti da scansionare"
              value={nets}
              onChange={(e) => setNets(e.target.value)}
              className="min-w-[13rem] flex-1 rounded-lg border bg-card px-3 py-2 font-mono text-sm"
            />
            <Button variant="secondary" disabled={!!scan && scan.done < scan.total} onClick={() => void runScan()}>
              <Search size={16} />
              {scan && scan.done < scan.total ? `Ricerca… ${Math.round((scan.done / scan.total) * 100)}%` : "Cerca stampanti"}
            </Button>
          </div>
          {scan && scan.done === scan.total && (
            scan.found.length ? (
              <div className="grid gap-2">
                {scan.found.map((ip) => (
                  <div key={ip} className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2">
                    <span className="mr-auto font-mono text-sm font-bold">{ip}</span>
                    <Button size="sm" variant="outline" onClick={() => setDraft({ ...draft, totem: { ...draft.totem, ip } })}>
                      Usa su Banco/Totem {draft.totem.ip === ip ? "✓" : ""}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setDraft({ ...draft, kitchen: { ...draft.kitchen, ip } })}>
                      Usa su Cucina {draft.kitchen.ip === ip ? "✓" : ""}
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Nessuna stampante trovata. Inserisci l’IP a mano o verifica che il dispositivo sia sulla stessa rete Wi-Fi.</p>
            )
          )}
        </div>
      </section>

      <BackOfficeFiscalList
        primary={fiscalPrimary}
        extras={fiscalExtras}
        onPrimaryChange={setFiscalPrimary}
        onExtrasChange={setFiscalExtras}
        verifyStaff={verifyStaff}
        onZReportComplete={() => void trackZReport().catch(() => {})}
      />

      <BackOfficeSumupAir />
    </div>
  );
}