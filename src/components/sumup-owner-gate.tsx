import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Lock, ShieldAlert, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { gateFlags } from "@/lib/gate";
import type { SumupStatus } from "@/lib/sumup";
import { lockSumupOwner, setSumupOwnerPassword, unlockSumupOwner } from "@/lib/sumup.functions";

export function SumupLockScreen({ onUnlocked }: { onUnlocked: (status: SumupStatus) => void }) {
  const unlockFn = useServerFn(unlockSumupOwner);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !password.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await unlockFn({ data: { password, ...gateFlags() } });
      if (!res.ok) {
        setError(res.error);
      } else {
        setPassword("");
        onUnlocked(res.status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossibile sbloccare la sezione.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border-2 border-primary/40 bg-muted/40 p-6 space-y-5">
      <div className="flex items-start gap-3">
        <Lock className="size-8 shrink-0 text-primary mt-1" />
        <div className="space-y-1">
          <h3 className="font-display text-3xl">Sezione protetta — Password del titolare</h3>
          <p className="text-lg text-muted-foreground">
            Area riservata ai pagamenti e alle chiavi segrete SumUp. Inserisci la password del titolare per visualizzare o modificare i dati.
          </p>
        </div>
      </div>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <label className="flex flex-col gap-2 text-lg">
          <span>Password del titolare</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            disabled={busy}
            value={password}
            placeholder="Inserisci password titolare…"
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
            className="min-h-14 w-full rounded-lg border border-border bg-background px-4 text-xl"
          />
        </label>
        <Button type="submit" disabled={busy || !password.trim()} className="min-h-14 gap-2 text-lg">
          <Unlock className="size-5" />
          {busy ? "Controllo…" : "🔓 Sblocca sezione SumUp"}
        </Button>
      </form>
      {error && <p role="alert" className="text-lg font-medium text-destructive">{error}</p>}
    </div>
  );
}

export function SumupPasswordSetup({ onSaved }: { onSaved: (status: SumupStatus) => void }) {
  const savePwFn = useServerFn(setSumupOwnerPassword);
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await savePwFn({ data: { next, confirmation, ...gateFlags() } });
      if (!res.ok) {
        setError(res.error);
      } else {
        setNext("");
        setConfirmation("");
        setOpen(false);
        onSaved(res.status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossibile attivare la password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border-2 border-primary/40 bg-primary/10 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="size-7 shrink-0 text-primary mt-0.5" />
          <div className="space-y-1">
            <h3 className="font-display text-2xl">Proteggi questa sezione con una password del titolare</h3>
            <p className="text-base text-muted-foreground">
              Ora chiunque conosca il PIN del personale può aprire SumUp. Imposta una password separata così solo tu puoi accedere alle chiavi.
            </p>
          </div>
        </div>
        {!open && (
          <Button type="button" onClick={() => setOpen(true)} className="min-h-12 gap-2 text-lg">
            <Lock className="size-5" />
            Imposta password titolare
          </Button>
        )}
      </div>
      {open && (
        <form className="grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-2" onSubmit={handleSave}>
          <label className="flex flex-col gap-1 text-base">
            <span>Nuova password (almeno 4 caratteri)</span>
            <input type="password" autoComplete="new-password" required minLength={4} maxLength={64} disabled={busy} value={next} onChange={(e) => { setNext(e.target.value); setError(""); }} className="min-h-12 w-full rounded-lg border border-border bg-background px-3 text-lg" />
          </label>
          <label className="flex flex-col gap-1 text-base">
            <span>Ripeti password</span>
            <input type="password" autoComplete="new-password" required minLength={4} maxLength={64} disabled={busy} value={confirmation} onChange={(e) => { setConfirmation(e.target.value); setError(""); }} className="min-h-12 w-full rounded-lg border border-border bg-background px-3 text-lg" />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy || !next.trim() || !confirmation.trim()} className="min-h-12 gap-2 text-lg">
              <Lock className="size-5" />
              {busy ? "Attivazione…" : "🔒 Attiva password titolare"}
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => { setOpen(false); setError(""); }} className="min-h-12 text-lg">
              Annulla
            </Button>
          </div>
          {error && <p role="alert" className="text-base font-medium text-destructive sm:col-span-2">{error}</p>}
        </form>
      )}
    </div>
  );
}

export function SumupUnlockedBar({ onUpdated, onLocked }: { onUpdated: (status: SumupStatus) => void; onLocked: (status: SumupStatus) => void }) {
  const lockFn = useServerFn(lockSumupOwner);
  const savePwFn = useServerFn(setSumupOwnerPassword);
  const [changing, setChanging] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleLock() {
    if (busy) return;
    setBusy(true);
    try {
      const locked = await lockFn({ data: gateFlags() });
      onLocked(locked);
    } finally {
      setBusy(false);
    }
  }

  async function handleChange(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await savePwFn({ data: { current, next, confirmation, ...gateFlags() } });
      if (!res.ok) {
        setError(res.error);
      } else {
        setCurrent("");
        setNext("");
        setConfirmation("");
        setChanging(false);
        setNotice("Password del titolare aggiornata (gli altri dispositivi sono stati bloccati).");
        onUpdated(res.status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossibile cambiare la password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-base text-muted-foreground">
          <Unlock className="size-5 text-accent shrink-0" />
          <span>Sezione sbloccata (si richiude da sola dopo 30 minuti)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={busy} onClick={() => { setChanging((v) => !v); setError(""); setNotice(""); }} className="min-h-11 gap-2 text-base">
            <KeyRound className="size-4" />
            Cambia password
          </Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={handleLock} className="min-h-11 gap-2 text-base">
            <Lock className="size-4" />
            Blocca subito
          </Button>
        </div>
      </div>
      {notice && <p role="status" className="text-base font-medium text-accent">{notice}</p>}
      {changing && (
        <form className="grid gap-3 border-t border-border pt-3 sm:grid-cols-3" onSubmit={handleChange}>
          <label className="flex flex-col gap-1 text-sm">
            <span>Password attuale</span>
            <input type="password" autoComplete="current-password" required disabled={busy} value={current} onChange={(e) => { setCurrent(e.target.value); setError(""); }} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>Nuova password</span>
            <input type="password" autoComplete="new-password" required minLength={4} maxLength={64} disabled={busy} value={next} onChange={(e) => { setNext(e.target.value); setError(""); }} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span>Ripeti nuova password</span>
            <input type="password" autoComplete="new-password" required minLength={4} maxLength={64} disabled={busy} value={confirmation} onChange={(e) => { setConfirmation(e.target.value); setError(""); }} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <Button type="submit" disabled={busy || !current.trim() || !next.trim() || !confirmation.trim()} className="min-h-11 text-base">
              {busy ? "Salvataggio…" : "Salva nuova password"}
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => { setChanging(false); setError(""); }} className="min-h-11 text-base">
              Annulla
            </Button>
          </div>
          {error && <p role="alert" className="text-base font-medium text-destructive sm:col-span-3">{error}</p>}
        </form>
      )}
    </div>
  );
}