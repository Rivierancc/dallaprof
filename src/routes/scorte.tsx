import { useMemo, useState } from "react";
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

export const Route = createFileRoute("/scorte")({
  loader: () => kitchenStatus(),
  head: ({ matches }) => ({ meta: [
    { title: venuePageTitle("Scorte e allergeni", matches) }, { name: "description", content: "Ingredienti del menu: scorte, allergeni e prodotti surgelati." },
    { property: "og:title", content: venuePageTitle("Scorte e allergeni", matches) }, { property: "og:description", content: "Ingredienti del menu: scorte, allergeni e prodotti surgelati." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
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
    .filter((g) => !onlyLow || low(g));
  const allGroups = [...new Set(lib.map((g) => g.group).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const groups = [...new Set(list.map((g) => g.group || "Altro"))].sort((a, b) => a.localeCompare(b));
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

  return <main className="mx-auto min-h-screen max-w-6xl p-6">
    <header className="mb-4 flex flex-wrap items-center gap-3">
      <h1 className="mr-auto font-display text-6xl text-accent">📦 Scorte e allergeni</h1>
      <CashReturnLinks />
      <Link to="/menu" className={staffChipClass}>🍔 Gestione menu</Link>
      <Link to="/cerca-piatti" className={staffChipClass}>🔍 Cerca piatti</Link>
      <Link to="/cucina" className={staffChipClass}>🍳 Cucina</Link>
      <Link to="/admin" className={staffChipClass}>⚙️ Admin</Link>
    </header>
    {!flags.stock && <p className="mb-4 rounded-2xl bg-muted p-4 text-xl">La gestione scorte è spenta per questo locale: accendila in Admin → «Scorte, allergeni e prodotti gelo».</p>}
    <div className="mb-3 flex flex-wrap gap-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Cerca ingrediente" className="min-w-60 flex-1 rounded-xl bg-muted px-4 py-3 text-xl outline-none" />
      <button onClick={() => setOnlyLow((v) => !v)} className={`tap rounded-xl px-4 py-3 text-xl font-bold ${onlyLow ? "bg-destructive text-destructive-foreground" : "bg-secondary"}`}>⚠️ Da riordinare</button>
    </div>
    <div className="mb-6 flex flex-wrap gap-2">
      <button onClick={() => setOnly(null)} className={`tap rounded-full px-4 py-2 text-lg font-bold ${!only ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>Tutti</button>
      {ALLERGENS.map((a) => <button key={a.id} onClick={() => setOnly(only === a.id ? null : a.id)} className={`tap rounded-full px-4 py-2 text-lg font-bold ${only === a.id ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{a.icon} {a.IT}</button>)}
      <button onClick={() => setOnly(only === "gelo" ? null : "gelo")} className={`tap rounded-full px-4 py-2 text-lg font-bold ${only === "gelo" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>❄️ Gelo</button>
    </div>
    {groups.map((grp) => <section key={grp} className="mb-8">
      <h2 className="mb-3 font-display text-4xl text-muted-foreground">{grp}</h2>
      <ul className="space-y-3">{list.filter((g) => (g.group || "Altro") === grp).map((g) => <Row key={g.id} groupsAll={allGroups} g={g} low={low(g)} used={dishesOf(g).map((d) => d.name)} dishes={dishesOf(g)} products={choices} setUse={(id, qty) => setUse(g, id, qty)} save={(d) => save(g, d)} remove={() => remove(g)} />)}</ul>
    </section>)}
    {!list.length && <p className="text-xl text-muted-foreground">Nessun ingrediente trovato.</p>}
    {missing.length > 0 && !only && !q && <section className="mt-10 rounded-2xl bg-card p-4">
      <h2 className="font-display text-4xl">Ingredienti dei piatti non ancora in archivio</h2>
      <p className="mb-3 text-lg text-muted-foreground">Aggiungili per segnare allergeni, gelo e scorte.</p>
      <div className="flex flex-wrap gap-2">{missing.map((n) => <button key={n} onClick={async () => { try { await saveIngredient({ data: { name: n, kind: "salato", price: 0 } }); await refresh(); toast.success(`${n} aggiunto`); } catch (e) { err(e); } }} className="tap rounded-full bg-secondary px-4 py-2 text-lg font-bold">+ {n}</button>)}</div>
    </section>}
  </main>;
}

type Info = Omit<Parameters<typeof saveIngredientInfo>[0]["data"], "id">;
type Dish = { id: string; name: string; qty: number };
const MODES = [["pezzi", "A pezzi"], ["peso", "A peso"], ["vista", "A vista"]] as const;
function Row({ g, low, used, save, groupsAll, remove, dishes, products, setUse }: { dishes: Dish[]; products: { id: string; name: string }[]; setUse: (productId: string, qty: number) => Promise<void>; remove: () => void; groupsAll: string[]; g: MenuIngredient; low: boolean; used: string[]; save: (d: Info) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [useOpen, setUseOpen] = useState(false);
  const [packs, setPacks] = useState("");
  const auto = dishes.filter((d) => d.qty > 0).length + (g.stock_extra_qty > 0 ? 1 : 0);
  const weight = g.stock_mode === "peso";
  const counted = g.stock_mode !== "vista";
  const load = packLoad(Number(packs.replace(",", ".")), g.stock_pack_grams);
  const others = useOpen ? products.filter((p) => !dishes.some((d) => d.id === p.id)).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const toggleA = (id: string) => save({ allergens: g.allergens.includes(id) ? g.allergens.filter((x) => x !== id) : [...g.allergens, id] });
  const saveKg = (field: "stock_qty" | "stock_min" | "stock_pack_grams", text: string, now: number) => { const v = kgToGrams(text); if (v !== null && v !== now) void save({ [field]: v }); };
  const btn = "tap rounded-xl px-4 py-2 text-lg font-bold";
  const kgField = "w-24 rounded-xl bg-card px-2 py-2 text-center text-2xl font-bold";
  return <li className={`rounded-2xl p-4 ${low ? "border-2 border-destructive bg-card" : "bg-card"} ${g.available ? "" : "opacity-60"}`}>
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-48 flex-1">
        <p className="text-2xl font-bold">{g.frozen && <span title="Gelo / surgelato">❄️ </span>}{g.name}</p>
        <div className="mt-1 flex flex-wrap gap-1">{ALLERGENS.filter((a) => g.allergens.includes(a.id)).map((a) => <span key={a.id} className="rounded-full bg-accent px-3 py-0.5 text-base font-bold text-accent-foreground">{a.icon} {a.IT}</span>)}</div>
        {used.length > 0 && <p className="mt-1 text-base text-muted-foreground">Usato in: {used.join(", ")}</p>}
      </div>
      <div className="flex rounded-xl bg-muted p-1">
        {MODES.map(([v, l]) => <button key={v} aria-pressed={g.stock_mode === v} onClick={() => { if (g.stock_mode !== v) void save({ stock_mode: v }); }} className={`${btn} ${g.stock_mode === v ? "bg-primary text-primary-foreground" : ""}`}>{l}</button>)}
      </div>
      {g.stock_mode === "pezzi" && <div className="flex items-center gap-2">
        <button onClick={() => save({ stock_qty: g.stock_qty - 1 })} className={`${btn} bg-secondary text-2xl`}>−</button>
        <input aria-label={`Pezzi ${g.name}`} key={g.stock_qty} defaultValue={g.stock_qty} inputMode="numeric" onBlur={(e) => { const v = Number(e.target.value); if (v !== g.stock_qty) void save({ stock_qty: v }); }} className="w-20 rounded-xl bg-muted px-2 py-2 text-center text-2xl font-bold" />
        <button onClick={() => save({ stock_qty: g.stock_qty + 1 })} className={`${btn} bg-secondary text-2xl`}>+</button>
        <label className="text-base">min <input aria-label={`Soglia ${g.name}`} key={`m${g.stock_min}`} defaultValue={g.stock_min} inputMode="numeric" onBlur={(e) => { const v = Number(e.target.value); if (v !== g.stock_min) void save({ stock_min: v }); }} className="w-14 rounded-lg bg-muted px-1 py-1 text-center text-lg" /></label>
      </div>}
      {weight && <p aria-label={`Scorta ${g.name}`} className="rounded-xl bg-muted px-4 py-2 text-2xl font-bold">⚖️ {gramsLabel(g.stock_qty)}{g.stock_pack_grams > 0 && <span className="text-lg font-normal text-muted-foreground"> · circa {packsLeft(g.stock_qty, g.stock_pack_grams).toLocaleString("it-IT")} confezioni</span>}</p>}
      {g.stock_mode === "vista" && <div className="flex gap-1">
        {([["ok", "🟢 Disponibile", "bg-success text-success-foreground"], ["low", "🟡 Sta finendo", "bg-accent text-accent-foreground"], ["out", "🔴 Finito", "bg-destructive text-destructive-foreground"]] as const).map(([v, l, c]) =>
          <button key={v} onClick={() => save({ stock_state: v })} className={`${btn} ${g.stock_state === v ? c : "bg-secondary"}`}>{l}</button>)}
      </div>}
      <button onClick={() => save({ frozen: !g.frozen })} className={`${btn} ${g.frozen ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>❄️ {g.frozen ? "Gelo" : "Fresco"}</button>
      <select aria-label={`Categoria ${g.name}`} value={g.group || ""} onChange={(e) => { let v = e.target.value; if (v === "__new") { v = (prompt("Nome della nuova categoria") || "").trim(); if (!v) return; } void save({ group: v }); }} className="rounded-xl bg-secondary px-3 py-2 text-lg font-bold">
        <option value="">📂 Altro</option>
        {groupsAll.map((x) => <option key={x} value={x}>📂 {x}</option>)}
        <option value="__new">＋ Nuova categoria…</option>
      </select>
      {counted && <button aria-expanded={useOpen} onClick={() => setUseOpen((o) => !o)} className={`${btn} ${auto ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{weight ? "⚖️ Carico e scalo" : "🔄 Scalo automatico"}{auto ? ` (${auto})` : ""} {useOpen ? "▲" : "▼"}</button>}
      <button onClick={() => setOpen((o) => !o)} className={`${btn} bg-secondary`}>Allergeni {open ? "▲" : "▼"}</button>
      <button aria-label={`Elimina ${g.name}`} onClick={remove} className={`${btn} bg-secondary`}>🗑️ Elimina</button>
    </div>
    {useOpen && counted && <div className="mt-3 space-y-3 rounded-2xl bg-muted p-3">
      {weight && <div className="space-y-3 rounded-xl bg-card p-3">
        <p className="text-xl font-bold">Carico a confezioni</p>
        <div className="flex flex-wrap items-end gap-3 text-lg">
          <label className="grid gap-1">Confezioni <input type="number" min="0" step="1" inputMode="decimal" aria-label={`Confezioni ${g.name}`} value={packs} onChange={(e) => setPacks(e.target.value)} className={`${kgField} bg-muted`} /></label>
          <span className="pb-2 text-2xl font-bold">×</span>
          <label className="grid gap-1">Peso di una confezione (kg) <input type="number" min="0" step="0.1" inputMode="decimal" aria-label={`Peso confezione ${g.name}`} key={`p${g.stock_pack_grams}`} defaultValue={g.stock_pack_grams ? gramsToKg(g.stock_pack_grams) : ""} onBlur={(e) => saveKg("stock_pack_grams", e.target.value, g.stock_pack_grams)} className={`${kgField} bg-muted`} /></label>
          <span className="pb-2 text-2xl font-bold">= {gramsLabel(load)}</span>
          <button disabled={!load} onClick={() => { void save({ stock_qty: load }); setPacks(""); }} className={`${btn} bg-primary text-primary-foreground disabled:opacity-40`}>Imposta come scorta</button>
          <button disabled={!load} onClick={() => { void save({ stock_qty: g.stock_qty + load }); setPacks(""); }} className={`${btn} bg-secondary disabled:opacity-40`}>＋ Aggiungi alla scorta</button>
        </div>
        {!g.stock_pack_grams && <p className="text-base text-muted-foreground">Scrivi quanto pesa una confezione: resta memorizzato e lo cambi quando cambia il formato.</p>}
        <div className="flex flex-wrap items-end gap-3 text-lg">
          <label className="grid gap-1">Scorta attuale (kg) <input type="number" min="0" step="0.1" inputMode="decimal" aria-label={`Scorta in kg ${g.name}`} key={`q${g.stock_qty}`} defaultValue={gramsToKg(g.stock_qty)} onBlur={(e) => saveKg("stock_qty", e.target.value, g.stock_qty)} className={`${kgField} bg-muted`} /></label>
          <label className="grid gap-1">Avvisami sotto (kg) <input type="number" min="0" step="0.1" inputMode="decimal" aria-label={`Soglia in kg ${g.name}`} key={`m${g.stock_min}`} defaultValue={gramsToKg(g.stock_min)} onBlur={(e) => saveKg("stock_min", e.target.value, g.stock_min)} className={`${kgField} bg-muted`} /></label>
        </div>
      </div>}
      <p className="text-lg text-muted-foreground">{weight ? "Quanti grammi toglie dalla scorta ogni vendita del piatto (0 = non scala)." : "Quanti pezzi toglie dal conteggio ogni vendita del piatto (0 = non scala)."}</p>
      {dishes.length > 0 && <ul className="grid gap-2 sm:grid-cols-2">{dishes.map((d) => <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-card px-3 py-2">
        <span className="truncate text-xl font-bold">{d.name}</span>
        <span className="flex shrink-0 items-center gap-2">
          {weight
            ? <DishGrams key={d.qty} d={d} setUse={setUse} btn={btn} />
            : <>
              <button aria-label={`Meno ${d.name}`} disabled={d.qty <= 0} onClick={() => void setUse(d.id, d.qty - 1)} className={`${btn} bg-secondary text-2xl disabled:opacity-40`}>−</button>
              <span aria-label={`Pezzi a vendita ${d.name}`} className="w-8 text-center text-2xl font-bold">{d.qty}</span>
              <button aria-label={`Più ${d.name}`} disabled={d.qty >= STOCK_USE_MAX} onClick={() => void setUse(d.id, d.qty + 1)} className={`${btn} bg-secondary text-2xl disabled:opacity-40`}>+</button>
            </>}
        </span>
      </li>)}</ul>}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-card px-3 py-2">
        <span className="min-w-0"><span className="block text-xl font-bold">➕ Aggiunto come extra</span><span className="block text-base text-muted-foreground">Vale per ogni piatto a cui il cliente lo aggiunge e per i «Crea il tuo» (0 = non scala).</span></span>
        <span className="flex shrink-0 items-center gap-2">
          {weight
            ? <DishGrams key={g.stock_extra_qty} d={{ id: g.id, name: `${g.name} come extra`, qty: g.stock_extra_qty }} setUse={(_, qty) => save({ stock_extra_qty: qty })} btn={btn} />
            : <>
              <button aria-label={`Meno ${g.name} come extra`} disabled={g.stock_extra_qty <= 0} onClick={() => void save({ stock_extra_qty: g.stock_extra_qty - 1 })} className={`${btn} bg-secondary text-2xl disabled:opacity-40`}>−</button>
              <span aria-label={`Pezzi ${g.name} come extra`} className="w-8 text-center text-2xl font-bold">{g.stock_extra_qty}</span>
              <button aria-label={`Più ${g.name} come extra`} disabled={g.stock_extra_qty >= STOCK_USE_MAX} onClick={() => void save({ stock_extra_qty: g.stock_extra_qty + 1 })} className={`${btn} bg-secondary text-2xl disabled:opacity-40`}>+</button>
            </>}
        </span>
      </div>
      {others.length > 0 && <select aria-label={`Aggiungi un piatto a ${g.name}`} value="" onChange={(e) => { if (e.target.value) void setUse(e.target.value, weight ? 100 : 1); }} className="rounded-xl bg-card px-3 py-3 text-lg font-bold">
        <option value="">＋ Aggiungi un altro piatto (anche Deliveroo e Just Eat)…</option>
        {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>}
    </div>}
    {open && <div className="mt-3 flex flex-wrap gap-2">{ALLERGENS.map((a) => { const on = g.allergens.includes(a.id); return <button key={a.id} aria-pressed={on} onClick={() => toggleA(a.id)} className={`tap rounded-full px-4 py-2 text-lg font-bold ${on ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{on ? "✓ " : ""}{a.icon} {a.IT}</button>; })}</div>}
  </li>;
}

/** Grammi tolti a ogni vendita: + e − partono da quello che è scritto nel campo, anche se non ancora salvato. */
function DishGrams({ d, setUse, btn }: { d: Dish; setUse: (productId: string, qty: number) => Promise<void>; btn: string }) {
  const [text, setText] = useState(String(d.qty));
  const typed = Math.round(Number(text));
  const now = Number.isFinite(typed) && typed >= 0 ? Math.min(STOCK_USE_MAX, typed) : d.qty;
  const put = (v: number) => { const next = Math.max(0, Math.min(STOCK_USE_MAX, v)); setText(String(next)); if (next !== d.qty) void setUse(d.id, next); };
  return <>
    <button aria-label={`Meno ${d.name}`} disabled={now <= 0} onClick={() => put(now - 10)} className={`${btn} bg-secondary text-2xl disabled:opacity-40`}>−</button>
    <input type="number" min="0" step="1" inputMode="numeric" aria-label={`Grammi a vendita ${d.name}`} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => put(now)} className="w-20 rounded-xl bg-muted px-2 py-2 text-center text-2xl font-bold" />
    <span className="text-lg">g</span>
    <button aria-label={`Più ${d.name}`} disabled={now >= STOCK_USE_MAX} onClick={() => put(now + 10)} className={`${btn} bg-secondary text-2xl disabled:opacity-40`}>+</button>
  </>;
}
