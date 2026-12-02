import { useEffect, useRef, useState } from "react";
import { Cable, CircleCheck, LoaderCircle, Printer, Save, ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { StaffChip } from "@/components/staff-nav";
import { DEFAULT_FISCAL_CONFIG, fiscalConfigKey, fiscalEndpoint, readFiscalConfig, sendFiscalCommand, type FiscalConfig, type FiscalReply } from "@/lib/epson-fiscal";

export function FiscalPrinter({ verifyStaff }: { verifyStaff: () => Promise<void> }) {
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState<FiscalConfig>(DEFAULT_FISCAL_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<{ basic: FiscalReply; rt: FiscalReply } | null>(null);
  useEffect(() => {
    try { setDraft(readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)))); }
    catch { setError("Impostazioni non leggibili su questo dispositivo."); }
    setLoaded(true);
  }, []);
  const edit = (next: FiscalConfig) => { setDraft(next); setStatus(null); setMessage(""); setError(""); setConfirm(false); };
  const save = () => {
    try {
      fiscalEndpoint(draft, window.location.protocol === "https:");
      localStorage.setItem(fiscalConfigKey(window.location.pathname), JSON.stringify({ ...draft, ip: draft.ip.trim() }));
      setError(""); setMessage("Impostazioni fiscali salvate su questo dispositivo.");
    } catch (e) { setMessage(""); setError(e instanceof Error ? e.message : "Salvataggio non riuscito."); }
  };
  const run = async (test: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setMessage(""); setConfirm(false); setStatus(null);
    try {
      await verifyStaff();
      const securePage = window.location.protocol === "https:";
      if (test) {
        await sendFiscalCommand(draft, "test", securePage);
        setMessage("La Epson ha confermato la stampa di prova non fiscale. Verifica il foglietto.");
      } else {
        const basic = await sendFiscalCommand(draft, "basic-status", securePage);
        const rt = await sendFiscalCommand(draft, "rt-status", securePage);
        setStatus({ basic, rt });
        setMessage("Collegamento verificato: il registratore ha risposto.");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Operazione non riuscita."); }
    finally { inFlight.current = false; setBusy(false); }
  };
  return <>
    <StaffChip aria-label="Stampante fiscale" onClick={() => setVisible(true)}><Printer className="size-5" />Fiscale</StaffChip>
    <Dialog open={visible} onOpenChange={(next) => { if (!inFlight.current) { setVisible(next); setConfirm(false); } }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
        <DialogTitle className="pr-6 font-display text-4xl">Epson FP-81II RT</DialogTitle>
        <DialogDescription>Registratore fiscale al banco · separato dalla stampante della cucina</DialogDescription>
        <fieldset disabled={!loaded || busy} className="grid min-w-0 gap-4">
          <label className="grid gap-2 text-lg font-bold">Indirizzo IP fiscale
            <input aria-label="Indirizzo IP fiscale" value={draft.ip} onChange={(e) => edit({ ...draft, ip: e.target.value })} inputMode="decimal" autoComplete="off" placeholder="192.168.1.50" className="w-full min-w-0 select-text rounded-md border border-input bg-muted px-3 py-3 font-normal" />
          </label>
          <label className="grid gap-2 text-lg font-bold">Operatore Epson
            <select aria-label="Operatore Epson" value={draft.operator} onChange={(e) => edit({ ...draft, operator: Number(e.target.value) })} className="w-full rounded-md border border-input bg-muted px-3 py-3 font-normal">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-3 text-lg"><input type="checkbox" checked={draft.https} onChange={(e) => edit({ ...draft, https: e.target.checked })} className="size-5" />Collegamento HTTPS</label>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="secondary" className="h-auto min-h-12 whitespace-normal text-lg" onClick={save}><Save />Salva impostazioni</Button>
            <Button className="h-auto min-h-12 whitespace-normal text-lg" onClick={() => run(false)}><Cable />Verifica collegamento</Button>
          </div>
          {!confirm ? <Button variant="outline" className="h-auto min-h-12 whitespace-normal text-lg" onClick={() => { setConfirm(true); setMessage(""); setError(""); }}><Printer />Prova non fiscale…</Button> : <div className="grid gap-3 border-t border-border pt-4">
            <p className="text-lg">La prova consuma carta, ma non registra vendite. Non usare contemporaneamente Cassa Pro o la tastiera del registratore.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button className="h-auto min-h-12 whitespace-normal text-lg" onClick={() => run(true)}><Printer />Conferma prova non fiscale</Button>
              <Button variant="secondary" className="h-auto min-h-12 whitespace-normal text-lg" onClick={() => setConfirm(false)}>Annulla</Button>
            </div>
          </div>}
        </fieldset>
        {busy && <p role="status" className="flex items-center gap-2"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />Attendi la risposta della stampante…</p>}
        {error && <p role="alert" className="break-words text-lg text-destructive">{error}</p>}
        {message && <p role="status" className="flex items-start gap-2 text-lg text-success"><CircleCheck className="mt-1 size-5 shrink-0" />{message}</p>}
        {status && <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-border pt-4 text-lg">
          <dt>Giornata fiscale</dt><dd className="font-bold">{status.rt.info['rtDailyOpen'] === "1" ? "Aperta" : status.rt.info['rtDailyOpen'] === "0" ? "Chiusa" : "Non indicata"}</dd>
          <dt>Invii in attesa</dt><dd>{status.rt.info['rtFileToSend'] || "Non indicati"}</dd>
          <dt>Invii rifiutati</dt><dd>{status.rt.info['rtFileRejected'] || "Non indicati"}</dd>
          <dt>Versione Epson</dt><dd className="break-words">{status.basic.info['cpuRel'] || "Non indicata"}</dd>
          {status.rt.info['rtNoWorkingPeriod'] === "1" && <dd className="col-span-2 text-destructive">Il registratore segnala una chiusura richiesta dopo inattività: gestiscila in Cassa Pro.</dd>}
        </dl>}
        <div className="flex items-start gap-3 border-t border-border pt-4 text-muted-foreground"><ShieldAlert className="mt-1 size-5 shrink-0" /><p>Scontrini di vendita, apertura, chiusura e riapertura fiscale restano in Cassa Pro. Il collegamento va verificato sulla rete del locale; non invia ordini al gestionale SumUp.</p></div>
        <DialogClose asChild>
          <Button variant="secondary" className="h-auto min-h-12 w-full whitespace-normal text-lg"><X />Chiudi e torna alla cassa</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  </>;
}