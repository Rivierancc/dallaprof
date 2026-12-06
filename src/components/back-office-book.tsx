import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowDownCircle, ArrowUpCircle, Ban, Banknote, ChevronDown, ChevronUp, CreditCard, FileText, Plus, Printer, Trash2, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import { CashBookModal } from '@/components/cash-book-modal';
import { cashBackOfficeSummary, deleteCashBookEntry } from '@/lib/cash-backoffice.functions';
import { cashBookKindLabel, type CashBookKind } from '@/lib/cash-backoffice';
import { cashMethodLabel } from '@/lib/cash-bank';
import { localDayIsoRange, ymdOf } from '@/lib/reorder-report';
import { euro } from '@/lib/menu';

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

export function BackOfficeBook() {
  const qc = useQueryClient();
  const removeEntry = useServerFn(deleteCashBookEntry);
  const initial = rangeForPreset('today');
  const [preset, setPreset] = useState<Preset>('today');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [modalKind, setModalKind] = useState<CashBookKind | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showBook, setShowBook] = useState(false);
  const [showRevenue, setShowRevenue] = useState(false);
  const hasOpenSection = showDrawer || showBook || showRevenue;

  const applyPreset = (next: Exclude<Preset, 'custom'>) => {
    const r = rangeForPreset(next);
    setPreset(next);
    setFrom(r.from);
    setTo(r.to);
  };

  const { fromIso, toIso } = localDayIsoRange(from, to);
  const { data, isLoading, error } = useQuery({
    queryKey: ['cash-backoffice-summary', fromIso, toIso],
    queryFn: () => cashBackOfficeSummary({ data: { fromIso, toIso } }),
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: ['cash-backoffice-summary'] });

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await removeEntry({ data: { id } });
      setConfirmDeleteId(null);
      refresh();
    } finally {
      setBusyId(null);
    }
  };

  const rev = data?.revenue;
  const drawer = data?.drawer;
  const entries = data?.bookEntries ?? [];
  const voidEntries = data?.voidEntries ?? [];
  const voidTotal = voidEntries.reduce((s, v) => s + v.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 print:hidden">
        <Button variant={showDrawer ? 'default' : 'outline'} aria-expanded={showDrawer} aria-controls="back-office-drawer" onClick={() => setShowDrawer(value => !value)}>
          <Wallet size={18} />Quadratura cassetto{showDrawer ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </Button>
        <Button variant={showBook ? 'default' : 'outline'} aria-expanded={showBook} aria-controls="back-office-book" onClick={() => setShowBook(value => !value)}>
          <FileText size={18} />Prima Nota{showBook ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </Button>
        <Button variant={showRevenue ? 'default' : 'outline'} aria-expanded={showRevenue} aria-controls="back-office-revenue" onClick={() => setShowRevenue(value => !value)}>
          <Banknote size={18} />Resoconto{showRevenue ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </Button>
      </div>
      {hasOpenSection && <div className="cash-bo-card bg-card print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant={preset === 'today' ? 'default' : 'outline'} onClick={() => applyPreset('today')}>Oggi</Button>
            <Button size="sm" variant={preset === 'yesterday' ? 'default' : 'outline'} onClick={() => applyPreset('yesterday')}>Ieri</Button>
            <Button size="sm" variant={preset === 'week' ? 'default' : 'outline'} onClick={() => applyPreset('week')}>Ultimi 7 giorni</Button>
            <Button size="sm" variant={preset === 'month' ? 'default' : 'outline'} onClick={() => applyPreset('month')}>Questo mese</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cash-date-field"><span>Dal</span><input type="date" value={from} onChange={e => { setPreset('custom'); setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} /></label>
            <label className="cash-date-field"><span>Al</span><input type="date" value={to} min={from} onChange={e => { setPreset('custom'); setTo(e.target.value); }} /></label>
            <Button size="sm" variant="outline" onClick={() => window.print()}><Printer size={16} />Stampa</Button>
          </div>
        </div>
      </div>}

      {hasOpenSection && (isLoading ? (
        <p className="py-12 text-center text-muted-foreground">Caricamento resoconto incassi…</p>
      ) : error || !rev || !drawer ? (
        <p className="py-12 text-center text-destructive">Impossibile caricare il resoconto.</p>
      ) : (
        <>
          {showRevenue && <section id="back-office-revenue" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">Resoconto incassi del periodo</h2>
              <p className="text-lg font-extrabold text-primary">
                Totale generale: {euro(rev.total)}{' '}
                <span className="text-sm font-normal text-muted-foreground">
                  ({rev.totalCount} incassi{voidEntries.length > 0 ? ` · ${voidEntries.length} stornati −${euro(voidTotal)}` : ''})
                </span>
              </p>
            </div>
            <div className="cash-bo-metrics">
              <article className="cash-bo-metric bg-card">
                <div className="flex items-center justify-between text-sm font-bold text-muted-foreground"><span>Contanti</span><Banknote size={18} className="text-primary" /></div>
                <strong className="text-2xl font-extrabold">{euro(rev.cash)}</strong>
                <span className="text-xs text-muted-foreground">{rev.cashCount} incassi</span>
              </article>
              <article className="cash-bo-metric bg-card">
                <div className="flex items-center justify-between text-sm font-bold text-muted-foreground"><span>Carta / POS</span><CreditCard size={18} className="text-primary" /></div>
                <strong className="text-2xl font-extrabold">{euro(rev.card)}</strong>
                <span className="text-xs text-muted-foreground">{rev.cardCount} incassi</span>
              </article>
              <article className="cash-bo-metric cash-bo-metric-deliveroo">
                <div className="flex items-center justify-between text-sm font-bold"><span>Deliveroo</span><DeliverooIcon size={18} /></div>
                <strong className="text-2xl font-extrabold">{euro(rev.deliveroo)}</strong>
                <span className="text-xs opacity-80">{rev.deliverooCount} ordini</span>
              </article>
              <article className="cash-bo-metric cash-bo-metric-justeat">
                <div className="flex items-center justify-between text-sm font-bold"><span>Just Eat</span><JustEatIcon size={18} /></div>
                <strong className="text-2xl font-extrabold">{euro(rev.justeat)}</strong>
                <span className="text-xs opacity-80">{rev.justeatCount} ordini</span>
              </article>
            </div>
          </section>}

          {showDrawer && <section id="back-office-drawer" className="cash-bo-card bg-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-bold"><Wallet size={20} className="text-primary" />Quadratura cassetto contanti</h2>
                <p className="text-sm text-muted-foreground">Fondo cassa + Incassi contanti − Acquisti in contanti − Prelievi</p>
              </div>
              <div className="text-right">
                <span className="block text-xs font-bold uppercase text-muted-foreground">Contanti attesi in cassetto</span>
                <strong className="text-3xl font-extrabold text-primary">{euro(drawer.expectedInDrawer)}</strong>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t pt-3 text-sm sm:grid-cols-4">
              <div><span className="block text-muted-foreground">Fondo cassa / Entrate</span><strong className="text-base">+ {euro(drawer.floatIn)}</strong></div>
              <div><span className="block text-muted-foreground">Incassi contanti</span><strong className="text-base text-primary">+ {euro(drawer.cashSales)}</strong></div>
              <div><span className="block text-muted-foreground">Acquisti in contanti</span><strong className="text-base text-destructive">− {euro(drawer.expenses)}</strong></div>
              <div><span className="block text-muted-foreground">Prelievi di cassa</span><strong className="text-base text-destructive">− {euro(drawer.withdrawals)}</strong></div>
            </div>
          </section>}

          {showBook && <section id="back-office-book" className="cash-bo-card bg-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Prima Nota Cassa (Cash Book)</h2>
                <p className="text-sm text-muted-foreground">Acquisti pagati in contanti, prelievi e fondo cassa del periodo</p>
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                <Button onClick={() => setModalKind('expense')}><Plus size={18} />Acquisto contanti</Button>
                <Button variant="outline" onClick={() => setModalKind('withdrawal')}><Banknote size={18} />Prelievo</Button>
                <Button variant="outline" onClick={() => setModalKind('float')}><ArrowUpCircle size={18} />Fondo cassa</Button>
              </div>
            </div>

            {entries.length === 0 ? (
              <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                Nessun movimento registrato in Prima Nota nel periodo selezionato.
              </p>
            ) : (
              <div className="divide-y">
                {entries.map(entry => {
                  const isIn = entry.kind === 'float';
                  return (
                    <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={`mt-0.5 rounded-full p-1.5 ${isIn ? 'bg-accent text-accent-foreground' : 'bg-destructive/10 text-destructive'}`}>
                          {isIn ? <ArrowUpCircle size={18} /> : <ArrowDownCircle size={18} />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-base">{entry.category}</strong>
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground">{cashBookKindLabel(entry.kind)}</span>
                          </div>
                          {entry.note && <p className="text-sm text-muted-foreground">{entry.note}</p>}
                          <p className="text-xs text-muted-foreground">
                            {new Date(entry.occurredAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <strong className={`text-lg font-extrabold ${isIn ? 'text-primary' : 'text-destructive'}`}>
                          {isIn ? '+' : '−'} {euro(entry.amount)}
                        </strong>
                        <div className="print:hidden">
                          {confirmDeleteId === entry.id ? (
                            <div className="flex items-center gap-1">
                              <Button size="sm" variant="destructive" disabled={busyId === entry.id} onClick={() => void handleDelete(entry.id)}>Conferma</Button>
                              <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>No</Button>
                            </div>
                          ) : (
                            <Button size="icon" variant="ghost" aria-label="Elimina movimento" onClick={() => setConfirmDeleteId(entry.id)}>
                              <Trash2 size={16} />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>}

          {showRevenue && voidEntries.length > 0 && (
            <section className="cash-bo-card bg-card space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="flex items-center gap-2 text-xl font-bold text-destructive">
                  <Ban size={20} />Scontrini annullati / stornati
                </h2>
                <strong className="text-lg font-extrabold text-destructive">− {euro(voidTotal)}</strong>
              </div>
              <div className="divide-y">
                {voidEntries.map(v => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-bold">{v.reason} <span className="font-normal text-muted-foreground">· {cashMethodLabel(v.method)} · {v.mode === 'fiscal' ? 'Fiscale RT' : 'Gestionale'}</span></p>
                      <p className="text-xs text-muted-foreground">
                        {v.confirmedAt ? new Date(v.confirmedAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                        {v.evidence ? ` · ${v.evidence}` : ''}
                      </p>
                    </div>
                    <strong className="text-base font-extrabold text-destructive">− {euro(v.amount)}</strong>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ))}

      {modalKind && (
        <CashBookModal
          initialKind={modalKind}
          onClose={() => setModalKind(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}