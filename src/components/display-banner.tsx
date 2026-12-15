import { useEffect, useState } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { getBanner, saveBanner } from "@/lib/menu.functions";
import { translateBanner } from "@/lib/translate.functions";
import { bannerTextFor, cleanBannerTranslations } from "@/lib/banner-text";
import { LANGUAGES, type Language } from "@/lib/customer";
import { Button } from "@/components/ui/button";

export type BannerEffect = "none" | "blink" | "fade" | "scroll";
export type Banner = {
  on: boolean; text: string; bold: boolean; italic: boolean; underline: boolean;
  size: "s" | "m" | "l"; align: "left" | "center" | "right";
  color: string; bg: string; effect: BannerEffect; speed: number;
  /** Secondi di inattività prima che il totem torni all'inizio; 0 = mai. */
  idle?: number;
  /** Traduzioni automatiche del testo e italiano da cui sono nate. */
  text_tr?: unknown; text_tr_src?: unknown;
};
const KEY = "display_banner";
const DEFAULT: Banner = { on: false, text: "Benvenuti!", bold: true, italic: false, underline: false, size: "m", align: "center", color: "#ffd84d", bg: "#b3261e", effect: "none", speed: 2 };
const sizes = { s: "text-4xl", m: "text-6xl", l: "text-8xl" };
const durations: Record<BannerEffect, number> = { none: 0, blink: 1, fade: 3, scroll: 12 };

export const bannerQueryOptions = queryOptions({ queryKey: ["banner"], queryFn: () => getBanner(), staleTime: 10_000, refetchInterval: 20_000 });
export function useBanner(): Banner {
  const { data } = useQuery(bannerQueryOptions);
  return { ...DEFAULT, ...(data ?? {}) } as Banner;
}

/** Sezione di Gestione menu: modifica e salva la scritta per tutti i totem. */
export function BannerSettings() {
  const { data: saved } = useQuery(bannerQueryOptions);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Banner | null>(null);
  const [msg, setMsg] = useState("");
  // Il modulo si riempie solo quando il database ha risposto: altrimenti i pulsanti
  // restano fermi all'aspetto iniziale e mostrano uno stato diverso da quello salvato.
  useEffect(() => { if (!draft && saved) setDraft({ ...DEFAULT, ...saved } as Banner); }, [saved, draft]);
  if (!draft) return null;
  const save = async () => {
    setMsg("Salvo…");
    try {
      await saveBanner({ data: { settings: draft } });
      let note = "Salvato ✓";
      // Il testo è cambiato (o non è mai stato tradotto): si aggiornano le altre lingue.
      if (draft.text.trim() && (draft.text_tr_src !== draft.text.trim() || !Object.keys(cleanBannerTranslations(draft.text_tr)).length)) {
        setMsg("Salvato ✓ · traduco nelle altre lingue…");
        const res = await translateBanner().catch(() => null);
        if (res?.ok) { setDraft((d) => d ? { ...d, text_tr: res.tr, text_tr_src: res.text } : d); note = "Salvato ✓ · tradotta nelle altre lingue"; }
        else note = "Salvato ✓ · traduzione non riuscita: nelle altre lingue resta in italiano. Premi di nuovo «Salva scritta» per riprovare.";
      }
      await qc.invalidateQueries({ queryKey: ["banner"] });
      setMsg(note);
    }
    catch (e) { setMsg(e instanceof Error ? e.message : "Errore nel salvataggio"); }
  };
  return <BannerEditor banner={draft} set={(p) => { setMsg(""); setDraft({ ...draft, ...p }); }} onSave={save} msg={msg} />;
}

export function BannerView({ banner, language = "IT" }: { banner: Banner; language?: Language }) {
  if (!banner.on || !banner.text.trim()) return null;
  const text = bannerTextFor(banner, language);
  const duration = `${durations[banner.effect] / banner.speed}s`;
  const anim = banner.effect === "none" ? undefined : { animation: `banner-${banner.effect} ${duration} ${banner.effect === "scroll" ? "linear" : "ease-in-out"} infinite` };
  const style = { color: banner.color, fontWeight: banner.bold ? 700 : 400, fontStyle: banner.italic ? "italic" : "normal", textDecoration: banner.underline ? "underline" : "none" };
  return <div className="overflow-hidden px-6 py-4" style={{ backgroundColor: banner.bg, textAlign: banner.align }}>
    <p className={`${sizes[banner.size]} whitespace-nowrap font-sans leading-tight ${banner.effect === "scroll" ? "inline-block" : ""}`} style={{ ...style, ...anim }}>{text}</p>
  </div>;
}

