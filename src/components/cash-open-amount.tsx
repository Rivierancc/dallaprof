import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Delete, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { euro, type Category } from '@/lib/menu';
import type { CashLine } from '@/lib/cash-bank';
import { amountToKeypad, CASH_VAT_RATES, cashVatLabel, cleanCashVat, cleanOpenName, keypadAmount, keypadPress, OPEN_ITEM_NAME, type CashVatRate, type KeypadKey } from '@/lib/cash-open-item';

export type OpenAmountSave = { categoryId?: string; newCategory?: string; showOnTotem: boolean };
const NEW_CATEGORY = '__new__';

/** Importo libero: tastiera che prende il posto dei piatti, così il conto resta visibile accanto. */
export function CashOpenAmount({ line, categories, initialVat, onClose, onConfirm }: {
  line: CashLine | null; categories: Category[]; initialVat: CashVatRate; onClose: () => void;
  onConfirm: (draft: { name: string; price: number; vat: CashVatRate }, save: OpenAmountSave | null) => Promise<void>;
}) {
  const [text, setText] = useState(() => line ? amountToKeypad(line.price) : '');
  const [name, setName] = useState(() => line && line.name !== OPEN_ITEM_NAME ? line.name : '');
  const [vat, setVat] = useState<CashVatRate>(() => cleanCashVat(line?.vat) ?? initialVat);
  const [saving, setSaving] = useState(false);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? NEW_CATEGORY);
  const [newCategory, setNewCategory] = useState('');
  const [showOnTotem, setShowOnTotem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); panel.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const amount = keypadAmount(text);
  const press = (key: KeypadKey) => { setError(''); setText(cur => keypadPress(cur, key)); };
  const confirm = async () => {
    if (!(amount > 0)) { setError('Scrivi l’importo con la tastiera.'); return; }
    const cleanName = cleanOpenName(name);
    let save: OpenAmountSave | null = null;
    if (saving) {
      if (!cleanName) { setError('Per salvarlo nel menu scrivi una descrizione: sarà il nome dell’articolo.'); return; }
      if (categoryId === NEW_CATEGORY) {
        if (!newCategory.trim()) { setError('Scrivi il nome della nuova categoria.'); return; }
        save = { newCategory: newCategory.trim(), showOnTotem };
      } else save = { categoryId, showOnTotem };
    }
    setBusy(true); setError('');
    try { await onConfirm({ name: cleanName, price: amount, vat }, save); }
    catch (e) { setError(e instanceof Error ? e.message : 'Operazione non riuscita.'); setBusy(false); }
  };
  return <section ref={panel} tabIndex={-1} aria-label="Importo libero" className="cash-open-inline" onKeyDown={e => {
    if (e.key === 'Escape' && !busy) { onClose(); return; }
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (/^[0-9]$/.test(e.key)) press(e.key as KeypadKey);
    else if (e.key === ',' || e.key === '.') press(',');
    else if (e.key === 'Backspace') press('back');
  }}>
    <header className="cash-open-inline-heading">
      <div className="min-w-0"><p className="cash-section-label">{line ? 'CORREGGI LA RIGA' : 'BATTI LA CIFRA'}</p><h2 className="text-xl font-bold">Importo libero</h2></div>
      <Button variant="outline" className="cash-open-inline-close" disabled={busy} onClick={onClose}><X size={20} />Torna ai piatti</Button>
    </header>
    <div className="cash-open-inline-body">
      <div className="cash-open-pad">
        <output className="cash-open-display" aria-label="Importo" aria-live="polite"><span>€</span><strong>{text || '0'}</strong></output>
        <div className="cash-keypad" role="group" aria-label="Tastiera importo">
          {(['7', '8', '9'] as const).map(key => <Button key={key} variant="outline" className="cash-key" onClick={() => press(key)}>{key}</Button>)}
          <Button variant="outline" className="cash-key cash-key-tool" aria-label="Cancella ultima cifra" onClick={() => press('back')}><Delete size={24} /></Button>
          {(['4', '5', '6'] as const).map(key => <Button key={key} variant="outline" className="cash-key" onClick={() => press(key)}>{key}</Button>)}
          <Button variant="outline" className="cash-key cash-key-tool cash-key-tall" aria-label="Azzera importo" onClick={() => press('clear')}>C</Button>
          {(['1', '2', '3'] as const).map(key => <Button key={key} variant="outline" className="cash-key" onClick={() => press(key)}>{key}</Button>)}
          <Button variant="outline" className="cash-key cash-key-wide" onClick={() => press('0')}>0</Button>
          {(['00', ','] as const).map(key => <Button key={key} variant="outline" className="cash-key" onClick={() => press(key)}>{key}</Button>)}
        </div>
      </div>
      <div className="cash-open-fields">
        <div className="cash-vat-row" role="group" aria-label="Aliquota IVA">
          {CASH_VAT_RATES.map(rate => <Button key={rate} variant={vat === rate ? 'default' : 'outline'} aria-pressed={vat === rate} className="cash-vat" onClick={() => setVat(rate)}><small>IVA</small>{cashVatLabel(rate)}</Button>)}
        </div>
        <input className="cash-detail-input" aria-label="Descrizione importo libero" placeholder={saving ? 'Nome dell’articolo' : 'Descrizione (facoltativa)'} maxLength={60} value={name} onChange={e => { setName(e.target.value); setError(''); }} />
        <Button variant="outline" aria-pressed={saving} className="cash-open-save-toggle" onClick={() => { setSaving(v => !v); setError(''); }}><BookmarkPlus size={20} /><span>Salva anche nel menu</span></Button>
        {saving && <div className="cash-open-save-fields">
          <label className="grid gap-1 text-sm font-bold">Categoria<select className="cash-detail-input" aria-label="Categoria dell’articolo" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value={NEW_CATEGORY}>➕ Nuova categoria…</option>
          </select></label>
          {categoryId === NEW_CATEGORY && <input className="cash-detail-input" aria-label="Nome della nuova categoria" placeholder="Nome della nuova categoria" maxLength={40} value={newCategory} onChange={e => { setNewCategory(e.target.value); setError(''); }} />}
          <label className="cash-open-totem"><input type="checkbox" checked={showOnTotem} onChange={e => setShowOnTotem(e.target.checked)} /><span>Mostra anche sul Totem dei clienti</span></label>
        </div>}
      </div>
    </div>
    <footer className="cash-open-inline-footer">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="cash-save" disabled={busy || !(amount > 0)} onClick={() => void confirm()}>
        {busy ? 'Attendi…' : line ? `Salva modifiche · ${euro(amount)}` : saving ? `Salva nel menu e aggiungi · ${euro(amount)}` : `Aggiungi al conto · ${euro(amount)}`}
      </Button>
    </footer>
  </section>;
}
