import { Flag } from "@/components/compat-icons";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CustomerContext } from "@/lib/customer-context";
import { useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { getLanguages } from "@/lib/menu.functions";
import { canExitKiosk, EXIT_TAPS, EXIT_WINDOW, isRtl, LANGUAGES, isOrderType, type Language, type OrderType } from "@/lib/customer";
import { DEFAULT_EXIT_PIN, EXIT_PIN_KEY, validatePinChange } from "@/lib/access";
import { lockZoom } from "@/lib/zoom-lock";

function store(key: string, value: string | null) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* Storage may be disabled by the browser. */ }
}
export function CustomerProvider({ children }: { children: ReactNode }) {
  const [language, languageState] = useState<Language>("IT");
  const [orderType, orderState] = useState<OrderType | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [kioskError, setKioskError] = useState("");
  const [exitPrompt, setExitPrompt] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [exitPin, setExitPin] = useState(DEFAULT_EXIT_PIN);
  const changeExitPin = (current: string, next: string, confirmation: string) => {
    validatePinChange(current, next, confirmation);
    if (!canExitKiosk(current, exitPin)) throw new Error("Codice attuale errato");
    try { localStorage.setItem(EXIT_PIN_KEY, next); }
    catch { throw new Error("Questo browser non permette di salvare il codice"); }
    setExitPin(next);
  };
  const taps = useRef<number[]>([]);
  const path = useRouterState({ select: (state) => state.location.pathname });
  const customerPage = path === "/" || path.startsWith("/ordine-confermato");
  const customerScreen = customerPage || path === "/display" || path === "/vetrina";
  const setLanguage = (value: Language) => { languageState(value); store("selected_lang", value); };
  const setOrderType = (value: OrderType | null) => { orderState(value); store("order_type", value); };
  const reset = () => { setLanguage("IT"); setOrderType(null); };
  useEffect(() => {
    try {
      const lang = localStorage.getItem("selected_lang");
      const type = localStorage.getItem("order_type");
      const savedExit = localStorage.getItem(EXIT_PIN_KEY);
      if (savedExit && /^\d{4,12}$/.test(savedExit)) setExitPin(savedExit);
      // Ricaricando, il totem riparte sempre in italiano.
      void lang; store("selected_lang", "IT");
      // Il totem riparte sempre dalla schermata iniziale: la scelta qui/asporto non sopravvive al ricaricamento.
      void type; store("order_type", null);
    } catch { /* Keep safe defaults. */ }
    const sync = () => { setFullscreen(!!document.fullscreenElement); if (!document.fullscreenElement) setExitPrompt(false); };
    sync();
    document.addEventListener("fullscreenchange", sync);
    const syncExitPin = (event: StorageEvent) => {
      if (event.key === EXIT_PIN_KEY) setExitPin(event.newValue && /^\d{4,12}$/.test(event.newValue) ? event.newValue : DEFAULT_EXIT_PIN);
    };
    window.addEventListener("storage", syncExitPin);
    return () => { document.removeEventListener("fullscreenchange", sync); window.removeEventListener("storage", syncExitPin); };
  }, []);
  useEffect(() => {
    if (!fullscreen || !customerScreen) return;
    const block = (event: MouseEvent) => event.preventDefault();
    document.addEventListener("contextmenu", block);
    return () => document.removeEventListener("contextmenu", block);
  }, [fullscreen, customerScreen]);
  useEffect(() => {
    document.documentElement.classList.toggle("customer-no-copy", customerScreen);
    return () => document.documentElement.classList.remove("customer-no-copy");
  }, [customerScreen]);
  useEffect(() => (customerScreen ? lockZoom() : undefined), [customerScreen]);
  const { data: enabled } = useQuery({ queryKey: ["languages"], queryFn: () => getLanguages(), staleTime: 15_000, refetchInterval: 30_000 });
  const shown = LANGUAGES.filter((l) => l.code === "IT" || (enabled ?? []).includes(l.code));
  useEffect(() => { if (enabled && language !== "IT" && !enabled.includes(language)) setLanguage("IT"); }, [enabled, language]);
  useEffect(() => {
    const html = document.documentElement;
    if (customerPage) { html.lang = language.toLowerCase(); html.dir = isRtl(language) ? "rtl" : "ltr"; }
    else { html.lang = "it"; html.dir = "ltr"; }
  }, [language, customerPage]);
  const enterKiosk = async () => {
    setKioskError("");
    try {
      if (!document.fullscreenEnabled) throw new Error("Questo browser non consente lo schermo intero. Apri il sito direttamente sul dispositivo.");
      await document.documentElement.requestFullscreen();
      setFullscreen(true);
      return true;
    } catch (error) { setKioskError(error instanceof Error ? error.message : "Schermo intero non disponibile"); return false; }
  };
  const exitKiosk = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); setExitPrompt(false); setPin(""); }
    catch { setKioskError("Non riesco a uscire dallo schermo intero"); }
  };
  const tapCorner = () => {
    if (!fullscreen) return;
    const now = Date.now();
    taps.current = [...taps.current.filter((time) => now - time <= EXIT_WINDOW), now];
    if (taps.current.length >= EXIT_TAPS) { taps.current = []; setPin(""); setPinError(false); setExitPrompt(true); }
  };
  return <CustomerContext.Provider value={{ language, setLanguage, orderType, setOrderType, reset, fullscreen, enterKiosk, exitKiosk, kioskError, changeExitPin }}>
    {children}
    {customerPage && <div dir="ltr" className="pointer-events-none fixed inset-x-2 top-2 z-[100] flex items-start gap-2 sm:inset-x-3 sm:top-3">
      <Clock onTap={tapCorner} />
      <div id={TOP_CENTER_ID} className="flex min-w-0 flex-1 justify-center self-center" />
      <div className="pointer-events-auto flex max-w-[calc(100vw-7.5rem)] shrink-0 flex-wrap-reverse items-stretch justify-end gap-2 sm:max-w-none">
      <div id={TOP_SLOT_ID} className="contents" />
      {shown.length > 1 && <div className="flex flex-wrap justify-end gap-1 rounded-2xl border-2 border-border bg-card p-1 sm:gap-2 sm:p-2" role="group" aria-label="Lingua">
        {shown.map(({ code }) =>
          <Button key={code} title={code} aria-label={code} aria-pressed={language === code} variant={language === code ? "default" : "ghost"} onClick={() => setLanguage(code)} className="tap h-10 min-w-10 gap-2 rounded-xl px-1.5 sm:h-16 sm:min-w-16 sm:px-3"><span aria-hidden="true" className="text-2xl leading-none sm:text-4xl"><Flag code={code} /></span><span className="hidden font-sans text-xl font-bold sm:inline">{code}</span></Button>)}
      </div>}
      </div>
    </div>}
    {!customerPage && fullscreen && <Button aria-label="Accesso uscita chiosco" variant="ghost" className="fixed left-0 top-0 z-[100] h-12 w-12" onClick={tapCorner}>•</Button>}
    {exitPrompt && <div className="fixed inset-0 z-[150] grid place-items-center bg-background/90 p-6">
      <form onSubmit={(event) => { event.preventDefault(); if (canExitKiosk(pin, exitPin)) void exitKiosk(); else { setPinError(true); setPin(""); } }} className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-card p-6">
        <h2 className="font-display text-4xl">Esci da chiosco</h2>
        <input autoFocus aria-label="PIN uscita chiosco" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} className="w-full rounded-lg bg-muted p-4 text-3xl" />
        {pinError && <p role="alert" className="text-destructive">PIN errato</p>}
        <div className="flex gap-3"><Button type="submit">Esci</Button><Button type="button" variant="secondary" onClick={() => setExitPrompt(false)}>Annulla</Button></div>
      </form>
    </div>}
  </CustomerContext.Provider>;
}