/** Mostra al personale come i clienti leggono la scritta quando cambiano lingua. */
function BannerTranslationsList({ banner }: { banner: Banner }) {
  const fresh = typeof banner.text_tr_src === "string" && banner.text_tr_src.trim() === banner.text.trim();
  const tr = fresh ? cleanBannerTranslations(banner.text_tr) : {};
  const rows = LANGUAGES.filter((l) => l.code !== "IT" && tr[l.code as keyof typeof tr]);
  return <div className="rounded-lg bg-muted/50 p-3 text-lg">
    <p className="text-muted-foreground">Sul totem la scritta cambia con la lingua scelta dal cliente. La traduzione si aggiorna da sola quando premi «Salva scritta».</p>
    {rows.length > 0 ? <ul className="mt-2 space-y-1">{rows.map((l) => <li key={l.code} dir={l.code === "AR" ? "rtl" : "ltr"}><span className="font-bold">{l.code}</span> · {tr[l.code as keyof typeof tr]}</li>)}</ul>
      : <p className="mt-2">Non ancora tradotta: per ora compare in italiano in tutte le lingue.</p>}
  </div>;
}

function BannerEditor({ banner, set, onSave, msg }: { banner: Banner; set: (p: Partial<Banner>) => void; onSave: () => void; msg: string }) {
  const toggle = (k: "bold" | "italic" | "underline", label: string, cls: string) =>
    <Button type="button" variant={banner[k] ? "default" : "secondary"} className={cls} onClick={() => set({ [k]: !banner[k] })}>{label}</Button>;
  const pick = <T extends string>(value: T, options: [T, string][], on: (v: T) => void) =>
    <div className="flex flex-wrap gap-2">{options.map(([v, l]) => <Button key={v} type="button" variant={value === v ? "default" : "secondary"} onClick={() => on(v)}>{l}</Button>)}</div>;
  return <div>
    <div className="space-y-5">
      <div className="flex items-center gap-3"><p className="mr-auto text-xl text-muted-foreground">Compare in alto nella schermata iniziale del totem.</p>
        <Button variant={banner.on ? "default" : "secondary"} onClick={() => set({ on: !banner.on })}>{banner.on ? "Accesa" : "Spenta"}</Button></div>
      <textarea aria-label="Testo" value={banner.text} maxLength={160} rows={2} onChange={(e) => set({ text: e.target.value })} className="w-full rounded-lg bg-muted p-3 text-2xl select-text" />
      <div className="flex flex-wrap gap-2">{toggle("bold", "G", "font-bold")}{toggle("italic", "C", "italic")}{toggle("underline", "S", "underline")}</div>
      <div><p className="mb-2 text-muted-foreground">Grandezza</p>{pick(banner.size, [["s", "Piccola"], ["m", "Media"], ["l", "Grande"]], (size) => set({ size }))}</div>
      <div><p className="mb-2 text-muted-foreground">Allineamento</p>{pick(banner.align, [["left", "Sinistra"], ["center", "Centro"], ["right", "Destra"]], (align) => set({ align }))}</div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-3">Colore testo <input type="color" value={banner.color} onChange={(e) => set({ color: e.target.value })} className="h-12 w-16" /></label>
        <label className="flex items-center gap-3">Colore sfondo <input type="color" value={banner.bg} onChange={(e) => set({ bg: e.target.value })} className="h-12 w-16" /></label>
      </div>
      <div><p className="mb-2 text-muted-foreground">Effetto</p>{pick(banner.effect, [["none", "Fisso"], ["blink", "Lampeggia"], ["fade", "Svanisce"], ["scroll", "Scorre"]], (effect) => set({ effect }))}</div>
      {banner.effect !== "none" && <label className="block"><span className="text-muted-foreground">Velocità: {banner.speed < 1.5 ? "lenta" : banner.speed > 2.5 ? "veloce" : "normale"}</span>
        <input type="range" min={0.5} max={4} step={0.5} value={banner.speed} onChange={(e) => set({ speed: Number(e.target.value) })} className="w-full" /></label>}
      <div className="rounded-lg border border-border"><BannerView banner={{ ...banner, on: true }} /></div>
      <BannerTranslationsList banner={banner} />
      <div className="flex items-center gap-4"><Button onClick={onSave}>Salva scritta</Button>{msg && <span role="status" className="text-xl">{msg}</span>}</div>
    </div>
  </div>;
}

