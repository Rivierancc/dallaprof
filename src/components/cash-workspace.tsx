import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, LockKeyhole, Settings2 } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { StaffChip } from "@/components/staff-nav";
import { cashWorkspaceKey, completedCashSlide, readCashWorkspace } from "@/lib/cash-workspace";

export function useCashWorkspace() {
  const [open, setOpen] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const key = cashWorkspaceKey(window.location.pathname);
    try { setOpen(readCashWorkspace(localStorage.getItem(key))); }
    catch { setOpen(false); }
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setOpen(readCashWorkspace(event.newValue));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const change = (next: boolean) => {
    try {
      localStorage.setItem(cashWorkspaceKey(window.location.pathname), next ? "open" : "closed");
      setOpen(next);
      setError("");
    } catch { setError("Impossibile salvare lo stato su questo dispositivo. Controlla le impostazioni del browser e riprova."); }
  };
  return { open, error, change };
}

function ConfirmSlide({ closing = false, onConfirm }: { closing?: boolean; onConfirm: () => void }) {
  const [value, setValue] = useState(0);
  const label = closing ? "Scorri per chiudere la sessione" : "Scorri per aprire la cassa";
  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between gap-3 text-xl font-bold"><span>{label}</span><ArrowRight className="size-6 shrink-0" /></div>
      <Slider
        aria-label={label}
        min={0} max={100} step={1} value={[value]}
        onValueChange={(values) => setValue(values[0] ?? 0)}
        onValueCommit={(values) => {
          if (completedCashSlide(values[0] ?? 0)) onConfirm();
          setValue(0);
        }}
        className={`h-20 px-7 [&_[data-orientation=horizontal]]:h-16 [&_[role=slider]]:size-16 [&_[role=slider]]:border-4 ${closing ? "[&_[role=slider]]:bg-destructive [&_[role=slider]]:border-destructive" : "[&_[role=slider]]:bg-success [&_[role=slider]]:border-success"}`}
      />
    </div>
  );
}

export function CashOpening({ onOpen, error, loading, controls }: { onOpen: () => void; error: string; loading: boolean; controls?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-background p-6 text-foreground">
      <header className="flex items-center justify-between gap-4"><h1 className="font-display text-5xl text-accent">Cassa</h1>{controls}</header>
      <section className="m-auto flex w-full max-w-xl flex-col items-center gap-8 py-12 text-center">
        <LockKeyhole className="size-20 text-accent" />
        <h2 className="font-display text-6xl leading-none">{loading ? "Caricamento cassa…" : "Cassa chiusa"}</h2>
        {!loading && <ConfirmSlide onConfirm={onOpen} />}
        <p className="text-lg text-muted-foreground">Sessione di lavoro su questo dispositivo. Apertura, chiusura e trasmissioni fiscali restano in Cassa Pro.</p>
        {error && <p role="alert" className="text-lg text-destructive">{error}</p>}
      </section>
    </main>
  );
}

export function CashWorkspaceMenu({
  onClose, error, busy, open, onOpenChange, hideTrigger = false,
}: {
  onClose: () => void; error: string; busy: boolean; open?: boolean; onOpenChange?: (next: boolean) => void; hideTrigger?: boolean;
}) {
  const [internalVisible, setInternalVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const visible = open ?? internalVisible;
  const setVisible = (next: boolean) => {
    if (!next) setClosing(false);
    if (onOpenChange) onOpenChange(next);
    else setInternalVisible(next);
  };
  return <>
    {!hideTrigger && <StaffChip onClick={() => { setClosing(false); setVisible(true); }} aria-label="Gestione cassa"><Settings2 className="size-5" />Gestione</StaffChip>}
    <Dialog open={visible} onOpenChange={setVisible}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto">
        <DialogTitle className="font-display text-4xl">{closing ? "Chiusura sessione" : "Gestione cassa"}</DialogTitle>
        <DialogDescription>La sessione riguarda solo questo dispositivo. La chiusura fiscale va effettuata in Cassa Pro.</DialogDescription>
        {closing ? <>
          <p className="text-xl">Gli ordini restano salvati. Dopo la chiusura compare subito lo scorrimento per riaprire.</p>
          {!busy && <ConfirmSlide closing onConfirm={onClose} />}
          {busy && <p role="status">Attendi il completamento dell’operazione in corso.</p>}
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <Button variant="secondary" onClick={() => setClosing(false)}>Torna indietro</Button>
        </> : <Button variant="destructive" disabled={busy} className="mt-4 h-14 text-xl" onClick={() => setClosing(true)}><LockKeyhole className="size-5" />Chiudi sessione di lavoro</Button>}
      </DialogContent>
    </Dialog>
  </>;
}