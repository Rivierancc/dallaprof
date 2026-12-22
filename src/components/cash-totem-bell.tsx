import { useEffect, useRef, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CASH_TOTEM_BELL_GAIN, CASH_TOTEM_BELL_KEY, CASH_TOTEM_BELL_NOTES,
  CASH_TOTEM_BELL_REPEAT_SECONDS, cashTotemBellEnabled, freshTotemOrderIds,
  isTotemAwaitingTab, type TotemAwaitingTab,
} from "@/lib/cash-totem-bell";

/**
 * Campanello Cassa: suona una volta per ogni nuovo ordine dal Totem che compare
 * in attesa di pagamento/conferma mentre la Cassa è aperta. Gli ordini già
 * presenti all'apertura non suonano e lo stesso ordine non risuona mai.
 */
export function CashTotemBell({ tabs }: { tabs: readonly TotemAwaitingTab[] }) {
  const [enabled, setEnabled] = useState(true);
  const enabledRef = useRef(true);
  const seen = useRef<Set<string>>(new Set());
  const initialized = useRef(false);
  const ctx = useRef<AudioContext | null>(null);

  useEffect(() => {
    let on = true;
    try { on = cashTotemBellEnabled(localStorage.getItem(CASH_TOTEM_BELL_KEY)); } catch { /* ignora */ }
    enabledRef.current = on;
    setEnabled(on);
  }, []);

  const unlockAudio = () => {
    try {
      ctx.current ??= new AudioContext();
      if (ctx.current.state !== "running") void ctx.current.resume().catch(() => {});
    } catch { /* audio non disponibile */ }
  };

  // Sblocco audio alla prima interazione utile in Cassa, senza PIN aggiuntivi.
  useEffect(() => {
    const unlock = () => { if (enabledRef.current) unlockAudio(); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const ring = (times: number) => {
    if (!enabledRef.current || times <= 0) return;
    unlockAudio();
    const ac = ctx.current;
    if (!ac) return;
    const play = () => {
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 8;
      comp.connect(ac.destination);
      for (let n = 0; n < times; n++) {
        const offset = n * CASH_TOTEM_BELL_REPEAT_SECONDS;
        for (const [freq, start, dur] of CASH_TOTEM_BELL_NOTES) {
          for (const [mult, level] of [[1, 1], [2, 0.25]] as const) {
            const o = ac.createOscillator();
            const g = ac.createGain();
            o.type = "sine";
            o.frequency.value = freq * mult;
            const t = ac.currentTime + offset + start;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(CASH_TOTEM_BELL_GAIN * level, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, t + dur);
            o.connect(g).connect(comp);
            o.start(t);
            o.stop(t + dur + 0.03);
          }
        }
      }
    };
    if (ac.state !== "running") void ac.resume().then(play).catch(() => {});
    else play();
  };

  useEffect(() => {
    const fresh = freshTotemOrderIds(seen.current, tabs, initialized.current);
    for (const tab of tabs) if (isTotemAwaitingTab(tab)) seen.current.add(tab.id);
    initialized.current = true;
    if (fresh.length) ring(fresh.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs]);

  const toggle = () => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    try { localStorage.setItem(CASH_TOTEM_BELL_KEY, next ? "on" : "off"); } catch { /* ignora */ }
    if (next) ring(1);
  };

  return (
    <Button
      variant="outline"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={enabled ? "Campanello ordini Totem attivo: tocca per spegnerlo" : "Campanello ordini Totem spento: tocca per accenderlo"}
      title={enabled ? "Campanello ordini Totem attivo" : "Campanello ordini Totem spento"}
      className="cash-command"
    >
      {enabled ? <Bell size={22} /> : <BellOff size={22} />}
      <span>Totem</span>
    </Button>
  );
}
