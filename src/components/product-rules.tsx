import { CashKeypadField } from "./cash-keypad";
import { MenuDeleteButton } from "./menu-delete-button";
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { menuQueryOptions } from "@/lib/menu";
import { bannerQueryOptions } from "@/components/display-banner";
import { cleanFilters, dishMatches } from "@/lib/food-filters";
import { setProductTags, setProductRecipe, setProductRules, type MenuProduct } from "@/lib/menu.functions";
import { EditOption } from "@/components/edit-option";
import type { ChoiceGroup, Suggest } from "@/lib/options";
import { FIXED_TAG } from "@/lib/food-filters";

const fmt = (n: number) => n.toFixed(2).replace(".", ",");
const num = (s: string) => Number(s.replace(",", "."));
const box = "rounded-xl bg-muted px-3 py-2 text-xl outline-none";
const btn = "tap rounded-xl px-4 py-2 text-xl font-bold";

// Limite extra, scelte obbligatorie, menu combinato e prodotto suggerito di un piatto.
export function ProductRules({ p }: { p: MenuProduct }) {
  const qc = useQueryClient();
  const { data: menu } = useSuspenseQuery(menuQueryOptions);
  const save = useServerFn(setProductRules);
  const [busy, setBusy] = useState(false);
  const run = async (patch: Partial<{ maxExtras: number; groups: ChoiceGroup[]; combo: string[]; comboPrice: number | null; suggest: Suggest }>, msg = "Salvato") => {
    setBusy(true);
    try {
      await save({ data: { id: p.id, ...patch } });
      await qc.invalidateQueries({ queryKey: ["menu"] });
      toast.success(msg);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  };
  const shared = menu.categories.find(c => c.id === p.category_id)?.choice_groups ?? [];
  const groups = p.choice_groups;
  const setGroups = (g: ChoiceGroup[]) => run({ groups: g });
  const [gName, setGName] = useState("");
  const [sPrice, setSPrice] = useState(p.suggest.price === null ? "" : fmt(p.suggest.price));
  const [sMin, setSMin] = useState(fmt(p.suggest.min));
  const [chOpen, setChOpen] = useState(false);
  const chSummary = groups.length ? groups.map((g) => `${g.name}: ${g.options.map((o) => o.name).join(", ") || "—"}`).join(" · ") : "Nessuna scelta impostata";

  return (
    <div className={`grid w-full gap-6 rounded-2xl bg-background/40 p-4 ${busy ? "opacity-60" : ""}`}>
      <TagsEditor p={p} />
      <RecipeEditor p={p} />
      <FixedSwitch p={p} />
      <Drawer title="➕ Quanti extra può aggiungere il cliente" summary={p.max_extras === 0 ? "Senza limite" : `Max ${p.max_extras}`}>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <button key={n} disabled={busy} onClick={() => run({ maxExtras: n })} className={`${btn} ${p.max_extras === n ? "bg-accent text-accent-foreground" : "bg-secondary"}`}>{n === 0 ? "Senza limite" : `Max ${n}`}</button>
          ))}
        </div>
      </Drawer>

      <section>
        <button type="button" onClick={() => setChOpen((o) => !o)} aria-expanded={chOpen} className="tap w-full rounded-xl bg-secondary px-4 py-3 text-left text-xl font-bold">📋 Scelte del cliente <span className="font-normal text-muted-foreground">({chSummary})</span> {chOpen ? "▲" : "▼"}</button>
        {chOpen && <div className="mt-3">
        <h3 className="mb-1 text-2xl font-bold">Scelte del cliente (es. salse, condimenti)</h3>
        {shared.length > 0 && <p className="mb-3 rounded-lg bg-secondary p-3 text-lg">Scelte condivise della categoria: {shared.map(g => g.name).join(", ")}. Si modificano nella categoria; sui gruppi con lo stesso nome prevale la categoria.</p>}
        <p className="mb-3 text-lg text-muted-foreground">Con «minimo» 1 o più la scelta è obbligatoria: il totem non aggiunge il piatto finché il cliente non sceglie.</p>
        <div className="grid gap-3">
          {groups.map((g, gi) => (
            <GroupEditor key={g.name + gi} g={g} disabled={busy} menu={menu}
              onChange={(ng) => setGroups(groups.map((x, i) => (i === gi ? ng : x)))}
              onDelete={() => setGroups(groups.filter((_, i) => i !== gi))} />
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <input value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Nome gruppo, es. Salsa" className={`${box} min-w-0 flex-1`} />
          <button disabled={busy || !gName.trim() || groups.some((g) => g.name === gName.trim())} onClick={() => { setGroups([...groups, { name: gName.trim(), min: 1, max: 1, options: [] }]); setGName(""); }} className={`${btn} bg-primary text-primary-foreground disabled:opacity-40`}>+ Nuovo gruppo</button>
        </div>
        <select disabled={busy} value="" onChange={(e) => {
          const [pi, gi] = e.target.value.split(":").map(Number);
          const src = menu.products.filter((x) => x.id !== p.id && x.choice_groups.length)[pi ?? -1]?.choice_groups[gi ?? -1];
          if (!src) return;
          if (groups.some((g) => g.name === src.name)) { toast.error(`C'è già un gruppo «${src.name}»`); return; }
          void run({ groups: [...groups, structuredClone(src)] }, `Gruppo «${src.name}» copiato`);
        }} className={`${box} mt-3 w-full`}>
          <option value="">📥 Copia un gruppo da un altro piatto…</option>
          {menu.products.filter((x) => x.id !== p.id && x.choice_groups.length).map((x, pi) => (
            <optgroup key={x.id} label={x.name}>
              {x.choice_groups.map((g, gi) => <option key={gi} value={`${pi}:${gi}`}>{x.name} → {g.name} ({g.options.length})</option>)}
            </optgroup>
          ))}
        </select>
        <div className="mt-3 flex justify-end"><button type="button" onClick={() => setChOpen(false)} className={`${btn} bg-secondary`}>▲ Chiudi scelte</button></div>
        </div>}
      </section>

      <p className="text-lg text-muted-foreground">🍱 Il menu di questo piatto (scelte dalle categorie, prezzo, nome) si imposta nella sezione «🍱 Menu offerta» più in basso.</p>

      <Drawer title="💡 Suggerisci prima di chiudere l'ordine" summary={p.suggest.on ? `Suggerito${p.suggest.price === null ? "" : p.suggest.price === 0 ? " · omaggio" : ` · € ${fmt(p.suggest.price)}`}` : "Non suggerito"}>
        <p className="mb-3 text-lg text-muted-foreground">Compare al cliente quando va al carrello, se non l'ha già preso. Prezzo offerta 0 = omaggio; vuoto = prezzo normale. Spesa minima 0 = offerta sempre valida.</p>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy} role="switch" aria-checked={p.suggest.on} onClick={() => run({ suggest: { ...p.suggest, on: !p.suggest.on } })} className={`${btn} ${p.suggest.on ? "bg-accent text-accent-foreground" : "bg-secondary"}`}>{p.suggest.on ? "💡 Suggerito" : "Non suggerito"}</button>
          <label className="flex items-center gap-2 text-xl">Prezzo offerta €<input value={sPrice} inputMode="decimal" onChange={(e) => setSPrice(e.target.value)} placeholder="—" className={`${box} w-24 text-center`} /></label>
          <label className="flex items-center gap-2 text-xl">se spende almeno €<input value={sMin} inputMode="decimal" onChange={(e) => setSMin(e.target.value)} className={`${box} w-24 text-center`} /></label>
          <button disabled={busy} onClick={() => {
            const price = sPrice.trim() === "" ? null : num(sPrice);
            const min = num(sMin || "0");
            if ((price !== null && !(price >= 0)) || !(min >= 0)) { toast.error("Controlla i prezzi"); return; }
            void run({ suggest: { on: p.suggest.on, price, min } }, "Offerta salvata");
          }} className={`${btn} bg-primary text-primary-foreground`}>Salva offerta</button>
        </div>
      </Drawer>
    </div>
  );
}

export function GroupEditor({ g, disabled, menu, onChange, onDelete, keypad = false, safeDelete = false }: { g: ChoiceGroup; disabled: boolean; keypad?: boolean; safeDelete?: boolean; menu: { categories: { id: string; name: string }[]; products: { id: string; name: string; category_id: string }[] }; onChange: (g: ChoiceGroup) => void; onDelete: () => void }) {
  const addNames = (names: string[]) => {
    const fresh = names.filter((v) => !g.options.some((o) => o.name === v)).map((v) => ({ name: v.slice(0, 40), price: 0 }));
    const options = [...g.options, ...fresh].slice(0, 20);
    if (!fresh.length) { toast.error("Già presente"); return; }
    onChange({ ...g, options });
  };
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const n = g.options.length;
  const add = () => {
    const v = name.trim();
    const pr = price.trim() ? num(price) : 0;
    if (!v || !(pr >= 0) || g.options.some((o) => o.name === v)) { toast.error("Scrivi un nome nuovo e un prezzo valido"); return; }
    onChange({ ...g, options: [...g.options, { name: v, price: Math.round(pr * 100) / 100 }] });
    setName(""); setPrice("");
  };
  const step = (k: "min" | "max", d: number) => {
    const next = { ...g, [k]: Math.max(k === "max" ? 1 : 0, g[k] + d) };
    if (next.min > next.max) k === "min" ? (next.max = next.min) : (next.min = next.max);
    if (next.max > Math.max(1, n)) return;
    onChange(next);
  };
  return (
    <div className="min-w-0 rounded-xl bg-card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <strong className="min-w-0 break-words text-2xl">{g.name}</strong>
        <span className={`rounded-full px-3 py-1 text-base font-bold ${g.min > 0 ? "bg-destructive text-destructive-foreground" : "bg-secondary"}`}>{g.min > 0 ? "Obbligatoria" : "Facoltativa"}</span>
        <span className="flex items-center gap-1 text-xl">minimo <button disabled={disabled} onClick={() => step("min", -1)} className={`${btn} bg-secondary`}>−</button><b className="w-6 text-center">{g.min}</b><button disabled={disabled} onClick={() => step("min", 1)} className={`${btn} bg-secondary`}>+</button></span>
        <span className="flex items-center gap-1 text-xl">massimo <button disabled={disabled} onClick={() => step("max", -1)} className={`${btn} bg-secondary`}>−</button><b className="w-6 text-center">{g.max}</b><button disabled={disabled} onClick={() => step("max", 1)} className={`${btn} bg-secondary`}>+</button></span>
        {safeDelete ? <MenuDeleteButton small name={g.name} kind="gruppo" onConfirm={async () => { onDelete(); }} /> : <button disabled={disabled} onClick={() => confirm(`Eliminare il gruppo «${g.name}»?`) && onDelete()} className={`${btn} ml-auto bg-destructive text-destructive-foreground`}>Elimina gruppo</button>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {g.options.map((o, oi) => (
          <EditOption key={o.name} name={o.name} price={o.price} showZero={false} disabled={disabled} taken={g.options.map((x) => x.name)}
            onSave={(name, price) => onChange({ ...g, options: g.options.map((x, j) => (j === oi ? { ...x, name, price } : x)) })}
            onRemove={() => { const options = g.options.filter((x) => x.name !== o.name); onChange({ ...g, options, max: Math.min(g.max, Math.max(1, options.length)), min: Math.min(g.min, Math.max(1, options.length)) }); }} />
        ))}
        {!n && <span className="text-lg text-muted-foreground">Aggiungi le opzioni qui sotto</span>}
      </div>
      <div className={`mt-2 flex min-w-0 gap-2 ${keypad ? "flex-wrap" : ""}`}>
        <input value={name} list="ing-lib" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="es. Ketchup" className={`${box} min-w-0 flex-1 ${keypad ? "basis-full sm:basis-0" : ""}`} />
        {keypad ? <CashKeypadField label={`Prezzo nuova opzione ${g.name}`} value={price ? num(price) : 0} onChange={n => setPrice(fmt(n))} className="cash-keyfield-inline" /> : <input value={price} inputMode="decimal" onChange={(e) => setPrice(e.target.value)} placeholder="€ 0" className={`${box} w-24 text-center`} />}
        <button disabled={disabled} onClick={add} className={`${btn} bg-primary text-primary-foreground`}>+ Opzione</button>
      </div>
      <div className="mt-2 flex min-w-0 flex-wrap gap-2">
        <select disabled={disabled} value="" onChange={(e) => e.target.value && addNames([e.target.value])} className={`${box} w-0 min-w-0 flex-1`}>
          <option value="">🍱 Aggiungi un articolo del menu…</option>
          {menu.categories.map((c) => (
            <optgroup key={c.id} label={c.name}>
              {menu.products.filter((x) => x.category_id === c.id).map((x) => <option key={x.id} value={x.name}>{x.name}</option>)}
            </optgroup>
          ))}
        </select>
        <select disabled={disabled} value="" onChange={(e) => e.target.value && addNames(menu.products.filter((x) => x.category_id === e.target.value).map((x) => x.name))} className={`${box} w-0 min-w-0 flex-1`}>
          <option value="">📂 Aggiungi tutta una categoria…</option>
          {menu.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
    </div>
  );
}

// Cassetto richiudibile con riepilogo sulla riga chiusa.
function Drawer({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="tap w-full rounded-xl bg-secondary px-4 py-3 text-left text-xl font-bold">{title} <span className="font-normal text-muted-foreground">({summary})</span> {open ? "▲" : "▼"}</button>
      {open && <div className="mt-3">{children}<div className="mt-3 flex justify-end"><button type="button" onClick={() => setOpen(false)} className={`${btn} bg-secondary`}>▲ Chiudi</button></div></div>}
    </section>
  );
}

// Piatto già pronto: il cliente non può togliere ingredienti (es. lasagne).
function FixedSwitch({ p }: { p: MenuProduct }) {
  const qc = useQueryClient();
  const save = useServerFn(setProductTags);
  const fixed = p.food_tags.includes(FIXED_TAG);
  const toggle = async () => {
    const tags = fixed ? p.food_tags.filter((t) => t !== FIXED_TAG) : [...p.food_tags, FIXED_TAG];
    try { await save({ data: { id: p.id, tags } }); await qc.invalidateQueries({ queryKey: ["menu"] }); toast.success("Salvato"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Errore"); }
  };
  return (
    <section className="flex flex-wrap items-center gap-3">
      <span className="text-xl font-bold">✂️ Il cliente può togliere ingredienti:</span>
      <button role="switch" aria-checked={!fixed} onClick={() => void toggle()} className={`${btn} ${fixed ? "bg-destructive text-destructive-foreground" : "bg-accent text-accent-foreground"}`}>{fixed ? "No, piatto già pronto" : "Sì"}</button>
    </section>
  );
}

// Scheda ingredienti mostrata in cucina quando si tocca il piatto.
function RecipeEditor({ p }: { p: MenuProduct }) {
  const qc = useQueryClient();
  const save = useServerFn(setProductRecipe);
  const [text, setText] = useState(p.recipe);
  const run = async (on: boolean, recipe: string) => {
    try { await save({ data: { id: p.id, on, recipe } }); await qc.invalidateQueries({ queryKey: ["menu"] }); toast.success("Salvato"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Errore"); }
  };
  return (
    <Drawer title="👨‍🍳 Ingredienti di preparazione in cucina" summary={`${p.recipe_on ? "Acceso" : "Spento"}${p.recipe.trim() ? " · con note" : ""}`}>
      <p className="mb-3 text-lg text-muted-foreground">Se è acceso, in cucina toccando il piatto si apre il riquadro con ingredienti, modifiche del cliente e queste note.</p>
      <button onClick={() => run(!p.recipe_on, text)} className={`${btn} mb-3 ${p.recipe_on ? "bg-accent text-accent-foreground" : "bg-secondary"}`}>{p.recipe_on ? "Acceso" : "Spento"}</button>
      <textarea value={text} maxLength={1000} rows={4} onChange={(e) => setText(e.target.value)} placeholder="Es. pane tostato, 180 g di carne, cheddar, insalata, pomodoro…" className={`${box} block w-full`} />
      <button onClick={() => run(p.recipe_on, text)} className={`${btn} mt-2 bg-primary text-primary-foreground`}>Salva note</button>
    </Drawer>
  );
}

// Etichette per i filtri del totem (Pollo, Halal, Senza glutine…).
function TagsEditor({ p }: { p: MenuProduct }) {
  const qc = useQueryClient();
  const save = useServerFn(setProductTags);
  const { data: banner } = useQuery(bannerQueryOptions);
  const list = cleanFilters(banner?.["food_filters"]);
  const toggle = async (id: string) => {
    // Ciclo: automatico → incluso → escluso → automatico
    const rest = p.food_tags.filter((t) => t !== id && t !== `!${id}`);
    const tags = p.food_tags.includes(id) ? [...rest, `!${id}`] : p.food_tags.includes(`!${id}`) ? rest : [...rest, id];
    try { await save({ data: { id: p.id, tags } }); await qc.invalidateQueries({ queryKey: ["menu"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Errore"); }
  };
  const [open, setOpen] = useState(false);
  const active = list.filter((f) => p.food_tags.includes(f.id) || p.food_tags.includes(`!${f.id}`)).map((f) => `${p.food_tags.includes(`!${f.id}`) ? "✕ " : ""}${f.emoji} ${f.label}`).join(", ") || "automatici";
  return (
    <section>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="tap w-full rounded-xl bg-secondary px-4 py-3 text-left text-xl font-bold">🔎 Filtri del totem <span className="font-normal text-muted-foreground">({active})</span> {open ? "▲" : "▼"}</button>
      {open && <div className="mt-3">
      <p className="mb-3 text-lg text-muted-foreground">Tocca un filtro per cambiarlo: grigio = automatico (segue gli ingredienti, «· auto» se riconosciuto), ✓ = incluso sempre, ✕ rosso = escluso anche se gli ingredienti lo farebbero entrare.</p>
      <div className="flex flex-wrap gap-2">
        {list.map((f) => {
          const on = p.food_tags.includes(f.id);
          const off = p.food_tags.includes(`!${f.id}`);
          const auto = !on && !off && dishMatches({ ...p, food_tags: [] }, f);
          return <button key={f.id} onClick={() => toggle(f.id)} className={`${btn} ${on ? "bg-accent text-accent-foreground" : off ? "bg-destructive text-destructive-foreground line-through" : "bg-secondary"}`}>{on ? "✓ " : off ? "✕ " : ""}{f.emoji} {f.label}{auto ? " · auto" : ""}</button>;
        })}
      </div>
      </div>}
    </section>
  );
}
