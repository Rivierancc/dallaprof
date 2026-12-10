import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Delete, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { euro, type Category } from '@/lib/menu';
import type { CashLine } from '@/lib/cash-bank';
import { amountToKeypad, CASH_VAT_RATES, cashVatLabel, cleanCashVat, cleanOpenName, keypadAmount, keypadPress, OPEN_ITEM_NAME, type CashVatRate, type KeypadKey } from '@/lib/cash-open-item';

export type OpenAmountSave = { categoryId?: string; newCategory?: string; showOnTotem: boolean };
const NEW_CATEGORY = '__new__';
const KEYS: KeypadKey[] = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '00', ','];

/** Tastiera per battere un importo libero, con descrizione, aliquota IVA e salvataggio facoltativo come articolo. */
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
  const amount = keypadAmount(text);
  const press = (key: KeypadKey) => { setError(''); setText(cur => keypadPress(cur, key)); };
  const confirm = async () => {
    if (!(amount > 0)) { setError('Scrivi l’importo con la tastiera.'); return; }
    const cleanName = cleanOpenName(name);
    let save: OpenAmountSave | null = null;
    if (saving) {
      if (!cleanName) { setError('Per salvare l’articolo scrivi una descrizione: sarà il suo nome.'); return; }
      if (categoryId === NEW_CATEGORY) {
        if (!newCategory.trim()) { setError('Scrivi il nome della nuova categoria.'); return; }
        save = { newCategory: newCategory.trim(), showOnTotem };
      } else save = { categoryId, showOnTotem };
    }
    setBusy(true); setError('');
    try { await onConfirm({ name: cleanName, price: amount, vat }, save); }
    catch (e) { setError(e instanceof Error ? e.message : 'Operazione non riuscita.'); setBusy(false); }
  };
  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}><Dialog.Portal>
    <Dialog.Overlay className="cash-detail-overlay" />
    <Dialog.Content className="cash-bank cash-detail cash-open-amount" onKeyDown={e => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (/^[0-9]$/.test(e.key)) press(e.key as KeypadKey);
      else if (e.key === ',' || e.key === '.') press(',');
      else if (e.key === 'Backspace') press('back');
    }}>
      <header className="cash-detail-heading">
        <div className="min-w-0">
          <Dialog.Title className="text-2xl font-bold">Importo libero</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">Batti la cifra, scegli l’IVA e aggiungila al conto.</Dialog.Description>
        </div>
        <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Chiudi importo libero" className="cash-icon" disabled={busy}><X /></Button></Dialog.Close>
      </header>
      <div className="cash-detail-body cash-open-body">
        <section className="cash-open-pad" aria-label="Tastiera importo">
          <output className="cash-open-display" aria-label="Importo" aria-live="polite"><span>€</span><strong>{text || '0'}</strong></output>
          <div className="cash-keypad">
            {KEYS.map(key => <Button key={key} variant="outline" className="cash-key" onClick={() => press(key)}>{key}</Button>)}
            <Button variant="outline" className="cash-key cash-key-wide" aria-label="Azzera importo" onClick={() => press('clear')}>C</Button>
            <Button variant="outline" className="cash-key" aria-label="Cancella ultima cifra" onClick={() => press('back')}><Delete size={26} /></Button>
          </div>
        </section>
        <section className="cash-open-fields">
          <label className="grid gap-2 font-bold">Descrizione<input className="cash-detail-input" aria-label="Descrizione importo libero" placeholder={saving ? 'Nome dell’articolo' : 'Facoltativa'} maxLength={60} value={name} onChange={e => { setName(e.target.value); setError(''); }} /></label>
          <div className="grid gap-2">
            <span className="font-bold">Aliquota IVA</span>
            <div className="cash-vat-row" role="group" aria-label="Aliquota IVA">
              {CASH_VAT_RATES.map(rate => <Button key={rate} variant={vat === rate ? 'default' : 'outline'} aria-pressed={vat === rate} className="cash-vat" onClick={() => setVat(rate)}>{cashVatLabel(rate)}</Button>)}
            </div>
          </div>
          <label className="cash-open-save-toggle"><input type="checkbox" checked={saving} onChange={e => { setSaving(e.target.checked); setError(''); }} /><span>Salva anche come articolo</span></label>
          {saving && <div className="grid gap-3">
            <label className="grid gap-2 font-bold">Categoria<select className="cash-detail-input" aria-label="Categoria dell’articolo" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value={NEW_CATEGORY}>➕ Nuova categoria…</option>
            </select></label>
            {categoryId === NEW_CATEGORY && <label className="grid gap-2 font-bold">Nome della nuova categoria<input className="cash-detail-input" aria-label="Nome della nuova categoria" maxLength={40} value={newCategory} onChange={e => { setNewCategory(e.target.value); setError(''); }} /></label>}
            <label className="cash-open-save-toggle"><input type="checkbox" checked={showOnTotem} onChange={e => setShowOnTotem(e.target.checked)} /><span>Mostra anche sul Totem dei clienti</span></label>
          </div>}
        </section>
      </div>
      <footer className="cash-detail-footer">
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <Button className="cash-save" disabled={busy || !(amount > 0)} onClick={() => void confirm()}>
          {busy ? 'Attendi…' : line ? `Salva modifiche · ${euro(amount)}` : saving ? `Salva articolo e aggiungi · ${euro(amount)}` : `Aggiungi al conto · ${euro(amount)}`}
        </Button>
      </footer>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
