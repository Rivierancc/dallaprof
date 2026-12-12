import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AlertTriangle, ArrowLeft, Check, ChevronDown, ChevronUp, FileDown, Plus, Printer, Share2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CashKeypadField } from '@/components/cash-keypad';
import { MenuDeleteButton } from '@/components/menu-delete-button';
import { menuQueryOptions } from '@/lib/menu';
import { blankRecipe, cookingLoss, finalWeight, formatEnergy, formatNutrient, ingredientList, NUTRIENT_KEYS, NUTRIENT_LABEL, nutritionPer, nutritionRecipeSchema, rawWeight, ZERO_NUTRIENTS, type NutritionIngredient, type NutritionRecipe } from '@/lib/nutrition';
import { findFood, mergeFoods, searchFoods, type ReferenceFood } from '@/lib/nutrition-foods';
import { canvasBlob, canvasPdfBlob, deliverLabel, drawLabel, LABEL_KINDS, labelFilename, type LabelKind } from '@/lib/nutrition-label';
import { nutritionRecipesQuery } from '@/lib/nutrition-query';
import { deleteNutritionRecipe, saveNutritionRecipe } from '@/lib/nutrition.functions';

const grams = (value: number) => `${value.toLocaleString('it-IT', { maximumFractionDigits: 1 })} g`;

export function BackOfficeNutrition() {
  const { data: recipes = [], isPending, error } = useQuery(nutritionRecipesQuery);
  const { data: menu } = useQuery(menuQueryOptions);
  const qc = useQueryClient();
  const save = useServerFn(saveNutritionRecipe);
  const remove = useServerFn(deleteNutritionRecipe);
  const [draft, setDraft] = useState<NutritionRecipe | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [fromMenu, setFromMenu] = useState('');

  // Archivio di partenza più i valori già corretti nelle ricette del locale.
  const foods = useMemo(() => mergeFoods(recipes.flatMap(recipe => recipe.ingredients.map(item => ({ name: item.name, allergen: item.allergen, per100: item.per100 })))), [recipes]);
  const archiveAllergen = (name: string) => (menu?.ingredients ?? []).some(item => item.name.toLocaleLowerCase('it') === name.toLocaleLowerCase('it') && item.allergens.length > 0);
  const ingredientFor = (name: string): NutritionIngredient => {
    const known = findFood(name, foods);
    return { name: known?.name ?? name, grams: 0, allergen: (known?.allergen ?? false) || archiveAllergen(name), per100: known ? { ...known.per100 } : { ...ZERO_NUTRIENTS } };
  };

  const submit = async () => {
    if (!draft) return;
    const parsed = nutritionRecipeSchema.safeParse(draft);
    if (!parsed.success) { setNotice(parsed.error.issues[0]?.message ?? 'Controlla i dati della ricetta.'); return; }
    setBusy(true); setNotice('');
    try {
      const { id } = await save({ data: draft });
      await qc.invalidateQueries({ queryKey: nutritionRecipesQuery.queryKey });
      setDraft({ ...draft, id });
      setNotice('Ricetta salvata.');
    } catch (err) { setNotice(err instanceof Error ? err.message : 'Salvataggio non riuscito.'); }
    finally { setBusy(false); }
  };

  if (draft) return <RecipeEditor draft={draft} setDraft={setDraft} foods={foods} ingredientFor={ingredientFor} busy={busy} notice={notice}
    onSave={() => void submit()}
    onBack={() => { setDraft(null); setNotice(''); }}
    onDelete={async () => {
      if (draft.id) { await remove({ data: { id: draft.id } }); await qc.invalidateQueries({ queryKey: nutritionRecipesQuery.queryKey }); }
      setDraft(null); setNotice('Ricetta eliminata.');
    }} />;

  const products = (menu?.products ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, 'it'));
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-2xl font-bold">Valori nutrizionali &amp; Etichette</h2>
        <p className="text-sm text-muted-foreground">Scrivi gli ingredienti di qualsiasi prodotto e ottieni i valori per 100 g e l’etichetta 40 × 30 mm.</p>
      </div>
      <Button onClick={() => { setDraft(blankRecipe()); setNotice(''); }}><Plus size={18} />Nuova ricetta</Button>
    </div>
    {notice && <p role="status" className="rounded-md border bg-card p-3">{notice}</p>}
    {error && <p role="alert" className="text-destructive">Ricette non disponibili. Riprova.</p>}
    {products.length > 0 && <div className="cash-bo-card flex flex-wrap items-center gap-3 bg-card">
      <label htmlFor="nutrition-from-menu" className="font-semibold">Parti da un piatto del menu</label>
      <select id="nutrition-from-menu" value={fromMenu} onChange={event => setFromMenu(event.target.value)} className="h-11 min-w-0 flex-1 rounded-md border bg-background px-3">
        <option value="">Scegli un piatto…</option>
        {products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
      </select>
      <Button variant="outline" disabled={!fromMenu} onClick={() => {
        const product = products.find(item => item.id === fromMenu);
        if (!product) return;
        setDraft({ ...blankRecipe(), name: product.name, ingredients: product.ingredients.map(ingredientFor) });
        setFromMenu(''); setNotice('');
      }}>Usa i suoi ingredienti</Button>
    </div>}
    {isPending ? <p>Caricamento…</p> : recipes.length === 0 ? <p className="py-8 text-muted-foreground">Nessuna ricetta salvata. Tocca «Nuova ricetta» per iniziare.</p> : <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {recipes.map(recipe => {
        const values = nutritionPer(recipe);
        return <li key={recipe.id}><button type="button" onClick={() => { setDraft(recipe); setNotice(''); }} className="grid aspect-square w-full min-w-0 grid-rows-[minmax(0,1fr)_auto_auto] gap-2 rounded-xl border bg-card p-3 text-left shadow-sm">
          <span className="line-clamp-3 min-w-0 break-words text-lg font-extrabold leading-tight">{recipe.name}</span>
          <span className="text-sm font-semibold">{values ? `${Math.round(values.kcal)} kcal / 100 g` : 'Pesi da inserire'}</span>
          <span className="text-xs text-muted-foreground">{recipe.ingredients.length} ingredienti</span>
        </button></li>;
      })}
    </ul>}
  </section>;
}

