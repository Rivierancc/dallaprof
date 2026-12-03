import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Monitor, Printer, ReceiptText, Search, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cashSoldHistory, type CashSoldEntry } from '@/lib/cash-bank.functions';
import { cashLineNotes, cashMethodLabel } from '@/lib/cash-bank';
import { localDayIsoRange, ymdOf } from '@/lib/reorder-report';
import { euro } from '@/lib/menu';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import type { CashReceipt } from '@/lib/epson';

type Preset = 'today' | 'yesterday' | 'week' | 'custom';

function rangeForPreset(preset: Exclude<Preset, 'custom'>): { from: string; to: string } {
  const now = new Date();
  const today = ymdOf(now);
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const d = ymdOf(y);
    return { from: d, to: d };
  }
  const w = new Date(now);
  w.setDate(w.getDate() - 6);
  return { from: ymdOf(w), to: today };
}

export function CashSoldHistory({
  onClose,
  onReprint,
  embedded = false,
}: {
  onClose: () => void;
  onReprint: (receipt: CashReceipt) => Promise<void>;
  embedded?: boolean;
}) {
  const initial = rangeForPreset('today');
  const [preset, setPreset] = useState<Preset>('today');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CashSoldEntry | null>(null);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selected) setSelected(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, selected]);

  const { fromIso, toIso } = localDayIsoRange(from, to);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['cash-sold-history', fromIso, toIso],
    queryFn: () => cashSoldHistory({ data: { fromIso, toIso } }),
  });

  const applyPreset = (next: Exclude<Preset, 'custom'>) => {
    const r = rangeForPreset(next);
    setPreset(next);
    setFrom(r.from);
    setTo(r.to);
    setSelected(null);
  };

  const q = query.trim().toLocaleLowerCase('it');
  const filtered = data.filter(entry => {
    if (!q) return true;
    const inRef = entry.reference.toLocaleLowerCase('it').includes(q);
    const inMethod = cashMethodLabel(entry.method).toLocaleLowerCase('it').includes(q);
    const inAmount = entry.amount.toFixed(2).replace('.', ',').includes(q);
    const inItems = entry.items.some(l => l.name.toLocaleLowerCase('it').includes(q));
    return inRef || inMethod || inAmount || inItems;
  });

  const totalRevenue = filtered.reduce((sum, e) => sum + e.amount, 0);

  const handlePrint = async (entry: CashSoldEntry) => {
    setPrinting(true);
    try {
      await onReprint({
        reference: entry.reference,
        method: entry.method,
        amount: entry.amount,
        subtotal: entry.amount + entry.discount - entry.fee,
        discount: entry.discount,
        fee: entry.fee,
        remaining: 0,
        total: entry.amount,
        created_at: entry.paidAt,
        lines: entry.items.map(l => ({ name: l.name, qty: l.qty, price: l.price, notes: cashLineNotes(l) })),
      });
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className={embedded ? 'space-y-4' : 'cash-bank cash-open-tabs bg-background text-foreground'}>
      <header className={embedded ? 'cash-bo-card bg-card flex flex-wrap items-center justify-between gap-4' : 'cash-open-header border-b bg-card'}>
        {!embedded && (
          <Button variant="outline" className="cash-command" onClick={onClose}>
            <ArrowLeft size={20} />Torna alla cassa
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{embedded ? 'Archivio ordini chiusi' : 'Cronologia venduti'}</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? 'vendita' : 'vendite'} · Totale <strong>{euro(totalRevenue)}</strong>
          </p>
        </div>
        <label className="cash-search">
          <Search size={18} />
          <input
            aria-label="Cerca vendita"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Cerca ordine, prodotto, importo…"
          />
        </label>
      </header>

      <div className={embedded ? 'cash-bo-card bg-card flex flex-wrap items-center justify-between gap-3' : 'cash-filter-bar border-b bg-card'}>
        <div className="flex flex-wrap gap-2">
          <Button variant={preset === 'today' ? 'default' : 'outline'} onClick={() => applyPreset('today')}>Oggi</Button>
          <Button variant={preset === 'yesterday' ? 'default' : 'outline'} onClick={() => applyPreset('yesterday')}>Ieri</Button>
          <Button variant={preset === 'week' ? 'default' : 'outline'} onClick={() => applyPreset('week')}>Ultimi 7 giorni</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="cash-date-field">
            <span>Dal</span>
            <input
              type="date"
              aria-label="Data inizio"
              value={from}
              max={to}
              onChange={e => { if (e.target.value) { setFrom(e.target.value); setPreset('custom'); } }}
            />
          </label>
          <label className="cash-date-field">
            <span>Al</span>
            <input
              type="date"
              aria-label="Data fine"
              value={to}
              min={from}
              onChange={e => { if (e.target.value) { setTo(e.target.value); setPreset('custom'); } }}
            />
          </label>
        </div>
      </div>

      <main className="cash-open-body">
        {isLoading && <p className="py-16 text-center text-muted-foreground">Caricamento vendite…</p>}
        {error && <p role="alert" className="py-16 text-center text-destructive">Impossibile caricare la cronologia.</p>}
        {!isLoading && !error && !filtered.length && (
          <div className="py-16 text-center text-muted-foreground">
            <ReceiptText size={42} className="mx-auto mb-3 opacity-50" />
            <p>Nessuna vendita trovata in questo periodo.</p>
          </div>
        )}
        <div className="cash-open-grid">
          {filtered.map(entry => {
            const isDeliveroo = entry.method === 'deliveroo';
            const isJustEat = entry.method === 'justeat';
            const cardClass = isJustEat
              ? 'cash-open-card cash-open-card-justeat'
              : isDeliveroo
                ? 'cash-open-card cash-open-card-deliveroo'
                : entry.source === 'totem'
                  ? 'cash-open-card cash-open-card-totem'
                  : 'cash-open-card cash-open-card-shop';
            return (
              <article key={`${entry.source}-${entry.id}`} className={cardClass}>
                <div className="cash-open-reference border-b">
                  <div className="min-w-0">
                    {entry.source === 'totem' && <span className="cash-totem-tag"><Monitor size={15} />Totem</span>}
                    {isDeliveroo && <span className="cash-delivery-tag"><DeliverooIcon size={15} />Deliveroo</span>}
                    {isJustEat && <span className="cash-justeat-tag"><JustEatIcon size={15} />Just Eat</span>}
                    {entry.source === 'banco' && !isDeliveroo && !isJustEat && (
                      <span className="cash-totem-tag"><Store size={15} />Banco</span>
                    )}
                    <h2 className="text-xl font-bold">{entry.reference}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(entry.paidAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      {' · '}
                      {cashMethodLabel(entry.method)}
                      {' · '}
                      {entry.dineOption === 'asporto' ? 'Asporto' : 'Al banco'}
                    </p>
                  </div>
                  <strong className="cash-open-amount">{euro(entry.amount)}</strong>
                </div>

                <ul className="cash-open-items">
                  {entry.items.map((line, idx) => (
                    <li key={`${line.id}-${idx}`} className="cash-open-item">
                      <div className="cash-open-item-title">
                        <strong>{line.qty} × {line.name}</strong>
                        <span>{euro(line.price * line.qty)}</span>
                      </div>
                      {cashLineNotes(line).length > 0 && (
                        <p className="text-sm text-muted-foreground">{cashLineNotes(line).join(' · ')}</p>
                      )}
                      {line.note && <p className="text-sm text-muted-foreground">Nota: {line.note}</p>}
                    </li>
                  ))}
                </ul>

                {(entry.discount > 0 || entry.fee > 0) && (
                  <div className="cash-justeat-breakdown">
                    {entry.discount > 0 && <div><span>Sconto</span><span>−{euro(entry.discount)}</span></div>}
                    {entry.fee > 0 && <div><span>Commissione</span><span>+{euro(entry.fee)}</span></div>}
                  </div>
                )}

                <Button variant="outline" disabled={printing} className="cash-open-select" onClick={() => void handlePrint(entry)}>
                  <span>Ristampa ricevuta</span>
                  <Printer size={18} />
                </Button>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}