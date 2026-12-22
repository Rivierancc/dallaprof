import { venuePageTitle } from "@/lib/page-title";
import { useRestaurantOnly } from "@/lib/venue-mode";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { useLiveOrders } from "@/hooks/use-orders";
import { PinPad } from "@/components/pin-pad";
import { kitchenStatus, lockKitchen, setOrderStatus } from "@/lib/kitchen.functions";
import { formatOrderNumber } from "@/lib/order-number";
import { setOrderKitchenInfo } from "@/lib/menu.functions";
import { useKitchenFeatures } from "@/components/kitchen-features";
import { gateFlags } from "@/lib/gate";
import { menuQueryOptions, type Order } from "@/lib/menu";
import { useQuery } from "@tanstack/react-query";
import { orderLines } from "@/lib/order-lines";
import { OrderNumberSettings } from "@/components/order-number-settings";
import { StaffDisplayPreview, StaffFullscreenButton } from "@/components/staff-display";
import { StaffChip, StaffCrossLink, staffChipClass } from "@/components/staff-nav";
import { KitchenBoard } from "@/components/kitchen-board";
import { KitchenSettingsMenu } from "@/components/kitchen-settings-menu";
import { KitchenDeviceAccessSettings } from "@/components/kitchen-device-access";
import { useTextScale } from "@/components/text-scale";
import { TEXT_SCALES, nextTextScaleIndex } from "@/lib/text-scale";
import {
  KITCHEN_BELL_COMPRESSOR,
  KITCHEN_BELL_DETUNE_LEVEL,
  KITCHEN_BELL_DETUNE_RATIO,
  KITCHEN_BELL_GAIN,
  KITCHEN_BELL_MASTER_GAIN,
  KITCHEN_BELL_PARTIALS,
  KITCHEN_BELL_STRIKES,
  KITCHEN_SOUND_KEY,
  kitchenSoundEnabled,
} from "@/lib/kitchen-sound";