function RecipeEditor({ draft, setDraft, foods, ingredientFor, busy, notice, onSave, onBack, onDelete }: {
  draft: NutritionRecipe;
  setDraft: (recipe: NutritionRecipe) => void;
  foods: ReferenceFood[];
  ingredientFor: (name: string) => NutritionIngredient;
  busy: boolean;
  notice: string;
  onSave: () => void;
  onBack: () => void;
  onDelete: () => Promise<unknown>;
}) {
  const [query, setQuery] = useState('');
  const [openRow, setOpenRow] = useState<number | null>(null);
  const setItem = (index: number, patch: Partial<NutritionIngredient>) => setDraft({ ...draft, ingredients: draft.ingredients.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  const add = (name: string) => {
    const clean = name.trim().slice(0, 80);
    if (!clean) return;
    const item = ingredientFor(clean);
    setDraft({ ...draft, ingredients: [...draft.ingredients, item] });
    // Un ingrediente sconosciuto si apre subito sui valori da compilare.
    setOpenRow(findFood(clean, foods) ? null : draft.ingredients.length);
    setQuery('');
  };
  const matches = searchFoods(query, foods);
  const exact = query.trim() !== '' && findFood(query, foods) !== undefined;
  const raw = rawWeight(draft);
  const loss = cookingLoss(draft);
  const per100 = nutritionPer(draft);
  const piece = draft.pieceGrams > 0 ? nutritionPer(draft, draft.pieceGrams) : null;
  const list = ingredientList(draft);

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <Button variant="outline" onClick={onBack}><ArrowLeft size={18} />Ricette</Button>
      <Button disabled={busy} onClick={onSave}><Check size={18} />{busy ? 'Salvataggio…' : 'Salva ricetta'}</Button>
      {draft.id && <MenuDeleteButton small name={draft.name || 'ricetta'} kind="ricetta" onConfirm={onDelete} />}
    </div>
    {notice && <p role="status" className="rounded-md border bg-card p-3 font-semibold">{notice}</p>}

    <label className="block space-y-2 font-semibold">Nome del prodotto
      <Input maxLength={120} value={draft.name} placeholder="Es. Biscotti da tè" onChange={event => setDraft({ ...draft, name: event.target.value })} />
    </label>

    <div className="cash-bo-card space-y-4 bg-card">
      <h3 className="text-xl font-bold">Ingredienti</h3>
      {draft.ingredients.length === 0 && <p className="text-muted-foreground">Cerca qui sotto il primo ingrediente e scrivi quanti grammi ne usi.</p>}
      <ul className="space-y-3">
        {draft.ingredients.map((item, index) => {
          const open = openRow === index;
          const empty = NUTRIENT_KEYS.every(key => item.per100[key] === 0);
          return <li key={index} className="rounded-lg border bg-background p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:flex-wrap">
              <strong className="min-w-0 flex-1 break-words text-lg">{item.name}</strong>
              <span className="flex shrink-0 items-center gap-2">
                <CashKeypadField label={`Grammi di ${item.name}`} value={item.grams > 0 ? item.grams : null} onChange={value => setItem(index, { grams: value })} max={1_000_000} unit="g" placeholder="grammi" className="cash-keyfield-inline" />
                <span className="text-sm font-semibold">g</span>
              </span>
              <span className="col-span-2 flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant={item.allergen ? 'default' : 'outline'} aria-pressed={item.allergen} onClick={() => setItem(index, { allergen: !item.allergen })}>{item.allergen ? 'ALLERGENE' : 'Allergene: no'}</Button>
                <Button type="button" size="sm" variant="outline" aria-expanded={open} onClick={() => setOpenRow(open ? null : index)}>{empty && <AlertTriangle size={16} className="text-destructive" />}Valori per 100 g{open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</Button>
                <Button type="button" size="sm" variant="ghost" aria-label={`Togli ${item.name}`} onClick={() => { setDraft({ ...draft, ingredients: draft.ingredients.filter((_, i) => i !== index) }); setOpenRow(null); }}><X size={16} />Togli</Button>
              </span>
            </div>
            {empty && !open && <p className="mt-2 text-sm font-semibold text-destructive">Valori da inserire: copiali dall’etichetta del prodotto.</p>}
            {open && <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 md:grid-cols-4">
              {NUTRIENT_KEYS.map(key => <div key={key} className="space-y-1">
                <span className="block text-sm font-semibold">{NUTRIENT_LABEL[key]}</span>
                <CashKeypadField label={`${NUTRIENT_LABEL[key]} per 100 g di ${item.name}`} value={item.per100[key]} onChange={value => setItem(index, { per100: { ...item.per100, [key]: value } })} max={100} unit="g" className="cash-keyfield-inline w-full" />
              </div>)}
              <p className="col-span-full text-sm text-muted-foreground">Grammi per 100 g di ingrediente, come sull’etichetta del fornitore. L’energia si calcola da sola.</p>
            </div>}
          </li>;
        })}
      </ul>
      <div className="space-y-2 border-t pt-4">
        <label htmlFor="nutrition-add" className="font-semibold">Aggiungi ingrediente</label>
        <Input id="nutrition-add" maxLength={80} value={query} placeholder="Cerca: farina, burro, zucchero…" onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(matches[0]?.name ?? query); } }} />
        {query.trim() !== '' && <div className="flex flex-wrap gap-2">
          {matches.map(food => <Button key={food.name} type="button" variant="outline" onClick={() => add(food.name)}><Plus size={16} />{food.name}</Button>)}
          {!exact && <Button type="button" variant="secondary" onClick={() => add(query)}><Plus size={16} />Aggiungi «{query.trim()}» con valori da inserire</Button>}
        </div>}
      </div>
    </div>

    <div className="cash-bo-card grid gap-4 bg-card sm:grid-cols-3">
      <div><span className="block text-sm font-semibold text-muted-foreground">Peso a crudo</span><strong className="text-2xl">{grams(raw)}</strong></div>
      <div className="space-y-1">
        <span className="block text-sm font-semibold">Peso dopo la cottura</span>
        <span className="flex items-center gap-2"><CashKeypadField label="Peso dopo la cottura in grammi" value={draft.cookedGrams > 0 ? draft.cookedGrams : null} onChange={value => setDraft({ ...draft, cookedGrams: value })} onClear={() => setDraft({ ...draft, cookedGrams: 0 })} max={10_000_000} unit="g" placeholder="uguale al crudo" className="cash-keyfield-inline" /><span className="text-sm font-semibold">g</span></span>
        {loss !== null && <span className="block text-sm text-muted-foreground">{loss >= 0 ? `Calo in cottura ${loss.toLocaleString('it-IT', { maximumFractionDigits: 1 })}%` : `Aumento di peso ${(-loss).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`}</span>}
      </div>
      <div className="space-y-1">
        <span className="block text-sm font-semibold">Peso di un pezzo o porzione</span>
        <span className="flex items-center gap-2"><CashKeypadField label="Peso di un pezzo in grammi" value={draft.pieceGrams > 0 ? draft.pieceGrams : null} onChange={value => setDraft({ ...draft, pieceGrams: value })} onClear={() => setDraft({ ...draft, pieceGrams: 0 })} max={1_000_000} unit="g" placeholder="facoltativo" className="cash-keyfield-inline" /><span className="text-sm font-semibold">g</span></span>
        {draft.pieceGrams > 0 && finalWeight(draft) > 0 && <span className="block text-sm text-muted-foreground">Circa {Math.floor(finalWeight(draft) / draft.pieceGrams)} pezzi</span>}
      </div>
    </div>

    <div className="cash-bo-card space-y-3 bg-card">
      <h3 className="text-xl font-bold">Valori nutrizionali medi</h3>
      {!per100 ? <p className="text-muted-foreground">Scrivi i grammi degli ingredienti per vedere i valori.</p> : <table className="w-full max-w-xl text-left">
        <thead><tr className="border-b-2 border-foreground"><th className="py-1">&nbsp;</th><th className="py-1 text-right">per 100 g</th>{piece && <th className="py-1 text-right">per pezzo ({grams(draft.pieceGrams)})</th>}</tr></thead>
        <tbody>
          <tr className="border-b"><th className="py-1">Energia</th><td className="py-1 text-right font-semibold">{formatEnergy(per100)}</td>{piece && <td className="py-1 text-right font-semibold">{formatEnergy(piece)}</td>}</tr>
          {NUTRIENT_KEYS.map(key => <tr key={key} className="border-b">
            <th className={`py-1 ${key === 'sat' || key === 'sugar' ? 'pl-4 font-normal' : ''}`}>{NUTRIENT_LABEL[key]}</th>
            <td className="py-1 text-right font-semibold">{formatNutrient(key, per100[key])} g</td>
            {piece && <td className="py-1 text-right font-semibold">{formatNutrient(key, piece[key])} g</td>}
          </tr>)}
        </tbody>
      </table>}
      {list && <p className="break-words"><strong>Ingredienti: </strong>{list}</p>}
      <p className="text-sm text-muted-foreground">I valori dell’archivio sono medie indicative: prima di stampare confrontali con le etichette dei tuoi fornitori e controlla gli allergeni.</p>
    </div>

    <LabelPanel draft={draft} setDraft={setDraft} />
  </section>;
}

