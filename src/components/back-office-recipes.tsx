import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChefHat, Copy, Plus, Save, Search, Trash2 } from 'lucide-react';
import { getRecipes, saveRecipes } from '@/lib/recipes.functions';
import { convertQty, formatQty, parseQty, recipeTotals, RECIPE_UNITS, scaleFactorForIngredient, type Recipe, type RecipeIngredient, type RecipeUnit } from '@/lib/recipes';

const inputClass = 'w-full rounded-xl border border-border bg-background px-3 py-3 text-lg outline-none focus:ring-2 focus:ring-accent';
const buttonClass = 'rounded-xl bg-accent px-4 py-3 font-bold text-accent-foreground disabled:opacity-50';
const softButtonClass = 'rounded-xl border border-border bg-background px-4 py-3 font-bold disabled:opacity-50';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`;
}
function emptyIngredient(): RecipeIngredient {
  return { id: newId(), name: '', qty: 0, unit: 'g' };
}

export function BackOfficeRecipes({ onNotice }: { onNotice: (message: string) => void }) {
  const fetchRecipes = useServerFn(getRecipes);
  const persistRecipes = useServerFn(saveRecipes);
  const query = useQuery({ queryKey: ['back-office-recipes'], queryFn: () => fetchRecipes() });
  const [draft, setDraft] = useState<Recipe[] | null>(null);
  const [savedJson, setSavedJson] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'calc' | 'edit'>('calc');
  const [factor, setFactor] = useState(1);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [desiredWeight, setDesiredWeight] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [warning, setWarning] = useState('');

  useEffect(() => {
    if (query.data && draft === null) {
      setDraft(query.data);
      setSavedJson(JSON.stringify(query.data));
      setSelectedId(query.data[0]?.id ?? null);
    }
  }, [query.data, draft]);

  const selected = useMemo(() => draft?.find((recipe) => recipe.id === selectedId) ?? null, [draft, selectedId]);
  const dirty = draft !== null && JSON.stringify(draft) !== savedJson;
  const totals = selected ? recipeTotals(selected, factor) : { weightG: 0, volumeMl: 0, pieces: 0 };
  const baseWeight = selected ? recipeTotals(selected, 1).weightG : 0;
  const visible = (draft ?? []).filter((recipe) => recipe.name.toLowerCase().includes(search.trim().toLowerCase()));

  function openRecipe(recipe: Recipe) {
    setSelectedId(recipe.id);
    setMode('calc');
    setFactor(1);
    setQtyDrafts({});
    setWarning('');
  }
  function updateSelected(patch: Partial<Recipe>) {
    if (!selected || !draft) return;
    setDraft(draft.map((recipe) => (recipe.id === selected.id ? { ...recipe, ...patch } : recipe)));
  }
  function updateIngredient(id: string, patch: Partial<RecipeIngredient>) {
    if (!selected) return;
    updateSelected({ ingredients: selected.ingredients.map((item) => (item.id === id ? { ...item, ...patch } : item)) });
  }
  function newRecipe() {
    if (!draft) return;
    const recipe: Recipe = { id: newId(), name: 'Nuova ricetta', notes: '', ingredients: [emptyIngredient(), emptyIngredient(), emptyIngredient()] };
    setDraft([...draft, recipe]);
    setSelectedId(recipe.id);
    setMode('edit');
    setFactor(1);
    setQtyDrafts({});
  }
  function duplicateRecipe() {
    if (!draft || !selected) return;
    const copy: Recipe = { ...selected, id: newId(), name: `${selected.name} copia`, ingredients: selected.ingredients.map((item) => ({ ...item, id: newId() })) };
    setDraft([...draft, copy]);
    openRecipe(copy);
  }
  function deleteRecipe() {
    if (!draft || !selected) return;
    if (!window.confirm(`Eliminare la ricetta ${selected.name || 'senza nome'}?`)) return;
    const next = draft.filter((recipe) => recipe.id !== selected.id);
    setDraft(next);
    setSelectedId(next[0]?.id ?? null);
    setFactor(1);
  }
  async function save(list: Recipe[] | null = draft) {
    if (!list) return;
    setSaving(true);
    try {
      const saved = await persistRecipes({ data: { recipes: list } });
      setDraft(saved);
      setSavedJson(JSON.stringify(saved));
      onNotice('Ricette salvate ✓');
    } catch {
      onNotice('Salvataggio ricette non riuscito');
    } finally {
      setSaving(false);
    }
  }
  function changeCalcQty(ingredient: RecipeIngredient, text: string) { setQtyDrafts((old) => ({ ...old, [ingredient.id]: text })); const desired = parseQty(text); if (desired === null || desired <= 0) return; const nextFactor = scaleFactorForIngredient(ingredient, desired); if (nextFactor === null) return; setWarning(''); setFactor(nextFactor); } function commitCalcQty(ingredient: RecipeIngredient) {
    const text = qtyDrafts[ingredient.id];
    if (text === undefined) return;
    const desired = parseQty(text);
    setQtyDrafts((old) => { const next = { ...old }; delete next[ingredient.id]; return next; });
    if (desired === null) { setWarning('Quantità non valida: usa numeri, anche con virgola.'); return; }
    const nextFactor = scaleFactorForIngredient(ingredient, desired);
    if (nextFactor === null) { setWarning(`La dose campione di ${ingredient.name || 'questo ingrediente'} è 0: modificala in Modifica campione per poterla usare nel calcolo.`); return; }
    setWarning('');
    setFactor(nextFactor);
  }
  function applyDesiredWeight() {
    const desired = parseQty(desiredWeight);
    if (desired === null || baseWeight <= 0) { setWarning('Inserisci un peso totale desiderato valido in grammi.'); return; }
    setWarning('');
    setQtyDrafts({});
    setFactor(desired / baseWeight);
  }
  function saveScaledAsSample() {
    if (!draft || !selected) return;
    const next = draft.map((recipe) => recipe.id === selected.id ? { ...recipe, ingredients: recipe.ingredients.map((item) => ({ ...item, qty: item.qty * factor })) } : recipe);
    setDraft(next);
    setFactor(1);
    setQtyDrafts({});
    void save(next);
  }

  if (query.isPending || draft === null) return <section className='cash-bo-card p-5'><p className='text-lg'>Caricamento ricette…</p></section>;
  if (query.isError) return <section className='cash-bo-card p-5'><p className='text-lg font-bold'>Ricette non caricate. Controlla la connessione e riapri la scheda.</p></section>;

  return (
    <section className='cash-bo-card space-y-4 p-4'>
      <div className='flex flex-wrap items-center gap-3'>
        <ChefHat className='h-8 w-8' />
        <div className='min-w-0 flex-1'>
          <h2 className='font-display text-3xl'>Ricette e dosi</h2>
          <p className='opacity-80'>Salva una ricetta campione e ricalcola tutte le dosi in proporzione.</p>
        </div>
        {dirty ? <span className='rounded-full bg-accent px-3 py-1 font-bold text-accent-foreground'>Modifiche non salvate</span> : null}
        <button type='button' className={buttonClass} disabled={saving} onClick={() => void save()}><Save className='mr-2 inline h-5 w-5' />Salva ricette</button>
      </div>

      <div className='grid gap-4 lg:grid-cols-[320px_1fr]'>
        <div className='space-y-3'>
          <label className='relative block'>
            <Search className='absolute left-3 top-3.5 h-5 w-5 opacity-60' />
            <input aria-label='Cerca ricetta' className={`${inputClass} pl-10`} placeholder='Cerca ricetta' value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <button type='button' className={`${buttonClass} w-full`} onClick={newRecipe}><Plus className='mr-2 inline h-5 w-5' />Nuova ricetta</button>
          <div className='space-y-2'>
            {visible.map((recipe) => (
              <button key={recipe.id} type='button' onClick={() => openRecipe(recipe)} className={`w-full rounded-2xl border p-4 text-left ${recipe.id === selectedId ? 'border-accent bg-accent/15' : 'border-border bg-background'}`}>
                <span className='block text-xl font-bold'>{recipe.name || 'Ricetta senza nome'}</span>
                <span className='opacity-70'>{recipe.ingredients.length} ingredienti</span>
              </button>
            ))}
            {visible.length === 0 ? <p className='rounded-2xl border border-dashed border-border p-4'>Nessuna ricetta. Tocca Nuova ricetta per crearne una.</p> : null}
          </div>
        </div>

        {selected ? (
          <div className='space-y-4 rounded-3xl border border-border bg-background/60 p-4'>
            <div className='flex flex-wrap gap-2'>
              <button type='button' className={mode === 'calc' ? buttonClass : softButtonClass} onClick={() => { setMode('calc'); setQtyDrafts({}); }}>Calcola dosi</button>
              <button type='button' className={mode === 'edit' ? buttonClass : softButtonClass} onClick={() => { setMode('edit'); setFactor(1); setQtyDrafts({}); }}>Modifica campione</button>
              <span className='flex-1' />
              <button type='button' className={softButtonClass} onClick={duplicateRecipe}><Copy className='mr-2 inline h-5 w-5' />Duplica</button>
              <button type='button' className='rounded-xl border border-red-300 bg-background px-4 py-3 font-bold text-red-700' onClick={deleteRecipe}><Trash2 className='mr-2 inline h-5 w-5' />Elimina</button>
            </div>

            {mode === 'edit' ? (
              <div className='space-y-3'>
                <input aria-label='Nome ricetta' className={inputClass} value={selected.name} maxLength={80} onChange={(event) => updateSelected({ name: event.target.value })} placeholder='Nome ricetta' />
                <textarea aria-label='Note e procedimento' className={inputClass} rows={3} value={selected.notes} maxLength={2000} onChange={(event) => updateSelected({ notes: event.target.value })} placeholder='Note / procedimento (facoltativo)' />
              </div>
            ) : (
              <div>
                <h3 className='font-display text-3xl'>{selected.name || 'Ricetta senza nome'}</h3>
                {selected.notes ? <p className='mt-1 whitespace-pre-wrap opacity-80'>{selected.notes}</p> : null}
                <p className='mt-2 text-lg'>Dosi al <strong>{formatQty(factor * 100, 'pz')}%</strong> del campione. Cambia una dose: le altre si adeguano subito mentre scrivi.</p>
              </div>
            )}

            {warning ? <p role='alert' className='rounded-2xl bg-amber-100 p-3 font-bold text-amber-900'>{warning}</p> : null}

            <div className='space-y-2'>
              {selected.ingredients.map((ingredient) => (
                <div key={ingredient.id} className='grid grid-cols-[1fr_110px_84px_auto] items-center gap-2 max-sm:grid-cols-[1fr_92px_76px_auto]'>
                  {mode === 'edit' ? (
                    <input aria-label='Nome ingrediente' className={inputClass} value={ingredient.name} maxLength={80} placeholder='Ingrediente' onChange={(event) => updateIngredient(ingredient.id, { name: event.target.value })} />
                  ) : (
                    <span className='px-1 text-lg font-bold'>{ingredient.name || 'Ingrediente'}</span>
                  )}
                  {mode === 'edit' ? (
                    <input aria-label={`Quantità ${ingredient.name || 'ingrediente'}`} className={`${inputClass} text-right`} inputMode='decimal' key={`${ingredient.id}-${ingredient.qty}-${ingredient.unit}`} defaultValue={formatQty(ingredient.qty, ingredient.unit)} onBlur={(event) => { const qty = parseQty(event.target.value); if (qty !== null) updateIngredient(ingredient.id, { qty }); }} />
                  ) : (
                    <input aria-label={`Quantità ${ingredient.name || 'ingrediente'}`} className={`${inputClass} text-right`} inputMode='decimal' value={qtyDrafts[ingredient.id] ?? formatQty(ingredient.qty * factor, ingredient.unit)} onFocus={(event) => event.currentTarget.select()} onChange={(event) => changeCalcQty(ingredient, event.target.value)} onBlur={() => commitCalcQty(ingredient)} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
                  )}
                  {mode === 'edit' ? (
                    <select aria-label='Unità' className={inputClass} value={ingredient.unit} onChange={(event) => { const unit = event.target.value as RecipeUnit; const converted = convertQty(ingredient.qty, ingredient.unit, unit); updateIngredient(ingredient.id, { unit, qty: converted ?? ingredient.qty }); }}>
                      {RECIPE_UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                    </select>
                  ) : (
                    <span className='text-lg font-bold'>{ingredient.unit}</span>
                  )}
                  {mode === 'edit' ? (
                    <button type='button' aria-label={`Rimuovi ${ingredient.name || 'ingrediente'}`} className='rounded-xl border border-border px-3 py-3 font-bold' onClick={() => updateSelected({ ingredients: selected.ingredients.filter((item) => item.id !== ingredient.id) })}>×</button>
                  ) : <span />}
                </div>
              ))}
            </div>

            {mode === 'edit' ? (
              <button type='button' className={softButtonClass} onClick={() => updateSelected({ ingredients: [...selected.ingredients, emptyIngredient()] })}><Plus className='mr-2 inline h-5 w-5' />Aggiungi ingrediente</button>
            ) : (
              <div className='space-y-3'>
                <div className='flex flex-wrap gap-2 text-lg font-bold'>
                  {totals.weightG > 0 ? <span className='rounded-full bg-secondary px-4 py-2'>Peso totale {formatQty(totals.weightG, 'g')} g</span> : null}
                  {totals.volumeMl > 0 ? <span className='rounded-full bg-secondary px-4 py-2'>Volume totale {formatQty(totals.volumeMl, 'ml')} ml</span> : null}
                  {totals.pieces > 0 ? <span className='rounded-full bg-secondary px-4 py-2'>Pezzi {formatQty(totals.pieces, 'pz')} pz</span> : null}
                </div>
                {baseWeight > 0 ? (
                  <div className='flex flex-wrap items-end gap-2'>
                    <label className='min-w-52 flex-1'>Peso totale desiderato (g)
                      <input aria-label='Peso totale desiderato in grammi' className={inputClass} inputMode='decimal' value={desiredWeight} onChange={(event) => setDesiredWeight(event.target.value)} />
                    </label>
                    <button type='button' className={buttonClass} onClick={applyDesiredWeight}>Applica</button>
                  </div>
                ) : null}
                <div className='flex flex-wrap gap-2'>
                  <button type='button' className={softButtonClass} onClick={() => { setFactor(1); setQtyDrafts({}); setWarning(''); }}>Torna alle dosi campione</button>
                  <button type='button' className={buttonClass} disabled={saving || factor === 1} onClick={saveScaledAsSample}>Salva queste dosi come nuovo campione</button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className='rounded-3xl border border-dashed border-border p-5 text-lg'>Crea o apri una ricetta per iniziare.</p>
        )}
      </div>
    </section>
  );
}
