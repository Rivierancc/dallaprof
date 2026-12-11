import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { euro, type Category } from '@/lib/menu';
import type { CashLine } from '@/lib/cash-bank';
import { CASH_ARTICLES_CATEGORY, openArticleCategory } from '@/lib/cash-open-item';
import { CashKeypad, keypadKeyFor } from '@/components/cash-keypad';
import { CashTextField } from '@/components/cash-text-field';
import { amountToKeypad, CASH_VAT_RATES, cashVatLabel, cleanCashVat, cleanOpenName, keypadAmount, keypadPress, OPEN_ITEM_NAME, WEIGHT_MAX_GRAMS, weightLineDesc, weightLineName, type CashVatRate, type KeypadKey } from '@/lib/cash-open-item';

export type OpenAmountSave = { categoryId?: string; newCategory?: string; showOnTotem: boolean };
export type OpenAmountDraft = { name: string; price: number; vat: CashVatRate; grams?: number; perKg?: number };
const NEW_CATEGORY = '__new__';
const DESCRIPTION_SHORTCUTS = ['Varie', 'Caffetteria', 'Bibita', 'Cucina', 'Dolce'] as const;
type Unit = 'g' | 'kg';
const gramsOf = (text: string, unit: Unit) => { const n = Number(text.replace(',', '.')); return Number.isFinite(n) ? Math.round(unit === 'kg' ? n * 1000 : n) : 0; };
const kgLabel = (grams: number) => (grams / 1000).toFixed(3).replace('.', ',');