const TOP_SLOT_ID = "customer-top-slot";
/** Spazio libero tra orologio e lingue: `center` ci mette il contenuto, centrato. */
const TOP_CENTER_ID = "customer-top-center";
/** Mette un comando della pagina cliente accanto alla scelta della lingua, in alto a destra. */
export function CustomerTopSlot({ children, center = false }: { children: ReactNode; center?: boolean }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById(center ? TOP_CENTER_ID : TOP_SLOT_ID)); }, [center]);
  return slot ? createPortal(children, slot) : null;
}

export function Clock({ onTap, onRefresh = () => window.location.reload() }: { onTap: () => void; onRefresh?: () => void }) {
  const [now, setNow] = useState<Date | null>(null);
  const refreshTaps = useRef<number[]>([]);
  const refresh = () => {
    const time = Date.now();
    refreshTaps.current = [...refreshTaps.current.filter((tap) => time - tap <= EXIT_WINDOW), time];
    if (refreshTaps.current.length >= EXIT_TAPS) {
      refreshTaps.current = [];
      onRefresh();
    }
  };
  useEffect(() => { setNow(new Date()); const timer = setInterval(() => setNow(new Date()), 1_000); return () => clearInterval(timer); }, []);
  return <div className="pointer-events-auto flex h-auto shrink-0 flex-col items-start gap-0.5 rounded-lg border border-border bg-secondary px-2 py-1 font-mono text-secondary-foreground sm:gap-1 sm:px-3 sm:py-2">
    <button type="button" aria-label="Accesso uscita chiosco" onClick={onTap} className="tap text-[11px] uppercase text-muted-foreground">{now?.toLocaleDateString("it-IT", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }) ?? "—"}</button>
    <button type="button" aria-label="Orologio" onClick={refresh} className="tap text-[13px] font-bold sm:text-[15px]">{now?.toLocaleTimeString("it-IT") ?? "—:—:—"}</button>
  </div>;
}