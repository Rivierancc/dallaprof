import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { companyQuery } from "@/components/company-identity";
import { bannerQueryOptions } from "@/components/display-banner";
import { licenseQueryOptions } from "@/lib/license";
import { saveBanner } from "@/lib/menu.functions";
import {
  cleanVenuePrinters,
  loadPrinter,
  printTicket,
  printTotemTicket,
  resolvePrinters,
  savePrinter,
  scanPrinters,
  type PrinterCfg,
  type VenuePrinters,
} from "@/lib/epson";
import type { MenuData } from "@/lib/order-lines";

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

function PrinterCard({
  title,
  subtitle,
  autoLabel,
  cfg,
  onChange,
  onTest,
  testing,
}: {
  title: string;
  subtitle: string;
  autoLabel: string;
  cfg: PrinterCfg;
  onChange: (next: PrinterCfg) => void;
  onTest: () => void;
  testing: boolean;
}) {
  return (
    <div className="grid content-start gap-4 rounded-2xl bg-muted/60 p-5">
      <div>
        <h3 className="text-2xl font-bold">{title}</h3>
        <p className="text-lg text-muted-foreground">{subtitle}</p>
      </div>
      <label className="grid gap-1.5">
        <span className="text-xl font-bold">Indirizzo IP (es. 192.168.1.8)</span>
        <input
          value={cfg.ip}
          onChange={(e) => onChange({ ...cfg, ip: e.target.value.trim() })}
          placeholder="192.168.1.8"
          className="rounded-xl bg-card px-4 py-3 text-xl select-text"
          inputMode="decimal"
        />
      </label>
      <label className="flex items-center gap-3 text-xl">
        <input type="checkbox" className="h-7 w-7 shrink-0" checked={cfg.auto} onChange={(e) => onChange({ ...cfg, auto: e.target.checked })} />
        <span>{autoLabel}</span>
      </label>
      <label className="flex items-center gap-3 text-xl">
        <input type="checkbox" className="h-7 w-7 shrink-0" checked={cfg.https} onChange={(e) => onChange({ ...cfg, https: e.target.checked })} />
        <span>Collegamento sicuro HTTPS (lasciare attivo)</span>
      </label>
      <button
        type="button"
        disabled={testing || !cfg.ip.trim()}
        onClick={onTest}
        className="tap h-14 rounded-2xl bg-primary px-4 text-xl font-bold text-primary-foreground disabled:opacity-50"
      >
        {testing ? "Stampa in corso…" : "🖨️ Stampa di prova"}
      </button>
    </div>
  );
}

