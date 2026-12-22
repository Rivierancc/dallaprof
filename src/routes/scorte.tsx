import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { kitchenStatus } from "@/lib/kitchen.functions";
import { PinPad } from "@/components/pin-pad";
import { staffChipClass } from "@/components/staff-nav";
import { CashReturnLinks } from "@/components/cash-return-links";
import { venuePageTitle } from "@/lib/page-title";
import { menuQueryOptions } from "@/lib/menu";
import { deleteIngredientSafe, deliveryStockDishes, saveIngredient, saveIngredientInfo, setProductStockUse, type MenuIngredient, type MenuProduct } from "@/lib/menu.functions";
import { STOCK_USE_MAX, deliveryDishName, gramsLabel, gramsToKg, kgToGrams, packLoad, packsLeft, stockLow, stockUseQty } from "@/lib/stock-use";
import { bannerQueryOptions } from "@/components/display-banner";
import { ALLERGENS, dishNames, infoFlags, searchKey } from "@/lib/allergens";
import { expiryLabel, stockExpiryAlert, validStockExpiry } from "@/lib/product-expiry";
import { toIsoDate } from "@/lib/reservations";
import { closedStockGroups, sortStockGroups } from "@/lib/stock-groups";

const CLOSED_KEY = "stock_closed_groups";