/** Importo libero: tastiera che prende il posto dei piatti, così il conto resta visibile accanto. Vale anche per la vendita a peso. */
export function CashOpenAmount({ line, categories, initialVat, onClose, onConfirm }: {
  line: CashLine | null; categories: Category[]; initialVat: CashVatRate; onClose: () => void;
  onConfirm: (draft: OpenAmountDraft, save: OpenAmountSave | null) => Promise<void>;
}) {
  const weighed = Boolean(line?.grams && line.perKg);
  const [byWeight, setByWeight] = useState(weighed);
  const [text, setText] = useState(() => line && !weighed ? amountToKeypad(line.price) : '');
  const [perKgText, setPerKgText] = useState(() => weighed ? amountToKeypad(line?.perKg ?? 0) : '');
  const [weightText, setWeightText] = useState(() => weighed ? String(line?.grams ?? '') : '');
  const [unit, setUnit] = useState<Unit>('g');
  const [field, setField] = useState<'perKg' | 'weight'>('perKg');
  const [name, setName] = useState(() => !line || line.name === OPEN_ITEM_NAME ? '' : weighed ? weightLineDesc(line.name).replace(/^A peso$/, '') : line.name);
  const [vat, setVat] = useState<CashVatRate>(() => cleanCashVat(line?.vat) ?? initialVat);
  const [saving, setSaving] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [showOnTotem, setShowOnTotem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const perKg = keypadAmount(perKgText);
  const grams = Math.min(WEIGHT_MAX_GRAMS, gramsOf(weightText, unit));
  const amount = byWeight ? Math.round(grams * Math.round(perKg * 100) / 1000) / 100 : keypadAmount(text);
  const savingNow = saving && !byWeight;
  const press = (key: KeypadKey) => {
    setError('');
    if (!byWeight) setText(cur => keypadPress(cur, key));
    else if (field === 'perKg') setPerKgText(cur => keypadPress(cur, key));
    else setWeightText(cur => keypadPress(cur, key, unit === 'kg' ? { whole: 2, decimals: 3 } : { whole: 5, decimals: 0 }));
  };
  const switchUnit = (next: Unit) => {
    if (next === unit) return;
    setWeightText(grams > 0 ? (next === 'kg' ? String(grams / 1000).replace('.', ',') : String(grams)) : '');
    setUnit(next); setField('weight');
  };
  const confirm = async () => {
    if (byWeight && !(perKg > 0)) { setField('perKg'); setError('Scrivi il prezzo al kg.'); return; }
    if (byWeight && !(grams > 0)) { setField('weight'); setError('Scrivi il peso.'); return; }
    if (!(amount > 0)) { setError(byWeight ? 'Il totale è inferiore a un centesimo: controlla peso e prezzo.' : 'Scrivi l’importo con la tastiera.'); return; }
    const cleanName = cleanOpenName(name);
    let save: OpenAmountSave | null = null;
    if (savingNow) {
      if (!cleanName) { setError('Per salvarlo nel menu scrivi una descrizione: sarà il nome dell’articolo.'); return; }
      if (categoryId === NEW_CATEGORY) {
        if (!newCategory.trim()) { setError('Scrivi il nome della nuova categoria.'); return; }
        save = { newCategory: newCategory.trim(), showOnTotem };
      } else save = { ...openArticleCategory(categoryId), showOnTotem };
    }
    setBusy(true); setError('');
    try {
      await onConfirm(byWeight ? { name: weightLineName(cleanName, grams, perKg), price: amount, vat, grams, perKg } : { name: cleanName, price: amount, vat }, save);
    } catch (e) { setError(e instanceof Error ? e.message : 'Operazione non riuscita.'); setBusy(false); }
  };
  return <section ref={panel} tabIndex={-1} aria-label="Importo libero" className="cash-open-inline" onKeyDown={e => {
    if (e.key === 'Escape' && !busy) { onClose(); return; }
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const key = keypadKeyFor(e.key);
    if (key) press(key);
  }}>
    <header className="cash-open-inline-heading">
      <div className="min-w-0"><p className="cash-section-label">{line ? 'CORREGGI LA RIGA' : byWeight ? 'PESO E PREZZO AL KG' : 'BATTI LA CIFRA'}</p><h2 className="text-xl font-bold">Importo libero</h2></div>
      <Button variant="outline" className="cash-open-inline-close" disabled={busy} onClick={onClose}><X size={20} />Torna ai piatti</Button>
    </header>
    <div className="cash-open-inline-body">
      <div className="cash-open-pad">
        <div className="cash-open-mode" role="group" aria-label="Tipo di importo">
          <Button variant={byWeight ? 'outline' : 'default'} aria-pressed={!byWeight} onClick={() => { setByWeight(false); setError(''); }}>Importo fisso</Button>
          <Button variant={byWeight ? 'default' : 'outline'} aria-pressed={byWeight} onClick={() => { setByWeight(true); setError(''); }}>A peso</Button>
        </div>
        {byWeight ? <>
          <div className="cash-open-weight">
            <button type="button" aria-label="Prezzo al kg" aria-pressed={field === 'perKg'} className="cash-open-weight-field" onClick={() => setField('perKg')}><small>Prezzo al kg</small><strong>{perKgText || '0'} <span>€/kg</span></strong></button>
            <button type="button" aria-label="Peso" aria-pressed={field === 'weight'} className="cash-open-weight-field" onClick={() => setField('weight')}><small>Peso</small><strong>{weightText || '0'} <span>{unit}</span></strong></button>
            <div className="cash-open-unit" role="group" aria-label="Unità del peso">
              {(['g', 'kg'] as const).map(u => <Button key={u} variant={unit === u ? 'default' : 'outline'} aria-pressed={unit === u} onClick={() => switchUnit(u)}>{u}</Button>)}
            </div>
          </div>
          <output className="cash-open-weight-total" aria-label="Importo" aria-live="polite"><span>{kgLabel(grams)} kg × {euro(perKg)}/kg</span><strong>{euro(amount)}</strong></output>
        </> : <output className="cash-open-display" aria-label="Importo" aria-live="polite"><span>€</span><strong>{text || '0'}</strong></output>}
        <CashKeypad onPress={press} decimals={!byWeight || field === 'perKg' || unit === 'kg'} />
      </div>
      <div className="cash-open-fields">
        <div className="cash-vat-row" role="group" aria-label="Aliquota IVA">
          {CASH_VAT_RATES.map(rate => <Button key={rate} variant={vat === rate ? 'default' : 'outline'} aria-pressed={vat === rate} className="cash-vat" onClick={() => setVat(rate)}><small>IVA</small>{cashVatLabel(rate)}</Button>)}
        </div>
        <CashTextField label="Descrizione importo libero" title={savingNow ? 'Nome dell’articolo' : 'Descrizione'} placeholder={savingNow ? 'Nome dell’articolo' : 'Descrizione (facoltativa)'} maxLength={byWeight ? 30 : 60} shortcuts={DESCRIPTION_SHORTCUTS} value={name} onChange={v => { setName(v); setError(''); }} />
        {!byWeight && <Button variant="outline" aria-pressed={saving} className="cash-open-save-toggle" onClick={() => { setSaving(v => !v); setError(''); }}><BookmarkPlus size={20} /><span>Salva anche nel menu</span></Button>}
        {savingNow && <div className="cash-open-save-fields">
          <label className="grid gap-1 text-sm font-bold">Dove vuoi salvare l’articolo?<select className="cash-detail-input" aria-label="Categoria dell’articolo" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
            <option value="">Scegli una categoria…</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value={NEW_CATEGORY}>➕ Nuova categoria…</option>
          </select></label>
          {!categoryId && <p className="text-sm">Se non scegli, lo trovi in «{CASH_ARTICLES_CATEGORY}». La categoria viene creata solo se manca.</p>}
          {categoryId === NEW_CATEGORY && <CashTextField label="Nome della nuova categoria" title="Nome della nuova categoria" placeholder="Nome della nuova categoria" maxLength={40} value={newCategory} onChange={v => { setNewCategory(v); setError(''); }} />}
          <label className="cash-open-totem"><input type="checkbox" checked={showOnTotem} onChange={e => setShowOnTotem(e.target.checked)} /><span>Mostra anche sul Totem dei clienti</span></label>
        </div>}
      </div>
    </div>
    <footer className="cash-open-inline-footer">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="cash-save" disabled={busy || !(amount > 0)} onClick={() => void confirm()}>
        {busy ? 'Attendi…' : line ? `Salva modifiche · ${euro(amount)}` : savingNow ? `Salva nel menu e aggiungi · ${euro(amount)}` : `Aggiungi al conto · ${euro(amount)}`}
      </Button>
    </footer>
  </section>;
}
