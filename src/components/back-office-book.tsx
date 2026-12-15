import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowDownCircle, ArrowUpCircle, Ban, Banknote, CreditCard, Pencil, Plus, Printer, Trash2, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import { CashBookModal } from '@/components/cash-book-modal';
import { cashBackOfficeSummary, deleteCashBookEntry } from '@/lib/cash-backoffice.functions';
import { cashBookKindLabel, singleCashBookEntry, type CashBookEntry, type CashBookKind } from '@/lib/cash-backoffice';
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

export type BackOfficeBookSection = 'quadratura' | 'prima-nota' | 'resoconto';

export function BackOfficeBook({ section }: { section: BackOfficeBookSection }) {
  const qc = useQueryClient();
  const removeEntry = useServerFn(deleteCashBookEntry);
  const initial = rangeForPreset('today');
  const [preset, setPreset] = useState<Preset>('today');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [modal, setModal] = useState<{ kind: CashBookKind; entry?: CashBookEntry } | null>(null);
  const setModalKind = (kind: CashBookKind) => setModal({ kind });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const showDrawer = section === 'quadratura';
  const showBook = section === 'prima-nota';
  const showRevenue = section === 'resoconto';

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

  /** Tessera della Quadratura: un solo movimento di quel tipo si corregge, altrimenti se ne aggiunge uno. */
  const drawerTile = (kind: CashBookKind, label: string, value: string, tone: string) => {
    const only = singleCashBookEntry(entries, kind);
    return (
      <button type="button" className="cash-drawer-tile" aria-label={`${label}: ${only ? 'modifica' : 'aggiungi'}`} onClick={() => setModal(only ? { kind, entry: only } : { kind })}>
        <span className="block text-muted-foreground">{label}</span>
        <strong className={`text-base ${tone}`}>{value}</strong>
        <span className="cash-drawer-tile-hint print:hidden">{only ? <><Pencil size={12} />Tocca per modificare</> : <><Plus size={12} />Tocca per aggiungere</>}</span>
      </button>
    );
  };

  const movementList = entries.length === 0 ? (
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
            <div className="flex items-center gap-2">
              <strong className={`text-lg font-extrabold ${isIn ? 'text-primary' : 'text-destructive'}`}>
                {isIn ? '+' : '−'} {euro(entry.amount)}
              </strong>
              <div className="flex items-center gap-1 print:hidden">
                {confirmDeleteId === entry.id ? (
                  <>
                    <Button size="sm" variant="destructive" disabled={busyId === entry.id} onClick={() => void handleDelete(entry.id)}>Conferma</Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteId(null)}>No</Button>
                  </>
                ) : (
                  <>
                    <Button size="sm" variant="outline" aria-label={`Modifica movimento ${entry.category}`} onClick={() => setModal({ kind: entry.kind, entry })}>
                      <Pencil size={15} />Modifica
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Elimina movimento" onClick={() => setConfirmDeleteId(entry.id)}>
                      <Trash2 size={16} />
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="cash-bo-card bg-card print:hidden">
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
      </div>

      {isLoading ? (
        <p className="py-12 text-center text-muted-foreground">Caricamento resoconto incassi…</p>
      ) : error || !rev || !drawer ? (
        <p className="py-12 text-center text-destructive">Impossibile caricare il resoconto.</p>
      ) : (
        <>
          {rev.myposCount > 0 && <section className="cash-bo-card bg-card space-y-2" aria-label="Incassi myPOS BCC">
            <h2 className="text-xl font-bold">myPOS BCC</h2>
            <strong className="text-2xl font-extrabold">{euro(rev.mypos)}</strong>
            <p className="text-sm text-muted-foreground">{rev.myposCount} incassi nel periodo · separati da Carta / POS e dai contanti in cassetto.</p>
          </section>}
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
                <p className="text-sm text-muted-foreground">Saldo precedente + Entrate + Incassi contanti − Acquisti − Prelievi del periodo</p>
              </div>
              <div className="text-right">
                <span className="block text-xs font-bold uppercase text-muted-foreground">Contanti attesi alla fine del periodo</span>
                <strong className="text-3xl font-extrabold text-primary">{euro(drawer.expectedInDrawer)}</strong>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <span className="text-sm font-bold">Saldo riportato dai giorni precedenti</span>
              <strong className="text-xl font-extrabold">{euro(drawer.openingBalance)}</strong>
              <p className="w-full text-sm text-muted-foreground">Il saldo non si azzera chiudendo la cassa. Registra come prelievo il denaro che togli dal cassetto; come entrata solo quello che aggiungi, senza reinserire il saldo riportato.</p>
            </div>
            <div className="grid grid-cols-3 gap-2 border-t pt-3 print:hidden">
              <Button variant="outline" className="cash-bo-command" onClick={() => setModalKind('float')}><ArrowUpCircle size={18} /><span>Fondo cassa</span></Button>
              <Button variant="outline" className="cash-bo-command" onClick={() => setModalKind('expense')}><ArrowDownCircle size={18} /><span>Spesa contanti</span></Button>
              <Button variant="outline" className="cash-bo-command" onClick={() => setModalKind('withdrawal')}><Banknote size={18} /><span>Prelievo</span></Button>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t pt-3 text-sm sm:grid-cols-4">
              {drawerTile('float', 'Fondo cassa / Entrate', `+ ${euro(drawer.floatIn)}`, '')}
              <div className="cash-drawer-tile cash-drawer-tile-static"><span className="block text-muted-foreground">Incassi contanti</span><strong className="text-base text-primary">+ {euro(drawer.cashSales)}</strong><span className="cash-drawer-tile-hint print:hidden">Dalle vendite</span></div>
              {drawerTile('expense', 'Acquisti in contanti', `− ${euro(drawer.expenses)}`, 'text-destructive')}
              {drawerTile('withdrawal', 'Prelievi di cassa', `− ${euro(drawer.withdrawals)}`, 'text-destructive')}
            </div>
            <div className="border-t pt-3">
              <h3 className="mb-1 text-base font-bold">Movimenti del periodo</h3>
              {movementList}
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

            {movementList}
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
      )}

      {modal && (
        <CashBookModal
          key={modal.entry?.id ?? modal.kind}
          initialKind={modal.kind}
          {...(modal.entry ? { entry: modal.entry } : {})}
          onClose={() => setModal(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}