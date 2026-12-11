import { useRef, useState } from "react";
import { Cable, CircleCheck, FileCheck2, LoaderCircle, Plus, Printer, Save, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FiscalDrawerSwitch } from "@/components/fiscal-drawer-switch";
import { PrinterPageLink } from "@/components/printer-page-link";
import {
  DEFAULT_FISCAL_CONFIG,
  FISCAL_DEPARTMENTS,
  FISCAL_CONFIG_EVENT,
  fiscalConfigKey,
  fiscalExtrasKey,
  sendFiscalCommand,
  sendFiscalXReport, sendFiscalZReport,
  type ExtraFiscalPrinter,
  type FiscalConfig,
  type FiscalReply,
} from "@/lib/epson-fiscal";

type CardProps = {
  title: string;
  subtitle: string;
  editableName?: boolean;
  nameValue?: string;
  onNameChange?: (name: string) => void;
  onRemove?: () => void;
  cfg: FiscalConfig;
  onChange: (next: FiscalConfig) => void;
  onSave: (next: FiscalConfig) => void;
  verifyStaff: () => Promise<void>;
  onZReportComplete?: () => void;
};

function FiscalCard({
  title, subtitle, editableName, nameValue, onNameChange, onRemove, cfg, onChange, onSave, verifyStaff, onZReportComplete,
}: CardProps) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [confirmZ, setConfirmZ] = useState(false);
  const [confirmFiscalOn, setConfirmFiscalOn] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<{ basic: FiscalReply; rt: FiscalReply } | null>(null);
  const inFlight = useRef(false);

  const edit = (next: FiscalConfig) => { onChange(next); setMessage(""); setError(""); };

  const saveNow = (next: FiscalConfig, msg: string) => {
    const clean = { ...next, ip: next.ip.trim() };
    onSave(clean);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(FISCAL_CONFIG_EVENT));
    setMessage(msg);
    setError("");
  };

  const run = async (printTest: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setMessage(""); setConfirm(false); setConfirmZ(false);
    try {
      await verifyStaff();
      const clean = { ...cfg, ip: cfg.ip.trim() };
      const secure = typeof window !== "undefined" && window.location.protocol === "https:";
      if (printTest) {
        await sendFiscalCommand(clean, "test", secure);
        setMessage("Prova non fiscale stampata sul registratore.");
      } else {
        const basic = await sendFiscalCommand(clean, "basic-status", secure);
        const rt = await sendFiscalCommand(clean, "rt-status", secure);
        setStatus({ basic, rt });
        setMessage("Registratore fiscale collegato e pronto.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di collegamento con la stampante fiscale.");
    } finally { inFlight.current = false; setBusy(false); }
  };

  const runXReport = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setMessage(""); setConfirm(false); setConfirmZ(false);
    try {
      await verifyStaff();
      const secure = typeof window !== "undefined" && window.location.protocol === "https:";
      await sendFiscalXReport({ ...cfg, ip: cfg.ip.trim() }, secure);
      setMessage("Rapporto X stampato: è una lettura dei totali di oggi, non chiude e non azzera nulla.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore durante la lettura (Rapporto X).");
    } finally { inFlight.current = false; setBusy(false); }
  };

  const runZReport = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setMessage(""); setConfirm(false); setConfirmZ(false);
    try {
      await verifyStaff();
      const clean = { ...cfg, ip: cfg.ip.trim() };
      const secure = typeof window !== "undefined" && window.location.protocol === "https:";
      await sendFiscalZReport(clean, secure);
      setMessage("Chiusura fiscale giornaliera (Rapporto Z) completata e trasmessa all’Agenzia delle Entrate.");
      onZReportComplete?.();
      try {
        const basic = await sendFiscalCommand(clean, "basic-status", secure);
        const rt = await sendFiscalCommand(clean, "rt-status", secure);
        setStatus({ basic, rt });
      } catch {
        // Status refresh is optional right after Z report
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore durante la chiusura fiscale giornaliera (Rapporto Z).");
    } finally { inFlight.current = false; setBusy(false); }
  };

  return (
    <div className="rounded-xl border bg-background p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {editableName && onNameChange ? (
            <input
              aria-label="Nome registratore fiscale"
              value={nameValue ?? ""}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Es. RT Cassa 2 / Bar"
              className="w-full max-w-xs rounded-lg border bg-card px-3 py-1.5 text-base font-bold"
            />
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

      <label className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 ${cfg.auto ? "border-success bg-success/10" : "bg-card"}`}>
        <input
          type="checkbox"
          checked={cfg.auto}
          onChange={(e) => {
            if (e.target.checked) {
              setConfirmFiscalOn(true);
              setMessage("");
              setError("");
            } else {
              setConfirmFiscalOn(false);
              saveNow({ ...cfg, auto: false }, "Scontrino fiscale disattivato (modalità demo / prova).");
            }
          }}
          className="mt-0.5 size-4 shrink-0"
        />
        <span className="text-sm">
          <strong className="block">Emetti scontrino fiscale al pagamento</strong>
          <span className="text-xs text-muted-foreground">
            {cfg.auto ? "Modalità fiscale reale attiva: emette lo scontrino fiscale al pagamento." : "Modalità demo / prova (non fiscale): la cassa funziona normalmente senza inviare vendite al registratore."}
          </span>
        </span>
      </label>

      <FiscalDrawerSwitch enabled={cfg.drawerAuto !== false} disabled={busy} onChange={(drawerAuto) => saveNow({ ...cfg, drawerAuto }, drawerAuto ? "Apertura automatica cassetto attiva." : "Apertura automatica cassetto disattivata. Gli scontrini fiscali restano invariati.")} />

      {confirmFiscalOn && (
        <div role="alertdialog" aria-label="Conferma attivazione modalità fiscale" className="rounded-lg border-2 border-destructive/60 bg-destructive/5 p-3 space-y-2">
          <p className="text-sm font-extrabold text-destructive">Attenzione: passaggio alla Modalità Fiscale reale</p>
          <p className="text-xs text-foreground">
            Attivando questa opzione ogni pagamento emetterà uno scontrino fiscale reale sul registratore RT e la chiusura cassa trasmetterà i corrispettivi all’Agenzia delle Entrate. Vuoi passare dalla modalità demo alla modalità fiscale?
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                setConfirmFiscalOn(false);
                saveNow({ ...cfg, auto: true }, "Modalità fiscale reale attivata: gli incassi emettono scontrino fiscale.");
              }}
            >
              Attiva Modalità Fiscale
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmFiscalOn(false)}>
              Resta in Modalità Demo
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid min-w-0 gap-1 text-xs font-semibold">
          Indirizzo IP fiscale
          <input
            aria-label={`IP ${title}`}
            value={cfg.ip}
            onChange={(e) => edit({ ...cfg, ip: e.target.value })}
            placeholder="192.168.1.253"
            inputMode="decimal"
            autoComplete="off"
            className="rounded-lg border bg-card px-3 py-2 font-mono text-sm font-normal"
          />
        </label>
        <label className="grid min-w-0 gap-1 text-xs font-semibold">
          Operatore Epson
          <select
            value={cfg.operator}
            onChange={(e) => edit({ ...cfg, operator: Number(e.target.value) })}
            className="w-full min-w-0 rounded-lg border bg-card px-3 py-2 text-sm font-normal"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-xs font-semibold">
          Reparto IVA
          <select
            value={cfg.department}
            onChange={(e) => edit({ ...cfg, department: Number(e.target.value) })}
            className="w-full min-w-0 rounded-lg border bg-card px-3 py-2 text-sm font-normal"
          >
            {FISCAL_DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={cfg.https} onChange={(e) => edit({ ...cfg, https: e.target.checked })} className="size-4" />
        <span>Collegamento HTTPS (togli la spunta se il registratore è configurato con SSL=0)</span>
      </label>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => saveNow(cfg, "Impostazioni fiscali salvate.")}>
          <Save size={15} />Salva
        </Button>
        <Button size="sm" disabled={busy || !cfg.ip.trim()} onClick={() => void run(false)}>
          <Cable size={15} />Verifica collegamento
        </Button>
        <PrinterPageLink config={cfg} name={title} />
        {!confirm ? (
          <Button size="sm" variant="outline" disabled={busy || !cfg.ip.trim()} onClick={() => { setConfirm(true); setConfirmZ(false); setMessage(""); setError(""); }}>
            <Printer size={15} />Prova non fiscale…
          </Button>
        ) : (
          <>
            <Button size="sm" disabled={busy} onClick={() => void run(true)}>Conferma prova</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Annulla</Button>
          </>
        )}
        <Button size="sm" variant="outline" disabled={busy || !cfg.ip.trim()} onClick={() => void runXReport()}>
          <FileCheck2 size={15} />Rapporto X (lettura senza azzeramento)
        </Button>
        {!confirmZ && (
          <Button size="sm" variant="destructive" disabled={busy || !cfg.ip.trim()} onClick={() => { setConfirmZ(true); setConfirm(false); setMessage(""); setError(""); }}>
            <FileCheck2 size={15} />Chiusura fiscale giornaliera (Rapporto Z)
          </Button>
        )}
      </div>

      {confirmZ && (
        <div role="alertdialog" aria-label="Conferma chiusura fiscale giornaliera" className="rounded-lg border-2 border-destructive/60 bg-destructive/10 p-3 space-y-2">
          <p className="text-sm font-bold text-destructive">Confermi la Chiusura Fiscale Giornaliera (Rapporto Z)?</p>
          <p className="text-xs text-foreground">
            Questa operazione chiude la giornata contabile del registratore Epson, azzera il totale del giorno e trasmette i corrispettivi all’Agenzia delle Entrate. Non può essere annullata.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => void runZReport()}>
              Conferma Chiusura Z
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirmZ(false)}>
              Annulla
            </Button>
          </div>
        </div>
      )}

      {busy && <p className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle size={14} className="animate-spin" />Attendi la risposta della stampante…</p>}
      {error && <p role="alert" className="text-xs font-semibold text-destructive">{error}</p>}
      {message && <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-success"><CircleCheck size={14} />{message}</p>}
      {status && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-2 text-xs">
          <dt className="text-muted-foreground">Giornata fiscale</dt>
          <dd className="font-bold">{status.rt.info["rtDailyOpen"] === "1" ? "Aperta" : status.rt.info["rtDailyOpen"] === "0" ? "Chiusa" : "Non indicata"}</dd>
          <dt className="text-muted-foreground">Invii in attesa / rifiutati</dt>
          <dd>{status.rt.info["rtFileToSend"] || "0"} / {status.rt.info["rtFileRejected"] || "0"}</dd>
        </dl>
      )}
    </div>
  );
}

export function BackOfficeFiscalList({
  primary, extras, onPrimaryChange, onExtrasChange, verifyStaff, onZReportComplete,
}: {
  primary: FiscalConfig;
  extras: ExtraFiscalPrinter[];
  onPrimaryChange: (next: FiscalConfig) => void;
  onExtrasChange: (next: ExtraFiscalPrinter[]) => void;
  verifyStaff: () => Promise<void>;
  onZReportComplete?: () => void;
}) {
  const savePrimary = (next: FiscalConfig) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(fiscalConfigKey(window.location.pathname), JSON.stringify(next));
    }
    onPrimaryChange(next);
  };

  const saveExtras = (next: ExtraFiscalPrinter[]) => {
    if (typeof window !== "undefined") {
      localStorage.setItem(fiscalExtrasKey(window.location.pathname), JSON.stringify(next));
    }
    onExtrasChange(next);
  };

  const addFiscal = () => {
    const id = `rt-${Date.now().toString(36)}`;
    const next: ExtraFiscalPrinter[] = [
      ...extras,
      { ...DEFAULT_FISCAL_CONFIG, https: false, id, name: `Registratore fiscale ${extras.length + 2}` },
    ];
    saveExtras(next);
  };

  return (
    <section className="cash-bo-card bg-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Registratori Fiscali (Epson RT)</h2>
          <p className="text-sm text-muted-foreground">
            Collegamento ai registratori telematici del banco (es. Epson FP-81II RT). Impostazioni memorizzate su questo dispositivo per locale.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={addFiscal}>
          <Plus size={16} />Aggiungi stampante fiscale
        </Button>
      </div>

      <div className="grid gap-3">
        <FiscalCard
          title="Registratore Fiscale Principale (Epson FP-81II RT)"
          subtitle="Usato al pagamento quando l'emissione fiscale automatica è attiva."
          cfg={primary}
          onChange={onPrimaryChange}
          onSave={savePrimary}
          verifyStaff={verifyStaff}
          {...(onZReportComplete ? { onZReportComplete } : {})}
        />
        {extras.map((item) => (
          <FiscalCard
            key={item.id}
            title={item.name}
            subtitle="Registratore fiscale aggiuntivo"
            editableName
            nameValue={item.name}
            onNameChange={(name) => onExtrasChange(extras.map((x) => (x.id === item.id ? { ...x, name } : x)))}
            onRemove={() => saveExtras(extras.filter((x) => x.id !== item.id))}
            cfg={item}
            onChange={(next) => onExtrasChange(extras.map((x) => (x.id === item.id ? { ...x, ...next } : x)))}
            onSave={(next) => saveExtras(extras.map((x) => (x.id === item.id ? { ...x, ...next } : x)))}
            verifyStaff={verifyStaff}
            {...(onZReportComplete ? { onZReportComplete } : {})}
          />
        ))}
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldAlert size={15} className="mt-0.5 shrink-0" />
        <span>Tieni spento l’interruttore «Emetti scontrino fiscale al pagamento» durante le prove non fiscali. A fine giornata operativa, usa «Chiusura fiscale giornaliera (Rapporto Z)» per chiudere il registratore e trasmettere i corrispettivi all’Agenzia delle Entrate.</span>
      </p>
    </section>
  );
}