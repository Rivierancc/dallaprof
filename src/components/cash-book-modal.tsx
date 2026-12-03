import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowDownCircle, ArrowUpCircle, Banknote, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { addCashBookEntry } from '@/lib/cash-backoffice.functions';
import { CASH_BOOK_CATEGORIES, type CashBookKind } from '@/lib/cash-backoffice';

export function CashBookModal({
  initialKind = 'expense',
  onClose,
  onSaved,
}: {
  initialKind?: CashBookKind;
  onClose: () => void;
  onSaved: () => void;
}) {
  const saveEntry = useServerFn(addCashBookEntry);
  const [kind, setKind] = useState<CashBookKind>(initialKind);
  const [category, setCategory] = useState<string>(CASH_BOOK_CATEGORIES[initialKind][0] ?? 'Altro');
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const switchKind = (next: CashBookKind) => {
    setKind(next);
    setCategory(CASH_BOOK_CATEGORIES[next][0] ?? 'Altro');
    setError('');
  };

  const submit = async () => {
    const parsed = Number(amountText.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Inserisci un importo valido maggiore di zero.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await saveEntry({ data: { kind, category, amount: parsed, note } });
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossibile salvare il movimento.');
    } finally {
      setBusy(false);
    }
  };

  const presets = CASH_BOOK_CATEGORIES[kind];

  return (
    <div className="cash-modal-backdrop" role="dialog" aria-modal="true" aria-label="Registra movimento di cassa">
      <section className="cash-modal bg-card">
        <div className="flex items-center justify-between gap-3 border-b pb-4">
          <h2 className="text-xl font-bold">Registra movimento di cassa</h2>
          <Button variant="ghost" size="icon" aria-label="Chiudi" onClick={onClose}><X size={20} /></Button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <Button variant={kind === 'expense' ? 'default' : 'outline'} className="h-12 gap-1.5" onClick={() => switchKind('expense')}>
            <ArrowDownCircle size={17} />Acquisto
          </Button>
          <Button variant={kind === 'withdrawal' ? 'default' : 'outline'} className="h-12 gap-1.5" onClick={() => switchKind('withdrawal')}>
            <Banknote size={17} />Prelievo
          </Button>
          <Button variant={kind === 'float' ? 'default' : 'outline'} className="h-12 gap-1.5" onClick={() => switchKind('float')}>
            <ArrowUpCircle size={17} />Fondo cassa
          </Button>
        </div>

        <div className="mt-4 grid gap-4">
          <label className="grid gap-1.5 text-sm font-bold">
            Importo (€)
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              placeholder="Es. 25,50"
              value={amountText}
              onChange={e => setAmountText(e.target.value)}
              className="cash-detail-input text-xl font-bold"
            />
          </label>

          <div className="grid gap-1.5">
            <span className="text-sm font-bold">Causale</span>
            <div className="flex flex-wrap gap-2">
              {presets.map(preset => (
                <Button key={preset} size="sm" variant={category === preset ? 'default' : 'outline'} onClick={() => setCategory(preset)}>
                  {preset}
                </Button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Oppure scrivi una causale…"
              value={category}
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
              onChange={e => setNote(e.target.value)}
              className="cash-detail-input text-sm"
            />
          </label>

          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" disabled={busy} onClick={onClose}>Annulla</Button>
            <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Salvataggio…' : 'Salva movimento'}</Button>
          </div>
        </div>
      </section>
    </div>
  );
}