const IDLE_CHOICES: [number, string][] = [[30, "30 secondi"], [60, "1 minuto"], [90, "90 secondi"], [120, "2 minuti"], [180, "3 minuti"], [0, "Mai"]];
/** Admin: dopo quanto tempo senza tocchi il totem torna alla schermata iniziale. */
export function IdleSettings() {
  const { data: saved } = useQuery(bannerQueryOptions);
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  if (!saved) return null;
  const current = Number(saved["idle"] ?? 60);
  const pick = async (idle: number) => {
    setMsg("Salvo…");
    try { await saveBanner({ data: { settings: { ...saved, idle } } }); await qc.invalidateQueries({ queryKey: ["banner"] }); setMsg("Salvato ✓"); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Errore nel salvataggio"); }
  };
  return <div className="space-y-4">
    <p className="text-xl text-muted-foreground">Se nessuno tocca il totem per questo tempo, il carrello si svuota e torna la schermata iniziale per il cliente successivo.</p>
    <div className="flex flex-wrap gap-2">{IDLE_CHOICES.map(([v, l]) => <Button key={v} variant={current === v ? "default" : "secondary"} onClick={() => void pick(v)}>{l}</Button>)}</div>
    {msg && <p role="status" className="text-xl">{msg}</p>}
  </div>;
}

const LIFT_CHOICES: [number, string][] = [[0, "Sul bordo"], [2, "Poco"], [4, "Normale"], [7, "Alto"], [10, "Molto alto"], [14, "Altissimo"]];
/** Admin: quanto sollevare la barra del carrello dal bordo inferiore del totem (rem). */
export function CartLiftSettings() {
  const { data: saved } = useQuery(bannerQueryOptions);
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  if (!saved) return null;
  const current = Number(saved["cart_lift"] ?? 4);
  const pick = async (cart_lift: number) => {
    setMsg("Salvo…");
    try { await saveBanner({ data: { settings: { ...saved, cart_lift } } }); await qc.invalidateQueries({ queryKey: ["banner"] }); setMsg("Salvato ✓"); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Errore nel salvataggio"); }
  };
  return <div className="space-y-4">
    <p className="text-xl text-muted-foreground">Scegli quanto sollevare la barra del carrello dal bordo in basso, così si vede e si tocca meglio sul tuo totem.</p>
    <div className="flex flex-wrap gap-2">{LIFT_CHOICES.map(([v, l]) => <Button key={v} variant={current === v ? "default" : "secondary"} onClick={() => void pick(v)}>{l}</Button>)}</div>
    {msg && <p role="status" className="text-xl">{msg}</p>}
  </div>;
}

/** Admin: scorte, allergeni e gelo, ognuno acceso o spento per questo locale. */
export function InfoSettings() {
  const { data: saved } = useQuery(bannerQueryOptions);
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  if (!saved) return null;
  const rows: [string, string][] = [["stock_on", "📦 Pagina Scorte per il personale"], ["allergens_on", "⚠️ Mostra gli allergeni ai clienti sul totem"], ["frozen_on", "❄️ Mostra i prodotti gelo/surgelati sul totem"], ["allergen_underline_on", "Sottolinea sul totem gli ingredienti che contengono allergeni"]];
  const flip = async (k: string) => {
    setMsg("Salvo…");
    try { await saveBanner({ data: { settings: { ...saved, [k]: saved[k] !== true } } }); await qc.invalidateQueries({ queryKey: ["banner"] }); setMsg("Salvato ✓"); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Errore nel salvataggio"); }
  };
  return <div className="space-y-3">
    <p className="text-xl text-muted-foreground">Allergeni e gelo si segnano sugli ingredienti nella pagina Scorte: il totem li mostra sui piatti che usano quegli ingredienti.</p>
    {rows.map(([k, l]) => <div key={k} className="flex flex-wrap items-center gap-3"><Button variant={saved[k] === true ? "default" : "secondary"} onClick={() => void flip(k)}>{saved[k] === true ? "Acceso" : "Spento"}</Button><span className="text-xl">{l}</span></div>)}
    {msg && <p role="status" className="text-xl">{msg}</p>}
  </div>;
}

/** Admin: mostra o nasconde il pulsante «Attiva modalità chiosco» sulla home del totem. */
export function KioskButtonSettings() {
  const { data: saved } = useQuery(bannerQueryOptions);
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  if (!saved) return null;
  const on = saved["kiosk_button"] !== false;
  const flip = async () => {
    setMsg("Salvo…");
    try { await saveBanner({ data: { settings: { ...saved, kiosk_button: !on } } }); await qc.invalidateQueries({ queryKey: ["banner"] }); setMsg("Salvato ✓"); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Errore nel salvataggio"); }
  };
  return <div className="space-y-3">
    <p className="text-xl text-muted-foreground">Spegnilo se il totem si avvia già da solo a schermo intero: il pulsante non comparirà più ai clienti.</p>
    <div className="flex flex-wrap items-center gap-3"><Button variant={on ? "default" : "secondary"} onClick={() => void flip()}>{on ? "Acceso" : "Spento"}</Button><span className="text-xl">⛶ Pulsante «Attiva modalità chiosco» sul totem</span></div>
    {msg && <p role="status" className="text-xl">{msg}</p>}
  </div>;
}
