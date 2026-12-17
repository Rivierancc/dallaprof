import { fiscalLineItems } from '@/lib/cash-open-item';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AlertTriangle, ArrowLeft, ArrowLeftRight, Ban, CircleCheck, Monitor, Printer, ReceiptText, Search, Store, Trash2, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cashArchivedHistory, cashSoldHistory, changeCashPaymentMethod, deleteCashTab, setCashPaymentFiscal, type CashArchivedEntry, type CashSoldEntry } from '@/lib/cash-bank.functions';
import { cashQueryOptions } from '@/lib/cash-bank-query';
import { cashLineNotes, cashMethodLabel } from '@/lib/cash-bank';
import { localDayIsoRange, ymdOf } from '@/lib/reorder-report';
import { euro } from '@/lib/menu';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import type { CashReceipt } from '@/lib/epson';
import { CashDeleteSlide } from '@/components/cash-delete-slide';
import { CashVoidModal } from '@/components/cash-void-modal';
import { canDeleteNonFiscalVoidedCashPayment, netHistoryAmount } from '@/lib/cash-receipt-void';
import { deleteNonFiscalVoidedCashPayment } from '@/lib/cash-receipt-void.functions';
import { fiscalConfigKey, fiscalMethodFor, isFiscalModeActive, readFiscalConfig } from '@/lib/epson-fiscal';
import { emitFiscalReceiptSafe } from '@/lib/fiscal-retry';
import { canEmitFiscalLater, fiscalDocumentLabel } from '@/lib/cash-fiscal-status';
import { changeableCashMethods, type CashMethod } from '@/lib/cash-payment-method';