/** Pannello due stampanti in Cassa: Totem (talloncino cliente) e Cucina (comanda piatti). */
export function PrintersPanel({ menu, onMessage }: { menu?: MenuData | undefined; onMessage: (m: string) => void }) {
  const { data: banner } = useQuery(bannerQueryOptions);
  const { data: company } = useQuery(companyQuery);
  const { data: license } = useQuery(licenseQueryOptions);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<VenuePrinters | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<"totem" | "kitchen" | null>(null);
  const [status, setStatus] = useState("");
  const [nets, setNets] = useState("192.168.1, 192.168.0");
  const [scan, setScan] = useState<{ done: number; total: number; found: string[] } | null>(null);

  useEffect(() => {
    if (!draft && banner) setDraft(resolvePrinters(banner as Record<string, unknown>, loadPrinter()));
  }, [banner, draft]);

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setStatus("Salvataggio…");
    try {
      const clean = cleanVenuePrinters(draft);
      const fresh = await qc.fetchQuery(bannerQueryOptions);
      await saveBanner({ data: { settings: { ...fresh, printers: clean } as never } });
      savePrinter(clean.kitchen);
      setDraft(clean);
      await qc.invalidateQueries({ queryKey: ["banner"] });
      setStatus("Configurazione stampanti salvata ✓");
      onMessage("Configurazione stampanti salvata ✓");
    } catch (e) {
      const msg = `Non salvato: ${(e as Error).message}`;
      setStatus(msg);
      onMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  const testPrinter = async (role: "totem" | "kitchen") => {
    if (!draft) return;
    setTesting(role);
    setStatus("");
    try {
      const sample = TEST_ORDER();
      if (role === "totem") await printTotemTicket(draft.totem, sample, menu, { title: license?.business_name, logoUrl: company?.logo });
      else await printTicket(draft.kitchen, sample, menu);
      const ok = role === "totem" ? "Prova talloncino Totem stampata ✓" : "Prova comanda Cucina stampata ✓";
      setStatus(ok);
      onMessage(ok);
    } catch (e) {
      const err = `⚠ Stampa ${role === "totem" ? "Totem" : "Cucina"} non riuscita: ${(e as Error).message}`;
      setStatus(err);
      onMessage(err);
    } finally {
      setTesting(null);
    }
  };

  const runScan = async () => {
    const subnets = nets.split(",").map((s) => s.trim().split(".").slice(0, 3).join(".")).filter(Boolean);
    setScan({ done: 0, total: 1, found: [] });
    const found = await scanPrinters(subnets, draft?.totem.https ?? true, (done, total) =>
      setScan((p) => ({ done, total, found: p?.found ?? [] })),
    );
    setScan({ done: 1, total: 1, found });
  };

  if (!draft) return <section className="mb-6 rounded-3xl bg-card p-6 text-xl text-muted-foreground">Caricamento impostazioni stampanti…</section>;

  return (
    <section className="mb-6 grid gap-5 rounded-3xl bg-card p-6 text-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-bold">🖨️ Stampanti Epson (Totem e Cucina)</h2>
          <p className="text-lg text-muted-foreground">
            Puoi usare lo stesso indirizzo (es. 192.168.1.8) per provare dal Totem con la stampante della cucina; quando aggiungerai la seconda stampante, inserisci i due indirizzi separati.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PrinterCard
          title="🖥️ Stampante Totem (talloncino cliente)"
          subtitle="Stampa subito al Totem il numero d'ordine, i piatti e il totale da portare alla cassa."
          autoLabel="Stampa il talloncino al Totem quando il cliente conferma l'ordine"
          cfg={draft.totem}
          onChange={(totem) => { setStatus(""); setDraft({ ...draft, totem }); }}
          onTest={() => testPrinter("totem")}
          testing={testing === "totem"}
        />
        <PrinterCard
          title="🍳 Stampante Cucina (comanda piatti)"
          subtitle="Stampa la comanda per i cuochi dopo la conferma del pagamento in Cassa e con Ristampa in Cucina."
          autoLabel="Stampa la comanda in automatico dopo il pagamento"
          cfg={draft.kitchen}
          onChange={(kitchen) => { setStatus(""); setDraft({ ...draft, kitchen }); }}
          onTest={() => testPrinter("kitchen")}
          testing={testing === "kitchen"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={saving}
          onClick={save}
          className="tap h-14 rounded-2xl bg-success px-8 text-2xl font-bold text-success-foreground disabled:opacity-50"
        >
          {saving ? "Salvataggio…" : "💾 Salva stampanti"}
        </button>
        {status && <p className="text-xl font-bold">{status}</p>}
      </div>

      <div className="grid gap-3 rounded-2xl bg-muted/60 p-4">
        <span className="font-bold">Cerca stampanti in rete locale</span>
        <div className="flex flex-wrap gap-3">
          <input value={nets} onChange={(e) => setNets(e.target.value)} className="min-w-[14rem] flex-1 rounded-xl bg-card px-4 py-3 select-text" />
          <button
            type="button"
            disabled={!!scan && scan.done < scan.total}
            onClick={runScan}
            className="tap h-14 rounded-2xl bg-secondary px-6 font-bold disabled:opacity-50"
          >
            {scan && scan.done < scan.total ? `Ricerca… ${Math.round((scan.done / scan.total) * 100)}%` : "🔍 Cerca stampanti"}
          </button>
        </div>
        {scan && scan.done === scan.total && (
          scan.found.length ? (
            <div className="grid gap-2">
              {scan.found.map((ip) => (
                <div key={ip} className="flex flex-wrap items-center gap-2 rounded-xl bg-card p-3">
                  <span className="mr-auto font-bold">{ip}</span>
                  <button type="button" onClick={() => setDraft({ ...draft, totem: { ...draft.totem, ip } })} className="tap rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground">
                    Usa su Totem {draft.totem.ip === ip ? "✓" : ""}
                  </button>
                  <button type="button" onClick={() => setDraft({ ...draft, kitchen: { ...draft.kitchen, ip } })} className="tap rounded-xl bg-secondary px-4 py-2 font-bold">
                    Usa su Cucina {draft.kitchen.ip === ip ? "✓" : ""}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-lg">Nessuna stampante trovata. Prova a inserire l'IP a mano o controlla che il dispositivo sia sulla stessa rete Wi-Fi.</p>
          )
        )}
      </div>
    </section>
  );
}