function LabelPanel({ draft, setDraft }: { draft: NutritionRecipe; setDraft: (recipe: NutritionRecipe) => void }) {
  const [kind, setKind] = useState<LabelKind>('compatta');
  const [preview, setPreview] = useState<{ url: string; small: boolean } | null>(null);
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const drawn = drawLabel(kind, draft);
    setPreview(drawn ? { url: drawn.canvas.toDataURL('image/png'), small: drawn.small } : null);
  }, [kind, draft]);
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    window.print();
    return () => window.removeEventListener('afterprint', done);
  }, [printing]);
  const share = async () => {
    const drawn = drawLabel(kind, draft);
    const blob = drawn ? await canvasBlob(drawn.canvas) : null;
    if (blob) await deliverLabel(blob, labelFilename(draft.name, kind));
  };
  const downloadPdf = async () => {
    const drawn = drawLabel(kind, draft);
    const blob = drawn ? await canvasPdfBlob(drawn.canvas) : null;
    if (blob) await deliverLabel(blob, labelFilename(draft.name, kind, 'pdf'));
  };

  return <div className="cash-bo-card space-y-4 bg-card">
    <h3 className="text-xl font-bold">Etichetta adesiva 40 × 30 mm</h3>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo di etichetta">
      {LABEL_KINDS.map(item => <Button key={item.key} type="button" variant={kind === item.key ? 'default' : 'outline'} aria-pressed={kind === item.key} title={item.hint} onClick={() => setKind(item.key)}>{item.label}</Button>)}
    </div>
    <p className="text-sm text-muted-foreground">{LABEL_KINDS.find(item => item.key === kind)?.hint}.</p>
    <label className="block space-y-2 font-semibold">Riga libera in fondo (peso netto, lotto, scadenza)
      <Input maxLength={80} value={draft.extra} placeholder="Es. Peso netto 200 g · Da consumarsi entro il 20/12" onChange={event => setDraft({ ...draft, extra: event.target.value })} />
    </label>
    {preview ? <>
      <img src={preview.url} alt={`Anteprima etichetta ${draft.name}`} width={400} height={300} className="nutrition-label-preview" />
      {preview.small && <p role="alert" className="flex items-start gap-2 font-semibold text-destructive"><AlertTriangle size={20} className="mt-0.5 shrink-0" />Il testo è troppo per una sola etichetta: i caratteri scendono sotto la misura minima di legge. Usa due etichette («Ingredienti» e «Valori»).</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => void downloadPdf()}><FileDown size={18} />Scarica PDF (40 × 30 mm)</Button>
        <Button type="button" variant="outline" onClick={() => void share()}><Share2 size={18} />Immagine (Galleria / Condividi)</Button>
        <Button type="button" variant="outline" onClick={() => setPrinting(true)}><Printer size={18} />Stampa</Button>
      </div>
      <p className="text-sm text-muted-foreground">Su Mac «Scarica PDF» salva il file 40 × 30 mm pronto per il programma della stampante; su iPad «Immagine» apre Condividi per salvarla in Galleria o passarla all’app.</p>
    </> : <p className="text-muted-foreground">Scrivi i grammi degli ingredienti per vedere l’etichetta.</p>}
    {printing && preview && createPortal(<div className="nutrition-print-sheet"><img src={preview.url} alt="" /></div>, document.body)}
  </div>;
}