type Preset = 'today' | 'yesterday' | 'week' | 'custom';
type HistoryView = 'paid' | 'archived';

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
  const [view, setView] = useState<HistoryView>('paid');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CashSoldEntry | null>(null);
  const [printing, setPrinting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CashArchivedEntry | null>(null);
  const [voidDeleteTarget, setVoidDeleteTarget] = useState<CashSoldEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [voidTarget, setVoidTarget] = useState<CashSoldEntry | null>(null);
  const [notice, setNotice] = useState('');
  const qc = useQueryClient();
  const removeTab = useServerFn(deleteCashTab);
  const removeVoidedPayment = useServerFn(deleteNonFiscalVoidedCashPayment);
  const markFiscal = useServerFn(setCashPaymentFiscal);
  const [fiscalTarget, setFiscalTarget] = useState<string | null>(null);
  const [fiscalBusy, setFiscalBusy] = useState(false);
  const changeMethod = useServerFn(changeCashPaymentMethod);
  const [methodTarget, setMethodTarget] = useState<string | null>(null);
  const [methodBusy, setMethodBusy] = useState(false);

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
  const { data: archived = [], isLoading: archivedLoading, error: archivedError } = useQuery({
    queryKey: ['cash-archived-history', fromIso, toIso],
    queryFn: () => cashArchivedHistory({ data: { fromIso, toIso } }),
    enabled: view === 'archived',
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
  const filteredArchived = archived.filter(entry => {
    if (!q) return true;
    const inRef = entry.reference.toLocaleLowerCase('it').includes(q);
    const inAmount = entry.total.toFixed(2).replace('.', ',').includes(q);
    const inItems = entry.items.some(l => l.name.toLocaleLowerCase('it').includes(q));
    return inRef || inAmount || inItems;
  });

  const totalRevenue = filtered.reduce((sum, e) => sum + netHistoryAmount(e.amount, e.voided), 0);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setNotice('');
    try {
      await removeTab({ data: { id: deleteTarget.id, kind: deleteTarget.kind } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['cash-archived-history', fromIso, toIso] }),
        qc.invalidateQueries({ queryKey: cashQueryOptions.queryKey }),
      ]);
      setNotice(`«${deleteTarget.reference}» eliminato definitivamente dal sistema.`);
      setDeleteTarget(null);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Eliminazione non riuscita.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteVoidedPayment = async () => {
    if (!voidDeleteTarget || deleting) return;
    setDeleting(true);
    setNotice('');
    try {
      await removeVoidedPayment({ data: { paymentId: voidDeleteTarget.id } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['cash-sold-history'] }),
        qc.invalidateQueries({ queryKey: ['cash-archived-history'] }),
        qc.invalidateQueries({ queryKey: ['cash-backoffice-summary'] }),
        qc.invalidateQueries({ queryKey: cashQueryOptions.queryKey }),
      ]);
      setNotice(`«${voidDeleteTarget.reference}» eliminato definitivamente dall’archivio.`);
      setVoidDeleteTarget(null);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Eliminazione definitiva non riuscita.');
      setVoidDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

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

  const emitFiscalLater = async (entry: CashSoldEntry) => {
    if (fiscalBusy || !canEmitFiscalLater(entry)) return;
    const cfg = readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)));
    if (!isFiscalModeActive(cfg)) {
      setFiscalTarget(null);
      setNotice('Su questo dispositivo la modalità fiscale non è attiva: attivala in Stampanti & Fiscale prima di emettere lo scontrino.');
      return;
    }
    setFiscalBusy(true);
    try {
      const attempt = await emitFiscalReceiptSafe(
        cfg,
        { items: fiscalLineItems(entry.items), total: entry.amount },
        fiscalMethodFor(entry.method),
        window.location.protocol === 'https:',
        entry.reference,
      );
      if (attempt.ok) {
        await markFiscal({ data: { paymentId: entry.id, kind: entry.kind === 'table' ? 'table' : 'payment', status: 'emitted', document: fiscalDocumentLabel(attempt.reply) } });
        setNotice(`Scontrino fiscale emesso per ${entry.reference} (${euro(entry.amount)}).`);
      } else {
        await markFiscal({ data: { paymentId: entry.id, kind: entry.kind === 'table' ? 'table' : 'payment', status: 'failed' } }).catch(() => undefined);
        setNotice(attempt.pending.stage === 'post_send'
          ? `Scontrino non confermato dalla stampante: ${attempt.pending.error} Controlla il rotolo prima di riprovare, per non emetterne due.`
          : `Scontrino fiscale non emesso: ${attempt.pending.error}`);
      }
      await qc.invalidateQueries({ queryKey: ['cash-sold-history'] });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Scontrino fiscale non emesso.');
    } finally {
      setFiscalBusy(false);
      setFiscalTarget(null);
    }
  };

  const applyMethod = async (entry: CashSoldEntry, method: CashMethod) => {
    if (methodBusy) return;
    setMethodBusy(true);
    try {
      await changeMethod({ data: { id: entry.id, kind: entry.kind, method } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['cash-sold-history'] }),
        qc.invalidateQueries({ queryKey: ['cash-backoffice-summary'] }),
      ]);
      setNotice(`${entry.reference} (${euro(entry.amount)}): pagamento spostato da ${cashMethodLabel(entry.method)} a ${cashMethodLabel(method)}.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Metodo di pagamento non modificato.');
    } finally {
      setMethodBusy(false);
      setMethodTarget(null);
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
            {view === 'paid'
              ? <>{filtered.length} {filtered.length === 1 ? 'vendita' : 'vendite'} · Totale <strong>{euro(totalRevenue)}</strong></>
              : <>{filteredArchived.length} {filteredArchived.length === 1 ? 'conto archiviato o annullato' : 'conti archiviati o annullati'} (non incassati)</>}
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
          <Button variant={view === 'paid' ? 'default' : 'outline'} onClick={() => setView('paid')}>Incassati</Button>
          <Button variant={view === 'archived' ? 'default' : 'outline'} onClick={() => setView('archived')}>Archiviati / Annullati</Button>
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
        {notice && (
          <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm font-semibold">
            <span>{notice}</span>
            <Button size="sm" variant="ghost" onClick={() => setNotice('')}>OK</Button>
          </div>
        )}
        {view === 'paid' && isLoading && <p className="py-16 text-center text-muted-foreground">Caricamento vendite…</p>}
        {view === 'paid' && error && <p role="alert" className="py-16 text-center text-destructive">Impossibile caricare la cronologia.</p>}
        {view === 'paid' && !isLoading && !error && !filtered.length && (
          <div className="py-16 text-center text-muted-foreground">
            <ReceiptText size={42} className="mx-auto mb-3 opacity-50" />
            <p>Nessuna vendita trovata in questo periodo.</p>
          </div>
        )}
        {view === 'archived' && archivedLoading && <p className="py-16 text-center text-muted-foreground">Caricamento conti archiviati…</p>}
        {view === 'archived' && archivedError && <p role="alert" className="py-16 text-center text-destructive">Impossibile caricare i conti archiviati.</p>}
        {view === 'archived' && !archivedLoading && !archivedError && !filteredArchived.length && (
          <div className="py-16 text-center text-muted-foreground">
            <Ban size={42} className="mx-auto mb-3 opacity-50" />
            <p>Nessun conto archiviato o annullato in questo periodo.</p>
          </div>
        )}
        <div className="cash-open-grid">
          {view === 'paid' && filtered.map(entry => {
            const isDeliveroo = entry.method === 'deliveroo';
            const isJustEat = entry.method === 'justeat';
            const isVoided = entry.voided?.status === 'confirmed';
            const isVoidPending = entry.voided?.status === 'pending';
            const cardClass = isJustEat
              ? 'cash-open-card cash-open-card-justeat'
              : isDeliveroo
                ? 'cash-open-card cash-open-card-deliveroo'
                : entry.source === 'totem' || entry.source === 'sala'
                  ? 'cash-open-card cash-open-card-totem'
                  : 'cash-open-card cash-open-card-shop';
            return (
              <article key={`${entry.kind}-${entry.id}`} className={cardClass}>
                <div className="cash-open-reference border-b">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {entry.source === 'totem' && <span className="cash-totem-tag"><Monitor size={15} />Totem</span>}
                      {entry.source === 'sala' && <span className="cash-totem-tag"><Utensils size={15} />Sala</span>}
                      {isDeliveroo && <span className="cash-delivery-tag"><DeliverooIcon size={15} />Deliveroo</span>}
                      {isJustEat && <span className="cash-justeat-tag"><JustEatIcon size={15} />Just Eat</span>}
                      {entry.source === 'banco' && !isDeliveroo && !isJustEat && (
                        <span className="cash-totem-tag"><Store size={15} />Banco</span>
                      )}
                      {isVoided && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-bold text-destructive-foreground">
                          <Ban size={12} />Annullato / Stornato
                        </span>
                      )}
                      {isVoidPending && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                          <Ban size={12} />Annullo in attesa
                        </span>
                      )}
                      {entry.fiscalStatus === 'failed' && !entry.voided && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-bold text-destructive">
                          <AlertTriangle size={12} />Scontrino fiscale non emesso
                        </span>
                      )}
                      {entry.fiscalStatus === 'emitted' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-bold text-success">
                          <CircleCheck size={12} />Scontrino fiscale emesso{entry.fiscalDocument ? ` · ${entry.fiscalDocument}` : ''}
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl font-bold">{entry.reference}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(entry.paidAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      {' · '}
                      {cashMethodLabel(entry.method)}
                      {' · '}
                      {entry.dineOption === 'asporto' ? 'Asporto' : 'Qui'}
                    </p>
                  </div>
                  <strong className={`cash-open-amount ${isVoided ? 'line-through opacity-60' : ''}`}>{euro(entry.amount)}</strong>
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

                {isVoided && entry.voided && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    <strong>Stornato il {entry.voided.confirmedAt ? new Date(entry.voided.confirmedAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}</strong>
                    {' · '}
                    {entry.voided.reason}
                    {entry.voided.evidence ? ` (${entry.voided.evidence})` : ''}
                  </div>
                )}

                {canEmitFiscalLater(entry) && (fiscalTarget === entry.id ? (
                  <div role="alertdialog" aria-label="Conferma emissione scontrino fiscale" className="rounded-lg border-2 border-destructive/60 bg-destructive/5 p-3 space-y-2">
                    <p className="text-sm font-bold">Emettere ora lo scontrino fiscale da {euro(entry.amount)}?</p>
                    <p className="text-xs text-muted-foreground">Fallo solo se per questo incasso non è già uscito: uno scontrino fiscale emesso non si può cancellare, solo annullare.</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="destructive" disabled={fiscalBusy} onClick={() => void emitFiscalLater(entry)}>
                        {fiscalBusy ? 'Invio alla stampante…' : 'Conferma emissione'}
                      </Button>
                      <Button size="sm" variant="outline" disabled={fiscalBusy} onClick={() => setFiscalTarget(null)}>Annulla</Button>
                    </div>
                  </div>
                ) : (
                  <Button className="cash-open-select w-full" disabled={fiscalBusy} onClick={() => setFiscalTarget(entry.id)}>
                    <span>Emetti scontrino fiscale</span>
                    <ReceiptText size={18} />
                  </Button>
                ))}

                {methodTarget === `${entry.kind}-${entry.id}` && (
                  <div role="group" aria-label={`Nuovo metodo di pagamento per ${entry.reference}`} className="rounded-lg border-2 border-primary/50 bg-primary/5 p-3 space-y-2">
                    <p className="text-sm font-bold">Ora è registrato come {cashMethodLabel(entry.method)}. Spostalo su:</p>
                    <div className="flex flex-wrap gap-2">
                      {changeableCashMethods(entry).map(m => (
                        <Button key={m} size="sm" disabled={methodBusy} onClick={() => void applyMethod(entry, m)}>{cashMethodLabel(m)}</Button>
                      ))}
                      <Button size="sm" variant="outline" disabled={methodBusy} onClick={() => setMethodTarget(null)}>Annulla</Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Cambia solo la voce in cui l’incasso è conteggiato: l’importo resta {euro(entry.amount)}.
                      {entry.fiscalStatus === 'emitted' ? ' Lo scontrino fiscale già emesso resta con il metodo stampato in origine.' : ''}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {changeableCashMethods(entry).length > 0 && methodTarget !== `${entry.kind}-${entry.id}` && (
                    <Button variant="outline" disabled={methodBusy} className="cash-open-select flex-1" onClick={() => setMethodTarget(`${entry.kind}-${entry.id}`)}>
                      <span>Cambia metodo</span>
                      <ArrowLeftRight size={18} />
                    </Button>
                  )}
                  <Button variant="outline" disabled={printing} className="cash-open-select flex-1" onClick={() => void handlePrint(entry)}>
                    <span>Ristampa ricevuta</span>
                    <Printer size={18} />
                  </Button>
                  {!isVoided && entry.kind !== 'table' && (
                    <Button variant="outline" className="cash-open-select cash-delete-btn flex-1" onClick={() => setVoidTarget(entry)}>
                      <span>{isVoidPending ? 'Completa annullo' : 'Annulla scontrino'}</span>
                      <Ban size={18} />
                    </Button>
                  )}
                  {canDeleteNonFiscalVoidedCashPayment(entry) && (
                    <Button variant="outline" disabled={deleting} className="cash-open-select cash-delete-btn flex-1" onClick={() => setVoidDeleteTarget(entry)}>
                      <span>Elimina definitivamente</span>
                      <Trash2 size={18} />
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
          {view === 'archived' && filteredArchived.map(entry => (
            <article key={`${entry.kind}-${entry.id}`} className="cash-open-card cash-open-card-totem">
              <div className="cash-open-reference border-b">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {entry.source === 'totem'
                      ? <span className="cash-totem-tag"><Monitor size={15} />Totem</span>
                      : <span className="cash-totem-tag"><Store size={15} />Banco</span>}
                    <span className="cash-kitchen-tag cash-kitchen-pending"><Ban size={12} />Non incassato</span>
                  </div>
                  <h2 className="text-xl font-bold">{entry.reference}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {new Date(entry.archivedAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    {' · '}
                    {entry.dineOption === 'asporto' ? 'Asporto' : 'Qui'}
                  </p>
                </div>
                <strong className="cash-open-amount">{euro(entry.total)}</strong>
              </div>
              <ul className="cash-open-items">
                {entry.items.length === 0 && <li className="text-sm text-muted-foreground">Conto senza prodotti</li>}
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
              <Button variant="outline" disabled={deleting} className="cash-open-select cash-delete-btn" onClick={() => setDeleteTarget(entry)}>
                <span>Elimina definitivamente</span>
                <Trash2 size={18} />
              </Button>
            </article>
          ))}
        </div>
      </main>
      {deleteTarget && (
        <div className="cash-modal-backdrop cash-close-backdrop">
          <section role="dialog" aria-modal="true" aria-label="Elimina definitivamente conto" className="cash-modal cash-close-panel bg-card">
            <h2 className="text-xl font-bold">Eliminare «{deleteTarget.reference}» dal sistema?</h2>
            <p className="my-5">
              Il conto e l’eventuale comanda collegata saranno cancellati definitivamente dal sistema, senza lasciare alcuna traccia. L’operazione non può essere annullata.
            </p>
            <div className="cash-delete-actions">
              <Button variant="outline" className="cash-delete-back" disabled={deleting} onClick={() => setDeleteTarget(null)}><ArrowLeft size={22} />Indietro</Button>
              <CashDeleteSlide disabled={deleting} onConfirm={() => void confirmDelete()} />
            </div>
          </section>
        </div>
      )}
      {voidDeleteTarget && (
        <div className="cash-modal-backdrop cash-close-backdrop">
          <section role="dialog" aria-modal="true" aria-label="Elimina definitivamente pagamento stornato non fiscale" className="cash-modal cash-close-panel bg-card">
            <h2 className="text-xl font-bold">Eliminare «{voidDeleteTarget.reference}» dall’archivio?</h2>
            <div className="my-5 space-y-3">
              <p>
                Pagamento e storno Solo gestionale da {euro(voidDeleteTarget.amount)} saranno cancellati insieme,
                con il conto e le eventuali comande collegate. Non ricomparirà tra gli archiviati non incassati
                e la voce di storno sparirà dalla Prima Nota.
              </p>
              <p>
                Totale netto e saldo cumulativo non cambiano. Se pagamento e storno cadono in periodi diversi,
                i totali dei singoli periodi possono cambiare.
              </p>
              <p>
                Le giacenze di magazzino non vengono restituite automaticamente e il Report riordino può cambiare.
                L’operazione non può essere annullata.
              </p>
            </div>
            <div className="cash-delete-actions">
              <Button variant="outline" className="cash-delete-back" disabled={deleting} onClick={() => setVoidDeleteTarget(null)}><ArrowLeft size={22} />Indietro</Button>
              <CashDeleteSlide disabled={deleting} onConfirm={() => void confirmDeleteVoidedPayment()} />
            </div>
          </section>
        </div>
      )}
      {voidTarget && (
        <CashVoidModal
          entry={voidTarget}
          onClose={() => setVoidTarget(null)}
          onCompleted={async (record) => {
            setVoidTarget(null);
            await Promise.all([
              qc.invalidateQueries({ queryKey: ['cash-sold-history', fromIso, toIso] }),
              qc.invalidateQueries({ queryKey: ['cash-backoffice-summary'] }),
            ]);
            setNotice(`Scontrino «${voidTarget.reference}» annullato (${euro(record.amount)} stornati in Prima Nota).`);
          }}
        />
      )}
    </div>
  );
}