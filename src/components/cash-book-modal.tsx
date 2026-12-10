import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowDownCircle, ArrowUpCircle, Banknote, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashKeypad, keypadKeyFor } from '@/components/cash-keypad';
import { addCashBookEntry, updateCashBookEntry } from '@/lib/cash-backoffice.functions';
import { CASH_BOOK_CATEGORIES, type CashBookEntry, type CashBookKind } from '@/lib/cash-backoffice';
import { amountToKeypad, keypadAmount, keypadPress, type KeypadKey } from '@/lib/cash-open-item';
import { euro } from '@/lib/menu';

/** Movimento di cassa (fondo, spesa, prelievo): nuovo oppure, con `entry`, correzione di uno già registrato. */
export function CashBookModal({
  initialKind = 'expense',
  entry,
  onClose,
  onSaved,
}: {
  initialKind?: CashBookKind;
  entry?: CashBookEntry;
  onClose: () => void;
  onSaved: () => void;
}) {
  const saveEntry = useServerFn(addCashBookEntry);
  const updateEntry = useServerFn(updateCashBookEntry);
  const [kind, setKind] = useState<CashBookKind>(entry?.kind ?? initialKind);
  const [category, setCategory] = useState<string>(entry?.category ?? CASH_BOOK_CATEGORIES[initialKind][0] ?? 'Altro');
  const [amountText, setAmountText] = useState(() => entry ? amountToKeypad(entry.amount) : '');
  const [note, setNote] = useState(entry?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);

  const switchKind = (next: CashBookKind) => {
    setKind(next);
    setCategory(CASH_BOOK_CATEGORIES[next][0] ?? 'Altro');
    setError('');
  };
  const press = (key: KeypadKey) => { setError(''); setAmountText(cur => keypadPress(cur, key)); };
  const amount = keypadAmount(amountText);

  const submit = async () => {
    if (!(amount > 0)) {
      setError('Batti l’importo con il tastierino.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (entry) await updateEntry({ data: { id: entry.id, kind, category, amount, note } });
      else await saveEntry({ data: { kind, category, amount, note } });
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossibile salvare il movimento.');
    } finally {
      setBusy(false);
    }
  };

  const presets = CASH_BOOK_CATEGORIES[kind];
  const title = entry ? 'Modifica movimento di cassa' : 'Registra movimento di cassa';

  return (
    <div className="cash-modal-backdrop cash-modal-top" role="dialog" aria-modal="true" aria-label={title}>
      <section ref={panel} tabIndex={-1} className="cash-modal cash-book-modal bg-card" onKeyDown={e => {
        if (e.key === 'Escape' && !busy) { onClose(); return; }
        const tag = (e.target as HTMLElement).tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        const key = keypadKeyFor(e.key);
        if (key) press(key);
      }}>
        <div className="cash-book-heading">
          <h2 className="min-w-0 text-lg font-bold">{title}</h2>
          <Button variant="outline" disabled={busy} onClick={onClose}><X size={18} />Annulla</Button>
          <Button disabled={busy || !(amount > 0)} onClick={() => void submit()}>{busy ? 'Salvataggio…' : `Salva · ${euro(amount)}`}</Button>
        </div>
        {error && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">{error}</p>}

        <div className="cash-book-grid">
          <div className="cash-book-pad">
            <output className="cash-open-display" aria-label="Importo" aria-live="polite"><span>€</span><strong>{amountText || '0'}</strong></output>
            <CashKeypad onPress={press} className="cash-book-keys" />
          </div>

          <div className="grid content-start gap-3">
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Tipo di movimento">
              <Button variant={kind === 'float' ? 'default' : 'outline'} aria-pressed={kind === 'float'} className="cash-book-kind" onClick={() => switchKind('float')}>
                <ArrowUpCircle size={17} />Fondo cassa
              </Button>
              <Button variant={kind === 'expense' ? 'default' : 'outline'} aria-pressed={kind === 'expense'} className="cash-book-kind" onClick={() => switchKind('expense')}>
                <ArrowDownCircle size={17} />Spesa
              </Button>
              <Button variant={kind === 'withdrawal' ? 'default' : 'outline'} aria-pressed={kind === 'withdrawal'} className="cash-book-kind" onClick={() => switchKind('withdrawal')}>
                <Banknote size={17} />Prelievo
              </Button>
            </div>

            <div className="grid gap-1.5">
              <span className="text-sm font-bold">Causale</span>
              <div className="flex flex-wrap gap-2">
                {presets.map(preset => (
                  <Button key={preset} size="sm" variant={category === preset ? 'default' : 'outline'} aria-pressed={category === preset} onClick={() => setCategory(preset)}>
                    {preset}
                  </Button>
                ))}
              </div>
              <input
                type="text"
                aria-label="Causale"
                placeholder="Oppure scrivi una causale…"
                value={category}
                maxLength={80}
                onChange={e => setCategory(e.target.value)}
                className="cash-detail-input mt-1 text-sm"
              />
            </div>

            <label className="grid gap-1.5 text-sm font-bold">
              Note / Riferimento scontrino (facoltativo)
              <input
                type="text"
                placeholder="Es. Pane panificio, ricevuta n. 12…"
                value={note}
                maxLength={240}
                onChange={e => setNote(e.target.value)}
                className="cash-detail-input text-sm"
              />
            </label>
          </div>
        </div>
      </section>
    </div>
  );
}
