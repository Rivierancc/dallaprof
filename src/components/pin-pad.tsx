import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { unlockKitchen, unlockManager } from "@/lib/kitchen.functions";
import { gateFlags } from "@/lib/gate";

export function PinPad({ title = "Accesso personale", openCash = false, mode = "staff", rememberKitchen = false }: { title?: string; openCash?: boolean; mode?: "staff" | "manager"; rememberKitchen?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const unlock = useServerFn(unlockKitchen);
  const unlockMgr = useServerFn(unlockManager);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [rememberThisKitchen, setRememberThisKitchen] = useState(false);
  useEffect(() => { setFull(localStorage.getItem("staff-fullscreen") === "1"); }, []);
  const toggleFull = () => setFull((f) => { localStorage.setItem("staff-fullscreen", f ? "0" : "1"); return !f; });

  const submit = async () => {
    if (!pin || busy) return;
    const wantFull = full && document.fullscreenEnabled && !document.fullscreenElement;
    if (wantFull) void document.documentElement.requestFullscreen().catch(() => {});
    setBusy(true);
    const r = mode === "manager"
      ? await unlockMgr({ data: { pin, ...gateFlags() } }).catch(() => ({ ok: false }))
      : await unlock({ data: { pin, openCash, rememberKitchen: rememberKitchen && rememberThisKitchen, ...gateFlags() } }).catch(() => ({ ok: false }));
    setBusy(false);
    if (r.ok) {
      void queryClient.invalidateQueries({ queryKey: ["menu"] });
      router.invalidate();
    }
    else {
      setError(true);
      setPin("");
      if (wantFull && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    }
  };

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK"];
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-6">
      <h1 className="font-display text-7xl text-accent">{title}</h1>
      <div className="flex h-20 w-80 items-center justify-center rounded-2xl bg-card font-display text-6xl tracking-[0.5em]">
        {"•".repeat(pin.length) || <span className="text-3xl tracking-normal text-muted-foreground">Inserisci PIN</span>}
      </div>
      {error && <p className="text-2xl font-bold text-destructive">PIN errato</p>}
      <div className="grid grid-cols-3 gap-4">
        {keys.map((k) => (
          <button
            key={k}
            disabled={busy}
            onClick={() => {
              setError(false);
              if (k === "C") setPin("");
              else if (k === "OK") submit();
              else setPin((p) => (p.length < 12 ? p + k : p));
            }}
            className={`tap h-24 w-24 rounded-2xl font-display text-5xl ${k === "OK" ? "bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {k}
          </button>
        ))}
      </div>
      {rememberKitchen && (
        <label className="flex max-w-xl items-center gap-3 text-center text-xl text-muted-foreground">
          <input type="checkbox" checked={rememberThisKitchen} onChange={(e) => setRememberThisKitchen(e.target.checked)} className="size-6 shrink-0" />
          Non chiedere più il PIN su questo tablet (solo Cucina)
        </label>
      )}
      <label className="flex items-center gap-3 text-xl text-muted-foreground">
        <input type="checkbox" checked={full} onChange={toggleFull} className="size-6" />
        ⛶ Schermo intero all'accesso (su questo dispositivo)
      </label>
      <div className="flex w-full max-w-md flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          className="text-base font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {showHelp ? "Nascondi aiuto PIN" : "Hai dimenticato il PIN?"}
        </button>
        {showHelp && (
          <div role="region" aria-label="Recupero PIN" className="w-full space-y-2 rounded-2xl border bg-card p-4 text-left text-base text-muted-foreground">
            <p className="font-bold text-foreground">Come rientrare o reimpostare il PIN</p>
            <p>1. Se non è mai stato personalizzato, prova il PIN iniziale <strong>1234</strong>.</p>
            <p>2. Se è stato cambiato e dimenticato, il titolare può impostare subito un nuovo PIN dal pannello <strong>Super Admin</strong> (scheda del locale → Reimposta PIN), senza perdere alcun dato.</p>
          </div>
        )}
      </div>
    </main>
  );
}
