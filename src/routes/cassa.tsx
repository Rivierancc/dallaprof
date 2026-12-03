import { venuePageTitle } from "@/lib/page-title";
import { useRestaurantOnly } from "@/lib/venue-mode";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useLiveOrders } from "@/hooks/use-orders";
import { PinPad } from "@/components/pin-pad";
import { kitchenStatus, lockKitchen, setOrderStatus, settleOrder } from "@/lib/kitchen.functions";
import { setOrderKitchenInfo } from "@/lib/menu.functions";
import { gateFlags } from "@/lib/gate";
import { euro, menuQueryOptions, type Order } from "@/lib/menu";
import { useQuery } from "@tanstack/react-query";
import { orderLines } from "@/lib/order-lines";
import { Button } from "@/components/ui/button";
import type { PaymentMethod } from "@/lib/customer";
import { StaffDisplayPreview, StaffFullscreenButton } from "@/components/staff-display";
import { StaffChip, StaffCrossLink, staffChipClass } from "@/components/staff-nav";
import { KitchenBoard } from "@/components/kitchen-board";
import { OpenTabs } from "@/components/open-tabs";
import { CashOpening, CashWorkspaceMenu, useCashWorkspace } from "@/components/cash-workspace";
import { FiscalPrinter } from "@/components/fiscal-printer";
import { CassaSettingsMenu } from "@/components/cassa-settings-menu";
import { useTextScale } from "@/components/text-scale";
import { TEXT_SCALES, nextTextScaleIndex } from "@/lib/text-scale";
import { useKitchenFeatures } from "@/components/kitchen-features";
import { bannerQueryOptions } from "@/components/display-banner";
import { PrintersPanel } from "@/components/printers-panel";
import { loadPrinter, printTicket, resolvePrinters, type PrinterCfg } from "@/lib/epson";
import { DEFAULT_FISCAL_CONFIG, sendFiscalReceipt, type FiscalConfig } from "@/lib/epson-fiscal";

// La scelta «cucina accanto alla cassa» resta sul dispositivo.
const SPLIT_KEY = "cassa-kitchen-split";

