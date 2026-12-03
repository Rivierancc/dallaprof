import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ClipboardList, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cashReorderReport } from '@/lib/cash-bank.functions';
import { localDayIsoRange, ymdOf, type ReorderBucket, type ReorderGroup } from '@/lib/reorder-report';

type Preset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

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
  if (preset === 'week') {
    const w = new Date(now);
    w.setDate(w.getDate() - 6);
    return { from: ymdOf(w), to: today };
  }
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: ymdOf(first), to: today };
}

const GROUPS: { key: ReorderGroup; title: string; subtitle: string }[] = [
  { key: 'pani', title: 'Pani e basi', subtitle: 'Per il riordino di pane, piadine, schiacciate, toast e senza glutine' },
  { key: 'carni', title: 'Carni e materie prime', subtitle: 'Conteggia anche secondi piatti, menù combo ed extra aggiunti' },
  { key: 'dolci', title: 'Pancake e dolci', subtitle: 'Totale pezzi venduti per il riordino di pasticceria e colazioni' },
];

function BucketCard({ bucket }: { bucket: ReorderBucket }) {
  return (
    <article className="cash-reorder-card bg-card">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-bold">{bucket.label}</h3>
        <strong className="cash-reorder-count">{bucket.count}</strong>
      </div>
      {bucket.breakdown.length > 0 ? (
        <ul className="mt-3 space-y-1 border-t pt-2 text-sm text-muted-foreground">
          {bucket.breakdown.map(item => (
            <li key={item.name} className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate">{item.name}</span>
              <span className="font-semibold text-foreground">{item.count}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Nessun pezzo venduto</p>
      )}
    </article>
  );
}

export function CashReorderReport({ name, embedded = false }: { name: string; embedded?: boolean }) {
  const initial = rangeForPreset('today');
  const [preset, setPreset] = useState<Preset>('today');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);

  const applyPreset = (next: Exclude<Preset, 'custom'>) => {
    const r = rangeForPreset(next);
    setPreset(next);
    setFrom(r.from);
    setTo(r.to);
  };

  const { fromIso, toIso } = localDayIsoRange(from, to);
  const { data, isLoading, error } = useQuery({
    queryKey: ['cash-reorder-report', fromIso, toIso],
    queryFn: () => cashReorderReport({ data: { fromIso, toIso } }),
  });

  return (
    <div className={embedded ? 'space-y-4' : 'cash-bank cash-open-tabs bg-background text-foreground'}>
      <header className={embedded ? 'cash-bo-card bg-card flex flex-wrap items-center justify-between gap-4 print:hidden' : 'cash-open-header border-b bg-card print:hidden'}>
        {!embedded && (
          <Button asChild variant="outline" className="cash-command">
            <Link to="/cassa-banco"><ArrowLeft size={20} />Torna alla Cassa Banco</Link>
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <ClipboardList size={24} />Report riordino materie prime
          </h1>
          <p className="text-sm text-muted-foreground">
            {name || 'Locale'} · Vendite reali da Cassa Banco, Totem, Deliveroo e Just Eat
          </p>
        </div>
        <Button variant="outline" className="cash-command" onClick={() => window.print()}>
          <Printer size={18} />Stampa report
        </Button>
      </header>

      <div className={embedded ? 'cash-bo-card bg-card flex flex-wrap items-center justify-between gap-3 print:hidden' : 'cash-filter-bar border-b bg-card print:hidden'}>
        <div className="flex flex-wrap gap-2">
          <Button variant={preset === 'today' ? 'default' : 'outline'} onClick={() => applyPreset('today')}>Oggi</Button>
          <Button variant={preset === 'yesterday' ? 'default' : 'outline'} onClick={() => applyPreset('yesterday')}>Ieri</Button>
          <Button variant={preset === 'week' ? 'default' : 'outline'} onClick={() => applyPreset('week')}>Ultimi 7 giorni</Button>
          <Button variant={preset === 'month' ? 'default' : 'outline'} onClick={() => applyPreset('month')}>Questo mese</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="cash-date-field">
            <span>Dal</span>
            <input
              type="date"
              aria-label="Data inizio report"
              value={from}
              max={to}
              onChange={e => { if (e.target.value) { setFrom(e.target.value); setPreset('custom'); } }}
            />
          </label>
          <label className="cash-date-field">
            <span>Al</span>
            <input
              type="date"
              aria-label="Data fine report"
              value={to}
              min={from}
              onChange={e => { if (e.target.value) { setTo(e.target.value); setPreset('custom'); } }}
            />
          </label>
        </div>
      </div>

      <main className="cash-open-body space-y-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            Periodo: <strong>{from}</strong>{from !== to ? <> → <strong>{to}</strong></> : null}
          </p>
          {data && (
            <p className="text-sm text-muted-foreground">
              Calcolato su <strong>{data.salesCount}</strong> vendite ({data.itemsCount} prodotti totali)
            </p>
          )}
        </div>

        {isLoading && <p className="py-16 text-center text-muted-foreground">Calcolo del report in corso…</p>}
        {error && <p role="alert" className="py-16 text-center text-destructive">Impossibile calcolare il report riordino.</p>}

        {data && GROUPS.map(group => {
          const buckets = data.buckets.filter(b => b.group === group.key);
          return (
            <section key={group.key} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold">{group.title}</h2>
                <p className="text-sm text-muted-foreground">{group.subtitle}</p>
              </div>
              <div className="cash-reorder-grid">
                {buckets.map(bucket => <BucketCard key={bucket.key} bucket={bucket} />)}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}