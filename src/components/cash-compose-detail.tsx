import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Minus, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashTextField } from '@/components/cash-text-field';
import { CashKeypadField } from '@/components/cash-keypad';
import { customTitleFor } from '@/lib/customer';
import { customIngredients, euro, type Category, type Ingredient } from '@/lib/menu';
import { customizeCustomCashLine, type CashLine } from '@/lib/cash-bank';

export function CashComposeDetail({ category, line, ingredients, onClose, onConfirm }: {
  category: Category; line: CashLine | null; ingredients: Ingredient[]; onClose: () => void; onConfirm: (line: CashLine) => void;
}) {
  const [qty, setQty] = useState(line?.qty ?? 1);
  const [selected, setSelected] = useState<string[]>(line?.extras ?? []);
  const [note, setNote] = useState(line?.note ?? '');
  const [error, setError] = useState('');
  const list = customIngredients(category.custom_kind, ingredients, category.custom_excluded);
  const toggle = (name: string) => setSelected(cur => cur.includes(name) ? cur.filter(x => x !== name) : [...cur, name]);
  const groups = ([['salato', 'Salato'], ['dolce', 'Dolce']] as const).flatMap(([k, label]) => {
    const items = list.filter(g => g.kind === k);
    const names = [...new Set(items.map(g => g.group).filter(Boolean))].sort();
    return [
      ...names.map(n => ({ key: `${k}-${n}`, title: n, items: items.filter(g => g.group === n) })),
      { key: k, title: label, items: items.filter(g => !g.group) },
    ];
  }).filter(g => g.items.length);
  const cents = Math.round(category.custom_price * 100) + list.filter(g => selected.includes(g.name)).reduce((s, g) => s + Math.round(g.price * 100), 0);
  const title = customTitleFor(category, 'IT');
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}><Dialog.Portal>
    <Dialog.Overlay className="cash-detail-overlay" />
    <Dialog.Content className="cash-bank cash-detail">
      <header className="cash-detail-heading">
        <div className="min-w-0">
          <Dialog.Title className="text-2xl font-bold">✨ {title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">Base {euro(category.custom_price)} · Scegli gli ingredienti</Dialog.Description>
        </div>
        <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Chiudi composizione" className="cash-icon"><X /></Button></Dialog.Close>
      </header>
      <div className="cash-detail-body">
        {groups.map(group => <section key={group.key}>
          <h3 className="mb-3 text-lg font-bold">{group.title}</h3>
          <div className="cash-detail-options">
            {group.items.map(item => {
              const active = selected.includes(item.name);
              return <Button key={item.id} variant={active ? 'default' : 'outline'} aria-pressed={active} onClick={() => toggle(item.name)}>
                {active ? <Check size={18} /> : <Plus size={18} />}
                <span>{item.name}</span>
                {item.price > 0 && <span>+{euro(item.price)}</span>}
              </Button>;
            })}
          </div>
        </section>)}
        <div className="grid gap-2 font-bold">Nota<CashTextField label="Nota del prodotto" title="Nota del prodotto" placeholder="Facoltativa" maxLength={300} value={note} onChange={setNote} /></div>
      </div>
      <footer className="cash-detail-footer">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-bold">Quantità</span>
            <Button variant="outline" size="icon" className="cash-icon" aria-label="Riduci quantità" disabled={qty <= 1} onClick={() => setQty(qty - 1)}><Minus /></Button>
            <CashKeypadField label="Quantità prodotto" className="cash-detail-qty" decimals={false} min={1} max={99} value={qty} onChange={setQty} />
            <Button variant="outline" size="icon" className="cash-icon" aria-label="Aumenta quantità" disabled={qty >= 99} onClick={() => setQty(qty + 1)}><Plus /></Button>
          </div>
          <strong className="text-2xl">{euro(cents * qty / 100)}</strong>
        </div>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <Button className="cash-save" disabled={!selected.length} onClick={() => {
          try {
            const draft: CashLine = { id: line?.id ?? '', productId: '', customCategoryId: category.id, name: title, price: cents / 100, qty, note, extras: selected };
            const priced = customizeCustomCashLine(draft, category, ingredients);
            onConfirm({ ...priced, id: line?.id ?? crypto.randomUUID() });
          } catch (e) { setError(e instanceof Error ? e.message : 'Controlla gli ingredienti'); }
        }}>{line ? 'Salva modifiche' : `Aggiungi al conto · ${qty}`}</Button>
      </footer>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}