export const Route = createFileRoute("/cassa")({
  loader: () => kitchenStatus(),
  head: ({ matches }) => ({
    meta: [
      { title: venuePageTitle("Cassa", matches) },
      { name: "description", content: "Incasso con POS SumUp e invio degli ordini in cucina." },
      { property: "og:title", content: venuePageTitle("Cassa", matches) },
      { property: "og:description", content: "Incasso con POS SumUp e invio degli ordini in cucina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (Route.useLoaderData().unlocked ? <Cassa /> : <PinPad title="Cassa" />),
});

function Cassa() {
  const workspace = useCashWorkspace();
  const restaurantOnly = useRestaurantOnly();
  const router = useRouter();
  const { index: textScale, change: changeTextScale } = useTextScale();
  const settle = useServerFn(settleOrder);
  const checkStaff = useServerFn(kitchenStatus);
  const lock = useServerFn(lockKitchen);
  const orders = useLiveOrders(["awaiting_payment"]);
  const kitchenOrders = useLiveOrders(["preparing", "ready"]);
  const features = useKitchenFeatures();
  const setKitchenStatus = useServerFn(setOrderStatus);
  const kitchenInfo = useServerFn(setOrderKitchenInfo);
  const [split, setSplit] = useState(false);
  // La scelta salvata si legge solo nel browser (la pagina nasce anche sul server).
  useEffect(() => setSplit(localStorage.getItem(SPLIT_KEY) === "1"), []);
  const toggleSplit = () => {
    const next = !split;
    setSplit(next);
    localStorage.setItem(SPLIT_KEY, next ? "1" : "0");
  };
  const { data: menu } = useQuery(menuQueryOptions);
  const { data: banner } = useQuery(bannerQueryOptions);
  const [localPrinter, setLocalPrinter] = useState<PrinterCfg>({ ip: "", https: true, auto: true });
  const [fiscalCfg, setFiscalCfg] = useState<FiscalConfig>(DEFAULT_FISCAL_CONFIG);
  const [showCfg, setShowCfg] = useState(false);
  const [showFiscal, setShowFiscal] = useState(false);
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => setLocalPrinter(loadPrinter()), []);
  const printers = resolvePrinters(banner as Record<string, unknown> | undefined, localPrinter);
  const kitchenPrinter = printers.kitchen;
  const hasAnyPrinter = Boolean(printers.totem.ip || printers.kitchen.ip);

  const act = async (o: Order, paid: boolean, method: PaymentMethod = "card") => {
    setBusy(o.id);
    try {
      const r = await settle({ data: { id: o.id, paid, method } });
      if (paid && r.order) {
        const settled = r.order as unknown as Order;
        const num = String(o.order_number).padStart(2, "0");
        const notes: string[] = [];
        if (kitchenPrinter.auto && kitchenPrinter.ip) {
          try {
            await printTicket(kitchenPrinter, settled, menu);
            notes.push(`Comanda ${num} stampata`);
          } catch (e) {
            notes.push(`⚠ Comanda non stampata: ${(e as Error).message} (ordine comunque in cucina)`);
          }
        } else {
          notes.push(`Ordine ${num} inviato in cucina`);
        }
        if (fiscalCfg.auto && fiscalCfg.ip) {
          try {
            const labels = settled.items.map((item) => orderLines(item, menu).title);
            await sendFiscalReceipt(fiscalCfg, settled, method, window.location.protocol === "https:", labels);
            notes.push("Scontrino fiscale emesso");
          } catch (e) {
            notes.push(`⚠ Scontrino fiscale non emesso: ${(e as Error).message}`);
          }
        }
        setMsg(notes.join(" · "));
      }
    } catch {
      setMsg("Operazione non riuscita. Riprova: l’ordine non è stato confermato.");
      router.invalidate();
    }
    setBusy(null);
  };

  if (workspace.open !== true) return <CashOpening loading={workspace.open === null} error={workspace.error} onOpen={() => workspace.change(true)} controls={<StaffFullscreenButton />} />;

  return (
    <main className="min-h-screen p-6">
      <header className="mb-6 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-7xl text-accent">Cassa</h1>
        <StaffFullscreenButton />
        <StaffCrossLink page="cassa" />
        {!restaurantOnly && <Link to="/" className={staffChipClass}>← Totem</Link>}{restaurantOnly && <Link to="/sala" className={staffChipClass}>🍽️ Sala</Link>}
        <CassaSettingsMenu
          textScaleLabel={TEXT_SCALES[textScale]?.label ?? "Normale"}
          onCycleTextScale={() => changeTextScale(nextTextScaleIndex(textScale))}
          showPrinters={showCfg}
          hasAnyPrinter={hasAnyPrinter}
          onTogglePrinters={() => setShowCfg((v) => !v)}
          fiscalActive={Boolean(fiscalCfg.ip && fiscalCfg.auto)}
          fiscalConfigured={Boolean(fiscalCfg.ip)}
          onOpenFiscal={() => setShowFiscal(true)}
          split={split}
          onToggleSplit={toggleSplit}
          onOpenWorkspace={() => setShowWorkspace(true)}
        />
        <StaffChip
          onClick={async () => {
            await lock({ data: gateFlags() });
            router.invalidate();
          }}
          aria-label="Esci"
        >
          🚪 Esci
        </StaffChip>
      </header>

      <CashWorkspaceMenu
        open={showWorkspace}
        onOpenChange={setShowWorkspace}
        hideTrigger
        onClose={() => workspace.change(false)}
        error={workspace.error}
        busy={busy !== null}
      />
      <FiscalPrinter
        open={showFiscal}
        onOpenChange={setShowFiscal}
        hideTrigger
        onConfigChange={setFiscalCfg}
        verifyStaff={async () => {
          const session = await checkStaff();
          if (!session.unlocked) {
            router.invalidate();
            throw new Error("Accesso personale scaduto: reinserisci il PIN prima di usare il registratore.");
          }
        }}
      />

      <OpenTabs />
      {showCfg && <PrintersPanel menu={menu} onMessage={setMsg} />}

      {msg && <p className="mb-4 rounded-2xl bg-muted p-4 text-2xl font-bold">{msg}</p>}
      <StaffDisplayPreview page="cassa" />
      <div className={split ? "grid gap-6 xl:grid-cols-2" : ""}>
      <section>
      {orders.length === 0 && <p className="text-3xl text-muted-foreground">Nessun ordine da incassare</p>}

      <div className={`grid grid-cols-1 gap-4 ${split ? "" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {orders.map((o) => (
          <article key={o.id} className="animate-pop flex flex-col rounded-3xl border-4 border-primary bg-card p-5">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-8xl leading-none">{String(o.order_number).padStart(2, "0")}</span>
              <span className="rounded-full bg-muted px-4 py-1 text-xl font-bold uppercase">{o.dine_option}</span>
            </div>
            <ul className="my-4 flex-1 space-y-1 text-xl">
              {o.items.map((i) => { const l = orderLines(i, menu); return (
                <li key={i.id}>
                  {i.qty} × {l.title}
                  {l.dish.length > 0 && <span className="block pl-6 text-lg text-accent">{l.dish.join(" · ")}</span>}
                  {l.side.length > 0 && <span className="block pl-6 text-lg">🍟 {l.side.join(" · ")}</span>}
                  {l.drink.length > 0 && <span className="block pl-6 text-lg">🥤 {l.drink.join(" · ")}</span>}
                </li>
              ); })}
            </ul>
            <p className="mb-4 font-display text-6xl text-accent">{euro(Number(o.total))}</p>
            <button
              disabled={busy === o.id}
              onClick={() => act(o, true)}
              className="tap h-20 rounded-2xl bg-success font-display text-4xl text-success-foreground disabled:opacity-50"
            >
              Pagato carta → Cucina
            </button>
            <Button disabled={busy === o.id} onClick={() => act(o, true, "cash")} className="tap mt-3 h-20 whitespace-normal rounded-2xl bg-accent font-display text-4xl text-accent-foreground">
              Pagato contanti → Cucina
            </Button>
            <button disabled={busy === o.id} onClick={() => act(o, false)} className="tap mt-3 h-14 rounded-2xl bg-secondary text-xl font-bold">
              Annulla ordine
            </button>
          </article>
        ))}
      </div>
      </section>
      {split && (
        <section className="rounded-3xl border-4 border-accent/40 p-4">
          <h2 className="mb-4 font-display text-5xl text-accent">🍳 Cucina</h2>
          <KitchenBoard
            orders={kitchenOrders}
            features={features}
            compact
            onStatus={(id, status) => setKitchenStatus({ data: { id, status } }).catch(() => router.invalidate())}
            onInfo={(id, d) => kitchenInfo({ data: { id, ...d } }).catch((e) => alert(`Non salvato: ${e.message}`))}
          />
        </section>
      )}
      </div>
    </main>
  );
}