export const Route = createFileRoute("/cucina")({
  loader: () => kitchenStatus(),
  head: ({ matches }) => ({
    meta: [
      { title: venuePageTitle("Cucina", matches) },
      { name: "description", content: "Pannello cucina riservato al personale." },
      { property: "og:title", content: venuePageTitle("Cucina", matches) },
      { property: "og:description", content: "Pannello cucina riservato al personale." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: KitchenGate,
});

function KitchenGate() {
  const { kitchenUnlocked, fullAccess, deviceRemembered } = Route.useLoaderData();
  return kitchenUnlocked
    ? <Kitchen fullAccess={fullAccess} deviceRemembered={deviceRemembered} />
    : <PinPad title="Cucina" rememberKitchen />;
}

function Kitchen({ fullAccess, deviceRemembered }: { fullAccess: boolean; deviceRemembered: boolean }) {
  const restaurantOnly = useRestaurantOnly();
  const router = useRouter();
  const { index: textScale, change: changeTextScale } = useTextScale();
  const update = useServerFn(setOrderStatus);
  const lock = useServerFn(lockKitchen);
  // Campanello attivo di default: solo lo spegnimento esplicito salvato su
  // questo dispositivo lo tiene spento alle aperture successive.
  const [sound, setSound] = useState(true);
  const soundRef = useRef(true);
  const ctx = useRef<AudioContext | null>(null);

  useEffect(() => {
    let enabled = true;
    try { enabled = kitchenSoundEnabled(localStorage.getItem(KITCHEN_SOUND_KEY)); } catch { /* ignora */ }
    soundRef.current = enabled;
    setSound(enabled);
  }, []);

  const unlockAudio = () => {
    try {
      ctx.current ??= new AudioContext();
      if (ctx.current.state !== "running") void ctx.current.resume().catch(() => {});
    } catch { /* audio non disponibile */ }
  };

  // I browser sbloccano l'audio solo dopo un'interazione: la prima toccata o
  // tasto in Cucina lo prepara, senza PIN aggiuntivi.
  useEffect(() => {
    const unlock = () => { if (soundRef.current) unlockAudio(); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const beep = () => {
    if (!soundRef.current) return;
    unlockAudio();
    const ac = ctx.current;
    if (!ac) return;
    const play = () => {
      // Guadagno principale alto e compressore/limitatore: volume medio molto
      // più presente, ma picchi controllati senza distorsione sul tablet.
      const master = ac.createGain();
      master.gain.value = KITCHEN_BELL_MASTER_GAIN;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = KITCHEN_BELL_COMPRESSOR.threshold;
      comp.knee.value = KITCHEN_BELL_COMPRESSOR.knee;
      comp.ratio.value = KITCHEN_BELL_COMPRESSOR.ratio;
      comp.attack.value = KITCHEN_BELL_COMPRESSOR.attack;
      comp.release.value = KITCHEN_BELL_COMPRESSOR.release;
      master.connect(comp).connect(ac.destination);

      const partial = (freq: number, start: number, dur: number, level: number) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        // Le parziali sinusoidali inarmoniche danno il timbro metallico squillante.
        o.type = "sine";
        o.frequency.value = freq;
        const t = ac.currentTime + start;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(KITCHEN_BELL_GAIN * level, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(master);
        o.start(t);
        o.stop(t + dur + 0.03);
      };

      for (const [freq, start, dur] of KITCHEN_BELL_STRIKES) {
        for (const [ratio, level] of KITCHEN_BELL_PARTIALS) {
          partial(freq * ratio, start, dur, level);
        }
        // Fondamentale leggermente stonata: battimenti che fanno "squillare" il colpo.
        partial(freq * KITCHEN_BELL_DETUNE_RATIO, start, dur, KITCHEN_BELL_DETUNE_LEVEL);
      }
    };
    if (ac.state !== "running") void ac.resume().then(play).catch(() => {});
    else play();
  };

  const toggleSound = () => {
    const next = !soundRef.current;
    soundRef.current = next;
    setSound(next);
    try { localStorage.setItem(KITCHEN_SOUND_KEY, next ? "on" : "off"); } catch { /* ignora */ }
    if (next) beep();
  };

  const orders = useLiveOrders(["preparing", "ready"], () => beep());
  const features = useKitchenFeatures();
  const info = useServerFn(setOrderKitchenInfo);
  const [showHistory, setShowHistory] = useState(false);
  const [layout, setLayout] = useState<{ width: number; twoCols: boolean; hideDrinks: boolean; showDisplay?: boolean }>({ width: 0, twoCols: false, hideDrinks: false });
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem("kitchen-layout") ?? "{}"); setLayout((l) => ({ ...l, ...v })); } catch { /* ignora */ }
  }, []);
  const setL = (p: Partial<typeof layout>) => setLayout((l) => {
    const n = { ...l, ...p };
    localStorage.setItem("kitchen-layout", JSON.stringify(n));
    return n;
  });
  const showDisplay = layout.showDisplay ?? features.displayKitchen;

  const saveInfo = (id: string, d: { partial_notes?: string[]; checked_items?: string[]; delivered_items?: string[] }) =>
    info({ data: { id, ...d } }).catch((e) => alert(`Non salvato: ${e.message}`));

  const setStatus = (id: string, status: string) =>
    update({ data: { id, status } }).catch(() => router.invalidate());
  const logout = async () => {
    await lock({ data: { ...gateFlags(), forgetKitchenDevice: true } });
    router.invalidate();
  };

  return (
    <main className="min-h-screen p-6">
      <header className="mb-6 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-7xl text-accent">Cucina</h1>
        <StaffChip onClick={() => setL({ hideDrinks: !layout.hideDrinks })} aria-label="Bibite">
          {layout.hideDrinks ? "🥤 Bibite nascoste" : "🥤 Bibite visibili"}
        </StaffChip>
        <KitchenSettingsMenu>
        <StaffFullscreenButton />
        <StaffChip onClick={() => changeTextScale(nextTextScaleIndex(textScale))} aria-label="Ingrandisci il testo">
          🔠 {TEXT_SCALES[textScale]?.label}
        </StaffChip>
        <StaffChip onClick={() => setL({ width: (layout.width + 1) % 3 })} aria-label="Larghezza comande">
          ↔️ {["Normale", "Larga", "Extra larga"][layout.width]}
        </StaffChip>
        <StaffChip onClick={() => setL({ twoCols: !layout.twoCols })} aria-label="Colonne dei piatti">
          {layout.twoCols ? "▥ 2 colonne" : "▯ 1 colonna"}
        </StaffChip>
        {!restaurantOnly && (
          <StaffChip
            onClick={() => setL({ showDisplay: !showDisplay })}
            aria-pressed={showDisplay}
            aria-label={showDisplay ? "Spegni miniatura display" : "Accendi miniatura display"}
            tone={showDisplay ? "success" : "secondary"}
          >
            📺 Display {showDisplay ? "✓" : ""}
          </StaffChip>
        )}
        <StaffChip
          onClick={toggleSound}
          aria-pressed={sound}
          aria-label={sound ? "Campanello attivo: tocca per spegnerlo" : "Campanello spento: tocca per accenderlo"}
          tone={sound ? "success" : "primary"}
        >
          {sound ? "🔔 Suono" : "🔇 Suono"}
        </StaffChip>
        {features.history && (
          <StaffChip onClick={() => setShowHistory(!showHistory)} aria-label={showHistory ? "Ordini aperti" : "Storico di oggi"}>
            {showHistory ? "🍳 Aperti" : "📋 Storico"}
          </StaffChip>
        )}
        {fullAccess && <OrderNumberSettings inline />}
        <KitchenDeviceAccessSettings initialRemembered={deviceRemembered} fullAccess={fullAccess} />
        <StaffCrossLink page="cucina" />
        {!restaurantOnly && <Link to="/" className={staffChipClass}>← Totem</Link>}{restaurantOnly && <Link to="/sala" className={staffChipClass}>🍽️ Sala</Link>}
        <StaffChip onClick={logout} aria-label="Esci e dimentica questo tablet">🚪 Esci e dimentica tablet</StaffChip>
        </KitchenSettingsMenu>
      </header>
      <StaffDisplayPreview page="cucina" enabled={showDisplay} />
      {showHistory && features.history ? <History /> : (
        <KitchenBoard orders={orders} features={features} onStatus={setStatus} onInfo={saveInfo} width={layout.width} twoCols={layout.twoCols} hideDrinks={layout.hideDrinks} />
      )}
    </main>
  );
}

const STATUS: Record<string, string> = { awaiting_payment: "Da pagare", preparing: "In preparazione", ready: "Pronto", done: "Consegnato", cancelled: "Annullato" };

function History() {
  const { data: menu } = useQuery(menuQueryOptions);
  const all = useLiveOrders(["awaiting_payment", "preparing", "ready", "done", "cancelled"]);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const today = all.filter((o) => new Date(o.created_at) >= start).reverse();
  const paid = today.filter((o) => o.status !== "cancelled" && o.status !== "awaiting_payment");
  const total = paid.reduce((s, o) => s + Number(o.total), 0);
  const time = (d: string) => new Date(d).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  return (
    <section>
      <p className="mb-4 text-2xl">Oggi: <b>{paid.length}</b> ordini pagati · <b>€ {total.toFixed(2).replace(".", ",")}</b></p>
      {today.length === 0 && <p className="text-3xl text-muted-foreground">Nessun ordine oggi</p>}
      <div className="space-y-3">
        {today.map((o) => (
          <article key={o.id} className="rounded-2xl bg-card p-4">
            <div className="flex flex-wrap items-baseline gap-4">
              <span className="font-display text-5xl">{formatOrderNumber(o.order_number)}</span>
              <span className="text-xl text-muted-foreground">{time(o.created_at)}</span>
              <span className="rounded-full bg-muted px-3 py-1 text-lg font-bold uppercase">{o.dine_option}</span>
              <span className="rounded-full bg-secondary px-3 py-1 text-lg font-bold">{STATUS[o.status] ?? o.status}</span>
              <span className="ml-auto text-2xl font-bold">€ {Number(o.total).toFixed(2).replace(".", ",")}</span>
            </div>
            <ul className="mt-2 text-xl">
              {o.items.map((i) => { const l = orderLines(i, menu); return <li key={i.id}>{i.qty} × {l.title}{l.dish.length > 0 && <span className="text-accent"> · {l.dish.join(" · ")}</span>}{l.side.length > 0 && <span> · 🍟 {l.side.join(" · ")}</span>}{l.drink.length > 0 && <span> · 🥤 {l.drink.join(" · ")}</span>}</li>; })}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