export const Route = createFileRoute("/scorte")({
  loader: () => kitchenStatus(),
  head: ({ matches }) => ({ meta: [
    { title: venuePageTitle("Scorte e allergeni", matches) }, { name: "description", content: "Ingredienti del menu: scorte, allergeni e prodotti surgelati." },
    { property: "og:title", content: venuePageTitle("Scorte e allergeni", matches) }, { property: "og:description", content: "Ingredienti del menu: scorte, allergeni e prodotti surgelati." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow, noarchive" },
  ] }),
  component: ScorteGate,
});

const deliveryStockQueryOptions = queryOptions({ queryKey: ["delivery-stock"], queryFn: () => deliveryStockDishes(), staleTime: 15_000 });

function ScorteGate() {
  if (!Route.useLoaderData().unlocked) return <PinPad title="Scorte" />;
  return <Scorte />;
}

const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Operazione non riuscita");
/** Ricetta fissa del piatto: gli extra a richiesta non contano, scalano con la quantità «come extra» della voce. */
const recipeNames = (p: MenuProduct, lib: MenuIngredient[]) => dishNames(p.ingredients, lib, p.description, p.name).map((x) => x.toLowerCase());
const usedNames = (p: MenuProduct) => [...p.ingredients, ...p.extras.map((e) => e.name), ...p.choice_groups.flatMap((g) => g.options.map((o) => o.name))];

function Scorte() {
  const { data: menu } = useQuery(menuQueryOptions);
  const { data: banner } = useQuery(bannerQueryOptions);
  const { data: delivery } = useQuery(deliveryStockQueryOptions);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<string | null>(null);
  const [onlyLow, setOnlyLow] = useState(false);
  const [onlyExpiring, setOnlyExpiring] = useState(false);
  const [placing, setPlacing] = useState<string | null>(null);
  const today = toIsoDate(new Date());
  // Le categorie chiuse a cassetto restano ricordate su questo dispositivo.
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => { try { setClosed(closedStockGroups(localStorage.getItem(CLOSED_KEY))); } catch { /* memoria non disponibile */ } }, []);
  const keepClosed = (next: string[]) => { setClosed(next); try { localStorage.setItem(CLOSED_KEY, JSON.stringify(next)); } catch { /* vale solo per questa sessione */ } };
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["menu"] }), qc.invalidateQueries({ queryKey: ["delivery-stock"] })]);
  const lib = (menu?.ingredients ?? []) as MenuIngredient[];
  const products = (menu?.products ?? []) as MenuProduct[];
  const usedIn = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const p of products) for (const n of new Set(dishNames(usedNames(p), lib, p.description, p.name).map((x) => x.toLowerCase()))) m.set(n, [...(m.get(n) ?? []), p.name]);
    return m;
  }, [products, lib]);
  const missing = useMemo(() => {
    const have = new Set(lib.map((g) => g.name.toLowerCase()));
    const dishNames = new Set(products.map((p) => p.name.toLowerCase()));
    const out = new Map<string, string>();
    for (const p of products) for (const n of p.ingredients) if (!have.has(n.toLowerCase()) && !dishNames.has(n.toLowerCase())) out.set(n.toLowerCase(), n);
    return [...out.values()].sort((a, b) => a.localeCompare(b));
  }, [lib, products]);
  // Piatti collegabili a una voce: quelli del locale e quelli dei listini Deliveroo e Just Eat.
  const choices = useMemo(() => [...products.map((p) => ({ id: p.id, name: p.name })), ...(delivery ?? []).map((d) => ({ id: d.id, name: deliveryDishName(d.name, d.platform) }))], [products, delivery]);
  const flags = infoFlags(banner);
  if (!menu) return <main className="p-8 text-2xl">Caricamento…</main>;

  const low = stockLow;
  const list = lib
    .filter((g) => !searchKey(q) || searchKey(g.name).includes(searchKey(q)))
    .filter((g) => !only || (only === "gelo" ? g.frozen : g.allergens.includes(only)))
    .filter((g) => !onlyLow || low(g))
    .filter((g) => !onlyExpiring || stockExpiryAlert(g.expiry_date, today) !== null);
  const expiring = lib.filter((g) => stockExpiryAlert(g.expiry_date, today) !== null).length;
  const allGroups = sortStockGroups(lib.map((g) => g.group).filter(Boolean));
  const groups = sortStockGroups(list.map((g) => g.group || "Altro"));
  // Con una ricerca o un filtro acceso i cassetti si aprono tutti: nessun risultato resta nascosto.
  const filtering = !!searchKey(q) || !!only || onlyLow || onlyExpiring;
  const needsCare = (g: MenuIngredient) => low(g) || stockExpiryAlert(g.expiry_date, today) !== null;
  const dishesOf = (g: MenuIngredient): Dish[] => {
    const name = g.name.toLowerCase();
    return [
      ...products.filter((p) => stockUseQty(p.stock_use ?? [], g.id) > 0 || recipeNames(p, lib).includes(name)).map((p) => ({ id: p.id, name: p.name, qty: stockUseQty(p.stock_use ?? [], g.id) })),
      ...(delivery ?? []).filter((d) => stockUseQty(d.stock_use, g.id) > 0).map((d) => ({ id: d.id, name: deliveryDishName(d.name, d.platform), qty: stockUseQty(d.stock_use, g.id) })),
    ];
  };
  const setUse = async (g: MenuIngredient, productId: string, qty: number) => {
    try { await setProductStockUse({ data: { productId, ingredientId: g.id, qty } }); await refresh(); } catch (e) { err(e); }
  };
  const moveTo = async (g: MenuIngredient, group: string) => {
    try { await saveIngredientInfo({ data: { group, id: g.id } }); await refresh(); toast.success(`${g.name} spostato in «${group || "Altro"}»`); } catch (e) { err(e); }
  };
  // Voce mancante: entra subito nella categoria scelta, che si apre e viene portata a schermo.
  const addMissing = async (name: string, group: string) => {
    try {
      await saveIngredient({ data: { name, group, kind: "salato", price: 0 } });
      const shown = group || "Altro";
      keepClosed(closed.filter((x) => x !== shown));
      setPlacing(null);
      await refresh();
      toast.success(`${name} aggiunto in «${shown}»`);
      requestAnimationFrame(() => document.querySelector(`[data-stock-group="${CSS.escape(shown)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) { err(e); }
  };
  const save = async (g: MenuIngredient, d: Info) => {
    try { await saveIngredientInfo({ data: { ...d, id: g.id } }); await refresh(); } catch (e) { err(e); }
  };

  const remove = async (g: MenuIngredient) => {
    const used = usedIn.get(g.name.toLowerCase()) ?? [];
    let replaceWith = "";
    if (used.length) {
      const a = prompt(`«${g.name}» è usato in: ${used.join(", ")}.\n\nI piatti NON verranno modificati.\nSe vuoi sostituirlo nei piatti, scrivi qui il nome del nuovo ingrediente (es. «Stracchino»). Lascia vuoto per non toccare i piatti.`, "");
      if (a === null) return;
      replaceWith = a.trim();
    }
    if (!confirm(replaceWith ? `Eliminare «${g.name}» e sostituirlo con «${replaceWith}» nei piatti?` : `Eliminare «${g.name}» dalle Scorte? I piatti restano come sono.`)) return;
    try { const r = await deleteIngredientSafe({ data: { id: g.id, replaceWith } }); await refresh(); toast.success(replaceWith ? `Eliminato e sostituito in ${r.changed} piatti` : "Ingrediente eliminato"); } catch (e) { err(e); }
  };

  return <main className="cash-bank stock-page p-4 md:p-6">
    <header className="mb-4 flex flex-wrap items-center gap-2">
      <h1 className="mr-auto text-3xl font-extrabold">📦 Scorte e allergeni</h1>
      <CashReturnLinks />
      <Link to="/menu" className={staffChipClass}>🍔 Gestione menu</Link>
      <Link to="/cerca-piatti" className={staffChipClass}>🔍 Cerca piatti</Link>
      <Link to="/cucina" className={staffChipClass}>🍳 Cucina</Link>
      <Link to="/admin" className={staffChipClass}>⚙️ Admin</Link>
    </header>
    {!flags.stock && <p className="mb-4 rounded-xl border bg-card p-4 text-lg">La gestione scorte è spenta per questo locale: accendila in Admin → «Scorte, allergeni e prodotti gelo».</p>}
    <div className="mb-3 flex flex-wrap gap-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Cerca ingrediente" className={`${FIELD} min-h-12 min-w-60 flex-1 px-4 text-lg`} />
      <button aria-pressed={onlyLow} onClick={() => setOnlyLow((v) => !v)} className={`${BTN} min-h-12 px-4 text-lg ${onlyLow ? "border-destructive bg-destructive text-destructive-foreground" : OFF}`}>⚠️ Da riordinare</button>
      <button aria-pressed={onlyExpiring} onClick={() => setOnlyExpiring((v) => !v)} className={`${BTN} min-h-12 px-4 text-lg ${onlyExpiring ? "border-destructive bg-destructive text-destructive-foreground" : OFF}`}>⏰ In scadenza{expiring ? ` (${expiring})` : ""}</button>
    </div>
    <div className="mb-6 flex flex-wrap gap-2">
      <button onClick={() => setOnly(null)} className={`${CHIP} ${!only ? ON : OFF}`}>Tutti</button>
      {ALLERGENS.map((a) => <button key={a.id} onClick={() => setOnly(only === a.id ? null : a.id)} className={`${CHIP} ${only === a.id ? ON : OFF}`}>{a.icon} {a.IT}</button>)}
      <button onClick={() => setOnly(only === "gelo" ? null : "gelo")} className={`${CHIP} ${only === "gelo" ? ON : OFF}`}>❄️ Gelo</button>
    </div>
    {!filtering && groups.length > 1 && <div className="mb-3 flex flex-wrap gap-2">
      <button disabled={groups.every((x) => closed.includes(x))} onClick={() => keepClosed([...new Set([...closed, ...groups])])} className={`${BT} ${OFF}`}>▲ Chiudi tutte</button>
      <button disabled={!groups.some((x) => closed.includes(x))} onClick={() => keepClosed([])} className={`${BT} ${OFF}`}>▼ Apri tutte</button>
    </div>}
    {groups.map((grp) => { const rows = list.filter((g) => (g.group || "Altro") === grp); const isOpen = filtering || !closed.includes(grp); const care = rows.filter(needsCare).length; return <section key={grp} data-stock-group={grp} className="mb-3 scroll-mt-4">
      <h2><button aria-expanded={isOpen} disabled={filtering} onClick={() => keepClosed(isOpen ? [...closed, grp] : closed.filter((x) => x !== grp))} className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left text-2xl font-extrabold shadow-sm">
        <span className="min-w-0 truncate">📂 {grp}</span>
        {care > 0 ? <span className="rounded-full bg-destructive px-2.5 py-0.5 text-base font-bold text-destructive-foreground">⚠️ {care}</span> : <span />}
        <span className="text-base font-semibold text-muted-foreground">{rows.length} {rows.length === 1 ? "voce" : "voci"}</span>
        <span aria-hidden className="text-xl">{filtering ? "" : isOpen ? "▲" : "▼"}</span>
      </button></h2>
      {isOpen && <ul className="mt-3 mb-5 grid items-start gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,23rem),1fr))]">{rows.map((g) => <Row key={g.id} today={today} groupsAll={allGroups} g={g} low={low(g)} used={dishesOf(g).map((d) => d.name)} dishes={dishesOf(g)} products={choices} setUse={(id, qty) => setUse(g, id, qty)} save={(d) => save(g, d)} moveTo={(group) => moveTo(g, group)} remove={() => remove(g)} />)}</ul>}
    </section>; })}
    {!list.length && <p className="text-lg text-muted-foreground">Nessun ingrediente trovato.</p>}
    {missing.length > 0 && !only && !q && !onlyLow && !onlyExpiring && <section className="mt-10 rounded-xl border bg-card p-4">
      <h2 className="text-2xl font-extrabold">Ingredienti dei piatti non ancora in archivio</h2>
      <p className="mb-3 text-base text-muted-foreground">Sono scritti nei piatti ma mancano in Scorte. Tocca un nome e scegli la categoria in cui metterlo: lo ritrovi lì, pronto per allergeni, gelo e scorte.</p>
      <div className="flex flex-wrap gap-2">{missing.map((n) => <button key={n} aria-pressed={placing === n} onClick={() => setPlacing(placing === n ? null : n)} className={`${CHIP} ${placing === n ? ON : OFF}`}>+ {n}</button>)}</div>
      {placing && missing.includes(placing) && <div role="group" aria-label={`Categoria per ${placing}`} className="mt-4 rounded-xl border-2 border-primary bg-background p-3">
        <p className="mb-2 text-lg font-bold">Dove metto «{placing}»?</p>
        <div className="flex flex-wrap gap-2">
          {allGroups.map((x) => <button key={x} onClick={() => void addMissing(placing, x)} className={`${BT} ${OFF}`}>📂 {x}</button>)}
          <button onClick={() => void addMissing(placing, "")} className={`${BT} ${OFF}`}>📂 Altro</button>
          <button onClick={() => { const v = (prompt("Nome della nuova categoria") || "").trim(); if (v) void addMissing(placing, v); }} className={`${BT} ${OFF}`}>＋ Nuova categoria…</button>
          <button onClick={() => setPlacing(null)} className={`${BT} ${OFF}`}>Annulla</button>
        </div>
      </div>}
    </section>}
  </main>;
}

type Info = Omit<Parameters<typeof saveIngredientInfo>[0]["data"], "id">;
type Dish = { id: string; name: string; qty: number };
const MODES = [["pezzi", "A pezzi"], ["peso", "A peso"], ["vista", "A vista"]] as const;
// Aspetto chiaro come la Cassa: pulsanti piatti con bordo, mai l'effetto in rilievo dei pannelli scuri.
// BTN e NUM non fissano misura del testo né margini laterali: ogni uso li sceglie, così due classi non si contendono la stessa proprietà.
const BTN = "inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border py-2 font-bold leading-tight disabled:opacity-40";
const BT = `${BTN} px-3 text-base`;
const CHIP = "inline-flex min-h-10 items-center rounded-full border px-3 py-1.5 text-base font-bold";
const OFF = "border-muted-foreground/30 bg-card text-foreground";
const ON = "border-primary bg-primary text-primary-foreground";
const WARN = "border-(--pay-later-border) bg-(--pay-later-bg) text-(--pay-later-ink)";
const FIELD = "rounded-lg border border-muted-foreground/40 bg-card text-foreground outline-hidden focus:border-primary";
const NUM = `${FIELD} px-2 text-center font-bold`;
const STEP = `${BTN} ${OFF} w-11 shrink-0 px-0 text-2xl`;

function Row({ g, low, used, save, moveTo, groupsAll, remove, dishes, products, setUse, today }: { moveTo: (group: string) => Promise<void>; today: string; dishes: Dish[]; products: { id: string; name: string }[]; setUse: (productId: string, qty: number) => Promise<void>; remove: () => void; groupsAll: string[]; g: MenuIngredient; low: boolean; used: string[]; save: (d: Info) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [useOpen, setUseOpen] = useState(false);
  const [packs, setPacks] = useState("");
  const [expiry, setExpiry] = useState(g.expiry_date ?? "");
  const [savedExpiry, setSavedExpiry] = useState(g.expiry_date);
  if (savedExpiry !== g.expiry_date) { setSavedExpiry(g.expiry_date); setExpiry(g.expiry_date ?? ""); }
  const auto = dishes.filter((d) => d.qty > 0).length + (g.stock_extra_qty > 0 ? 1 : 0);
  const weight = g.stock_mode === "peso";
  const counted = g.stock_mode !== "vista";
  const wide = open || (useOpen && counted);
  const alert = stockExpiryAlert(g.expiry_date, today);
  const load = packLoad(Number(packs.replace(",", ".")), g.stock_pack_grams);
  const others = useOpen ? products.filter((p) => !dishes.some((d) => d.id === p.id)).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const toggleA = (id: string) => save({ allergens: g.allergens.includes(id) ? g.allergens.filter((x) => x !== id) : [...g.allergens, id] });
  const saveKg = (field: "stock_qty" | "stock_min" | "stock_pack_grams", text: string, now: number) => { const v = kgToGrams(text); if (v !== null && v !== now) void save({ [field]: v }); };
  // La data si salva appena è completa e plausibile, oppure quando viene svuotata: le cifre scritte a metà restano solo sullo schermo.
  const putExpiry = (text: string) => { setExpiry(text); const next = text || null; if (next !== g.expiry_date && (next === null || validStockExpiry(next))) void save({ expiry_date: next }); };
  const kgField = `${NUM} min-h-11 w-24 text-xl`;
  return <li className={`rounded-xl bg-card p-4 shadow-sm ${low || alert === "danger" ? "border-2 border-destructive" : "border"} ${wide ? "col-span-full" : ""} ${g.available ? "" : "opacity-60"}`}>
    <div className={wide ? "grid items-start gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]" : ""}>
    <div className="grid gap-3">
      <div className="min-w-0">
        <p className="text-xl font-bold leading-tight break-words">{g.frozen && <span title="Gelo / surgelato">❄️ </span>}{g.name}</p>
        {g.allergens.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{ALLERGENS.filter((a) => g.allergens.includes(a.id)).map((a) => <span key={a.id} className="rounded-full bg-accent px-2.5 py-0.5 text-sm font-bold text-accent-foreground">{a.icon} {a.IT}</span>)}</div>}
        {used.length > 0 && <p title={used.join(", ")} className={`mt-1.5 text-sm text-muted-foreground ${wide ? "" : "line-clamp-2"}`}>Usato in: {used.join(", ")}</p>}
      </div>
      <div role="group" aria-label={`Conteggio ${g.name}`} className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {MODES.map(([v, l]) => <button key={v} aria-pressed={g.stock_mode === v} onClick={() => { if (g.stock_mode !== v) void save({ stock_mode: v }); }} className={`${BT} ${g.stock_mode === v ? ON : "border-transparent bg-transparent text-foreground"}`}>{l}</button>)}
      </div>
      {g.stock_mode === "pezzi" && <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2">
        <button aria-label={`Togli un pezzo a ${g.name}`} onClick={() => save({ stock_qty: g.stock_qty - 1 })} className={STEP}>−</button>
        <input aria-label={`Pezzi ${g.name}`} key={g.stock_qty} defaultValue={g.stock_qty} inputMode="numeric" onBlur={(e) => { const v = Number(e.target.value); if (v !== g.stock_qty) void save({ stock_qty: v }); }} className={`${NUM} min-h-11 w-full text-2xl`} />
        <button aria-label={`Aggiungi un pezzo a ${g.name}`} onClick={() => save({ stock_qty: g.stock_qty + 1 })} className={STEP}>+</button>
        <label className="grid justify-items-center text-xs font-semibold text-muted-foreground">Minimo<input aria-label={`Soglia ${g.name}`} key={`m${g.stock_min}`} defaultValue={g.stock_min} inputMode="numeric" onBlur={(e) => { const v = Number(e.target.value); if (v !== g.stock_min) void save({ stock_min: v }); }} className={`${NUM} min-h-9 w-16 text-base`} /></label>
      </div>}
      {weight && <p aria-label={`Scorta ${g.name}`} className="rounded-lg bg-muted px-3 py-2 text-2xl font-bold">⚖️ {gramsLabel(g.stock_qty)}{g.stock_pack_grams > 0 && <span className="block text-base font-normal text-muted-foreground">circa {packsLeft(g.stock_qty, g.stock_pack_grams).toLocaleString("it-IT")} confezioni</span>}</p>}
      {g.stock_mode === "vista" && <div className="grid grid-cols-3 gap-1">
        {([["ok", "🟢 Disponibile", "border-success bg-success text-success-foreground"], ["low", "🟡 Sta finendo", WARN], ["out", "🔴 Finito", "border-destructive bg-destructive text-destructive-foreground"]] as const).map(([v, l, c]) =>
          <button key={v} aria-pressed={g.stock_state === v} onClick={() => save({ stock_state: v })} className={`${BTN} px-1 text-sm ${g.stock_state === v ? c : OFF}`}>{l}</button>)}
      </div>}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-2">
        <button aria-pressed={g.frozen} onClick={() => save({ frozen: !g.frozen })} className={`${BT} ${g.frozen ? ON : OFF}`}>❄️ {g.frozen ? "Gelo" : "Fresco"}</button>
        <label className="grid min-w-0 gap-0.5 text-xs font-semibold text-muted-foreground">Sposta in un'altra categoria
          <select aria-label={`Categoria ${g.name}`} value={g.group || ""} onChange={(e) => { let v = e.target.value; if (v === "__new") { v = (prompt("Nome della nuova categoria") || "").trim(); if (!v) return; } if (v !== (g.group || "")) void moveTo(v); }} className={`${FIELD} min-h-11 min-w-0 px-2 text-base font-bold`}>
            <option value="">📂 Altro</option>
            {groupsAll.map((x) => <option key={x} value={x}>📂 {x}</option>)}
            <option value="__new">＋ Nuova categoria…</option>
          </select>
        </label>
      </div>
      <div className="grid gap-1">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <label htmlFor={`exp-${g.id}`} className="text-sm font-semibold text-muted-foreground">⏰ Scadenza</label>
          <input id={`exp-${g.id}`} type="date" aria-label={`Scadenza ${g.name}`} value={expiry} onChange={(e) => putExpiry(e.target.value)} className={`${FIELD} min-h-11 min-w-0 px-2 text-base font-bold`} />
          {g.expiry_date ? <button aria-label={`Togli scadenza ${g.name}`} onClick={() => putExpiry("")} className={`${BTN} ${OFF} w-11 px-0 text-base`}>✕</button> : <span className="w-11" />}
        </div>
        {g.expiry_date && <p role="status" className={`rounded-lg px-3 py-1.5 text-base font-bold ${alert === "danger" ? "bg-destructive text-destructive-foreground" : alert === "warning" ? "bg-(--pay-later-bg) text-(--pay-later-ink)" : "bg-muted text-foreground"}`}>{alert && "⚠️ "}{expiryLabel(g.expiry_date, today)}</p>}
      </div>
      <div className="flex flex-wrap gap-2 border-t pt-3">
        {counted && <button aria-expanded={useOpen} onClick={() => setUseOpen((o) => !o)} className={`${BTN} flex-1 basis-32 px-3 text-sm ${auto ? ON : OFF}`}>{weight ? "⚖️ Carico e scalo" : "🔄 Scalo automatico"}{auto ? ` (${auto})` : ""} {useOpen ? "▲" : "▼"}</button>}
        <button aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${BTN} flex-1 basis-24 px-3 text-sm ${OFF}`}>Allergeni {open ? "▲" : "▼"}</button>
        <button aria-label={`Elimina ${g.name}`} onClick={remove} className={`${BTN} flex-1 basis-24 px-3 text-sm ${OFF} text-destructive`}>🗑️ Elimina</button>
      </div>
    </div>
    {wide && <div className="grid gap-3">
    {useOpen && counted && <div className="space-y-3 rounded-xl bg-muted p-3">
      {weight && <div className="space-y-3 rounded-lg bg-card p-3">
        <p className="text-lg font-bold">Carico a confezioni</p>
        <div className="flex flex-wrap items-end gap-3 text-base">
          <label className="grid gap-1">Confezioni <input type="number" min="0" step="1" inputMode="decimal" aria-label={`Confezioni ${g.name}`} value={packs} onChange={(e) => setPacks(e.target.value)} className={kgField} /></label>
          <span className="pb-2 text-2xl font-bold">×</span>
          <label className="grid gap-1">Peso di una confezione (kg) <input type="number" min="0" step="0.1" inputMode="decimal" aria-label={`Peso confezione ${g.name}`} key={`p${g.stock_pack_grams}`} defaultValue={g.stock_pack_grams ? gramsToKg(g.stock_pack_grams) : ""} onBlur={(e) => saveKg("stock_pack_grams", e.target.value, g.stock_pack_grams)} className={kgField} /></label>
          <span className="pb-2 text-2xl font-bold">= {gramsLabel(load)}</span>
          <button disabled={!load} onClick={() => { void save({ stock_qty: load }); setPacks(""); }} className={`${BT} ${ON}`}>Imposta come scorta</button>
          <button disabled={!load} onClick={() => { void save({ stock_qty: g.stock_qty + load }); setPacks(""); }} className={`${BT} ${OFF}`}>＋ Aggiungi alla scorta</button>
        </div>
        {!g.stock_pack_grams && <p className="text-sm text-muted-foreground">Scrivi quanto pesa una confezione: resta memorizzato e lo cambi quando cambia il formato.</p>}
        <div className="flex flex-wrap items-end gap-3 text-base">
          <label className="grid gap-1">Scorta attuale (kg) <input type="number" min="0" step="0.1" inputMode="decimal" aria-label={`Scorta in kg ${g.name}`} key={`q${g.stock_qty}`} defaultValue={gramsToKg(g.stock_qty)} onBlur={(e) => saveKg("stock_qty", e.target.value, g.stock_qty)} className={kgField} /></label>
          <label className="grid gap-1">Avvisami sotto (kg) <input type="number" min="0" step="0.1" inputMode="decimal" aria-label={`Soglia in kg ${g.name}`} key={`m${g.stock_min}`} defaultValue={gramsToKg(g.stock_min)} onBlur={(e) => saveKg("stock_min", e.target.value, g.stock_min)} className={kgField} /></label>
        </div>
      </div>}
      <p className="text-base text-muted-foreground">{weight ? "Quanti grammi toglie dalla scorta ogni vendita del piatto (0 = non scala)." : "Quanti pezzi toglie dal conteggio ogni vendita del piatto (0 = non scala)."}</p>
      {dishes.length > 0 && <ul className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,21rem),1fr))]">{dishes.map((d) => <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-card px-3 py-2">
        <span className="truncate text-lg font-bold" title={d.name}>{d.name}</span>
        <span className="flex shrink-0 items-center gap-2">
          {weight
            ? <DishGrams key={d.qty} d={d} setUse={setUse} />
            : <>
              <button aria-label={`Meno ${d.name}`} disabled={d.qty <= 0} onClick={() => void setUse(d.id, d.qty - 1)} className={STEP}>−</button>
              <span aria-label={`Pezzi a vendita ${d.name}`} className="w-8 text-center text-2xl font-bold">{d.qty}</span>
              <button aria-label={`Più ${d.name}`} disabled={d.qty >= STOCK_USE_MAX} onClick={() => void setUse(d.id, d.qty + 1)} className={STEP}>+</button>
            </>}
        </span>
      </li>)}</ul>}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-card px-3 py-2">
        <span className="min-w-0"><span className="block text-lg font-bold">➕ Aggiunto come extra</span><span className="block text-sm text-muted-foreground">Vale per ogni piatto a cui il cliente lo aggiunge e per i «Crea il tuo» (0 = non scala).</span></span>
        <span className="flex shrink-0 items-center gap-2">
          {weight
            ? <DishGrams key={g.stock_extra_qty} d={{ id: g.id, name: `${g.name} come extra`, qty: g.stock_extra_qty }} setUse={(_, qty) => save({ stock_extra_qty: qty })} />
            : <>
              <button aria-label={`Meno ${g.name} come extra`} disabled={g.stock_extra_qty <= 0} onClick={() => void save({ stock_extra_qty: g.stock_extra_qty - 1 })} className={STEP}>−</button>
              <span aria-label={`Pezzi ${g.name} come extra`} className="w-8 text-center text-2xl font-bold">{g.stock_extra_qty}</span>
              <button aria-label={`Più ${g.name} come extra`} disabled={g.stock_extra_qty >= STOCK_USE_MAX} onClick={() => void save({ stock_extra_qty: g.stock_extra_qty + 1 })} className={STEP}>+</button>
            </>}
        </span>
      </div>
      {others.length > 0 && <select aria-label={`Aggiungi un piatto a ${g.name}`} value="" onChange={(e) => { if (e.target.value) void setUse(e.target.value, weight ? 100 : 1); }} className={`${FIELD} min-h-11 w-full px-3 text-base font-bold`}>
        <option value="">＋ Aggiungi un altro piatto (anche Deliveroo e Just Eat)…</option>
        {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>}
    </div>}
    {open && <div className="flex flex-wrap gap-2 rounded-xl bg-muted p-3">{ALLERGENS.map((a) => { const on = g.allergens.includes(a.id); return <button key={a.id} aria-pressed={on} onClick={() => toggleA(a.id)} className={`${CHIP} ${on ? ON : OFF}`}>{on ? "✓ " : ""}{a.icon} {a.IT}</button>; })}</div>}
    </div>}
    </div>
  </li>;
}

/** Grammi tolti a ogni vendita: + e − partono da quello che è scritto nel campo, anche se non ancora salvato. */
function DishGrams({ d, setUse }: { d: Dish; setUse: (productId: string, qty: number) => Promise<void> }) {
  const [text, setText] = useState(String(d.qty));
  const typed = Math.round(Number(text));
  const now = Number.isFinite(typed) && typed >= 0 ? Math.min(STOCK_USE_MAX, typed) : d.qty;
  const put = (v: number) => { const next = Math.max(0, Math.min(STOCK_USE_MAX, v)); setText(String(next)); if (next !== d.qty) void setUse(d.id, next); };
  return <>
    <button aria-label={`Meno ${d.name}`} disabled={now <= 0} onClick={() => put(now - 10)} className={STEP}>−</button>
    <input type="number" min="0" step="1" inputMode="numeric" aria-label={`Grammi a vendita ${d.name}`} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => put(now)} className={`${NUM} min-h-11 w-20 text-xl`} />
    <span className="text-base">g</span>
    <button aria-label={`Più ${d.name}`} disabled={now >= STOCK_USE_MAX} onClick={() => put(now + 10)} className={STEP}>+</button>
  </>;
}
