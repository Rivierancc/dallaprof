import { CashDeleteSlide } from '@/components/cash-delete-slide';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Banknote, Check, ChevronLeft, CreditCard, Gift, Minus, Percent, Plus, ReceiptText, Tag, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashKeypadField } from '@/components/cash-keypad';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import { cashLineNotes, type CashLine } from '@/lib/cash-bank';
import {
  computePaymentTotals,
  computeRomanaSubtotal,
  computeSelectionSubtotal,
  GOLD_DISCOUNT_PRESETS,
  tabPaidAmount,
  tabRemainingAmount,
  type PaymentDiscountType,
  type PaymentLineSelection,
  type PaymentSplitMode,
} from '@/lib/cash-payment';
import type { CashChannel, CashDiscountType } from '@/lib/deliveroo';
import { euro } from '@/lib/menu';

export type CashPaySubmit = {
  method: 'contanti' | 'carta' | 'mypos' | 'deliveroo' | 'justeat';
  splitMode: PaymentSplitMode;
  selections: PaymentLineSelection[];
  romanaPeople: number;
  romanaShares: number;
  discountType: PaymentDiscountType;
  discountValue: number;
  fee: number;
  note: string;
  myposConfirmed?: boolean;
};

type Props = {
  reference: string;
  channel: CashChannel;
  people: number | null;
  lines: CashLine[];
  paidPartial: number;
  initialDiscountType: CashDiscountType;
  initialDiscountValue: number;
  initialFee: number;
  busy: boolean;
  message: string;
  sumupAirReady?: boolean;
  posError?: string;
  onClearPosError?: () => void;
  onLaunchSumupAir?: (payload: CashPaySubmit, amount: number) => void;
  /** Solo abbinato alla Cassa: «Carta» manda l'importo al lettore e aspetta l'esito. */
  soloReady?: boolean;
  soloTx?: CashSoloTx | null;
  soloCancelTick?: number;
  onLaunchSolo?: (payload: CashPaySubmit, amount: number) => void;
  onCancelSolo?: () => void;
  onBack: () => void;
  onSubmit: (payload: CashPaySubmit) => Promise<void>;
};

export type CashSoloTx = { phase: 'starting' | 'waiting' | 'cancelling' | 'recording'; amount: number; reference: string };

export function CashPaymentScreen(props: Props) {
  const { reference, channel, people, lines, paidPartial, busy, message, sumupAirReady, posError, onClearPosError, onLaunchSumupAir, soloReady, soloTx, soloCancelTick = 0, onLaunchSolo, onCancelSolo, onBack, onSubmit } = props;
  const [myposQuote, setMyposQuote] = useState<{ payload: CashPaySubmit; amount: number } | null>(null);
  const myposSubmitting = useRef(false);
  const isDelivery = channel !== 'shop';
  const unpaidLines = lines.filter(l => !l.paid);
  const paidLines = lines.filter(l => l.paid);
  const openRemaining = tabRemainingAmount(lines, paidPartial);
  const alreadyPaid = tabPaidAmount(lines, paidPartial);

  const [splitMode, setSplitMode] = useState<PaymentSplitMode>('full');
  const [selectedMap, setSelectedMap] = useState<Record<string, { qty: number; free: boolean }>>({});
  const [romanaPeople, setRomanaPeople] = useState(Math.max(2, people ?? 2));
  const [romanaShares, setRomanaShares] = useState(1);
  const [discountType, setDiscountType] = useState<PaymentDiscountType>(
    props.initialDiscountType !== 'none' ? props.initialDiscountType : 'none',
  );
  const [discountValue, setDiscountValue] = useState(props.initialDiscountValue);
  const [fee, setFee] = useState(channel === 'justeat' ? props.initialFee : 0);
  const [method, setMethod] = useState<'contanti' | 'carta' | 'mypos' | 'deliveroo' | 'justeat'>(
    channel === 'deliveroo' ? 'deliveroo' : channel === 'justeat' ? 'justeat' : posError ? 'carta' : 'contanti',
  );

  // Riallinea le selezioni quando cambiano le righe non pagate (es. dopo un incasso parziale)
  useEffect(() => {
    setSelectedMap(prev => {
      const next: Record<string, { qty: number; free: boolean }> = {};
      for (const l of unpaidLines) {
        const existing = prev[l.id];
        if (splitMode === 'full') next[l.id] = { qty: l.qty, free: existing?.free ?? false };
        else if (existing) next[l.id] = { qty: Math.min(l.qty, Math.max(1, existing.qty)), free: existing.free };
      }
      return next;
    });
  }, [lines, splitMode]);

  const switchMode = (next: PaymentSplitMode) => {
    if (isDelivery && next !== 'full') return;
    setSplitMode(next);
    if (next === 'full') {
      const all: Record<string, { qty: number; free: boolean }> = {};
      for (const l of unpaidLines) all[l.id] = { qty: l.qty, free: false };
      setSelectedMap(all);
    } else if (next === 'genovese') {
      setSelectedMap({});
    }
    setDiscountType('none');
    setDiscountValue(0);
  };

  const selections: PaymentLineSelection[] = splitMode === 'full'
    ? unpaidLines.map(l => ({ id: l.id, qty: l.qty, free: Boolean(selectedMap[l.id]?.free) }))
    : unpaidLines.flatMap(l => {
        const s = selectedMap[l.id];
        return s ? [{ id: l.id, qty: Math.min(l.qty, Math.max(1, s.qty)), free: s.free }] : [];
      });

  const selectingAllUnpaid = splitMode === 'full' || (
    unpaidLines.length > 0 && unpaidLines.every(l => {
      const s = selectedMap[l.id];
      return Boolean(s && s.qty >= l.qty);
    })
  );

  const subtotal = splitMode === 'romana'
    ? computeRomanaSubtotal(openRemaining, romanaPeople, romanaShares)
    : computeSelectionSubtotal(lines, selections, paidPartial, selectingAllUnpaid);

  const effectiveFee = channel === 'justeat' && selectingAllUnpaid ? fee : 0;
  const totals = computePaymentTotals(subtotal, discountType, discountValue, effectiveFee);
  const singleShare = computeRomanaSubtotal(openRemaining, romanaPeople, 1);
  const canConfirm = !busy && openRemaining > 0 && (splitMode === 'romana' || selections.length > 0);

  const toggleLine = (line: CashLine) => {
    if (splitMode !== 'genovese') return;
    setSelectedMap(prev => {
      const next = { ...prev };
      if (next[line.id]) delete next[line.id];
      else next[line.id] = { qty: line.qty, free: false };
      return next;
    });
  };

  const setLineQty = (line: CashLine, qty: number) => {
    const clamped = Math.max(1, Math.min(line.qty, qty));
    setSelectedMap(prev => ({ ...prev, [line.id]: { qty: clamped, free: prev[line.id]?.free ?? false } }));
  };

  const toggleFree = (line: CashLine) => {
    setSelectedMap(prev => {
      const cur = prev[line.id] ?? { qty: line.qty, free: false };
      return { ...prev, [line.id]: { ...cur, free: !cur.free } };
    });
  };

  const buildPayload = (): CashPaySubmit => {
    const noteParts: string[] = [];
    if (splitMode === 'romana') noteParts.push(romanaShares === 1 ? `Alla romana (1/${romanaPeople})` : `Alla romana (${romanaShares}/${romanaPeople})`);
    else if (splitMode === 'genovese' && !selectingAllUnpaid) noteParts.push('Alla genovese');
    if (totals.discountLabel && totals.discount > 0) noteParts.push(totals.discountLabel);
    if (selections.some(s => s.free)) noteParts.push('Con omaggio');
    return {
      method,
      splitMode,
      selections,
      romanaPeople,
      romanaShares,
      discountType,
      discountValue,
      fee: effectiveFee,
      note: noteParts.join(' · '),
    };
  };

  const useSolo = Boolean(soloReady && onLaunchSolo && method === 'carta' && totals.total > 0);
  const useAutoPos = !useSolo && Boolean(sumupAirReady && onLaunchSumupAir && method === 'carta' && totals.total > 0);
  // Pagamento con carta annullato dal banco: si torna subito ai contanti, con il conto invariato.
  const seenCancelTick = useRef(soloCancelTick);
  useEffect(() => {
    if (soloCancelTick === seenCancelTick.current) return;
    seenCancelTick.current = soloCancelTick;
    setMethod('contanti');
  }, [soloCancelTick]);

  const handleConfirm = async (forceManual = false) => {
    if (!canConfirm) return;
    const payload = buildPayload();
    if (method === 'mypos') {
      setMyposQuote({ payload, amount: totals.total });
      return;
    }
    if (useSolo && !forceManual && onLaunchSolo) {
      onClearPosError?.();
      onLaunchSolo(payload, totals.total);
      return;
    }
    if (useAutoPos && !forceManual && onLaunchSumupAir) {
      onClearPosError?.();
      onLaunchSumupAir(payload, totals.total);
      return;
    }
    await onSubmit(payload);

    resetAfterPayment();
  };

  const resetAfterPayment = () => {
    // Aggiorna le quote rimaste per il commensale successivo
    if (splitMode === 'romana') {
      const nextPeople = Math.max(1, romanaPeople - romanaShares);
      setRomanaPeople(nextPeople);
      setRomanaShares(1);
    } else {
      setSelectedMap({});
    }
    setDiscountType('none');
    setDiscountValue(0);
  };

  return (
    <div className={`cash-bank cash-open-tabs${channel === 'deliveroo' ? ' cash-deliveroo' : channel === 'justeat' ? ' cash-justeat' : ''}`}>
      <header className="cash-open-header border-b bg-card">
        <Button variant="outline" disabled={busy} onClick={onBack}><ChevronLeft size={20}/>Torna al conto</Button>
        <div className="min-w-0 flex-1">
          <h1 className="cash-brand-name">Incasso · {reference}</h1>
          <p className="text-sm text-muted-foreground">
            {people ? `${people} ${people === 1 ? 'persona' : 'persone'} · ` : ''}
            {alreadyPaid > 0 ? `Già incassato ${euro(alreadyPaid)} · ` : ''}
            {unpaidLines.length} {unpaidLines.length === 1 ? 'voce aperta' : 'voci aperte'}
          </p>
        </div>
        <div className="text-right">
          <span className="block text-xs font-bold uppercase text-muted-foreground">Residuo conto</span>
          <strong className="cash-total-value text-primary">{euro(openRemaining)}</strong>
        </div>
      </header>

      <main className="cash-pay-layout">
        <section className="cash-pay-col">
          {!isDelivery && (
            <div className="cash-pay-tabs" role="tablist" aria-label="Modalità di divisione">
              <Button variant={splitMode === 'full' ? 'default' : 'outline'} role="tab" aria-selected={splitMode === 'full'} onClick={() => switchMode('full')}>
                <ReceiptText size={18}/>Tutto il conto
              </Button>
              <Button variant={splitMode === 'genovese' ? 'default' : 'outline'} role="tab" aria-selected={splitMode === 'genovese'} onClick={() => switchMode('genovese')}>
                <Check size={18}/>Alla genovese
              </Button>
              <Button variant={splitMode === 'romana' ? 'default' : 'outline'} role="tab" aria-selected={splitMode === 'romana'} onClick={() => switchMode('romana')}>
                <Users size={18}/>Alla romana
              </Button>
            </div>
          )}

          {splitMode === 'romana' ? (
            <div className="cash-romana-box bg-card">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold">Divisione alla romana</h2>
                  <p className="text-sm text-muted-foreground">Il residuo di {euro(openRemaining)} viene diviso in quote uguali.</p>
                </div>
                <div className="text-right">
                  <span className="block text-xs font-bold uppercase text-muted-foreground">Quota a testa</span>
                  <strong className="text-2xl font-extrabold text-primary">{euro(singleShare)}</strong>
                </div>
              </div>
              <div className="cash-romana-controls">
                <div className="cash-romana-stepper">
                  <span className="font-bold">Persone / quote rimaste</span>
                  <div className="flex items-center gap-3">
                    <Button variant="outline" size="icon" aria-label="Riduci persone" disabled={romanaPeople <= 1} onClick={() => { const n = Math.max(1, romanaPeople - 1); setRomanaPeople(n); setRomanaShares(s => Math.min(s, n)); }}><Minus size={18}/></Button>
                    <strong className="min-w-10 text-center text-2xl">{romanaPeople}</strong>
                    <Button variant="outline" size="icon" aria-label="Aumenta persone" disabled={romanaPeople >= 99} onClick={() => setRomanaPeople(p => Math.min(99, p + 1))}><Plus size={18}/></Button>
                  </div>
                </div>
                <div className="cash-romana-stepper">
                  <span className="font-bold">Quote da incassare ora</span>
                  <div className="flex items-center gap-3">
                    <Button variant="outline" size="icon" aria-label="Riduci quote" disabled={romanaShares <= 1} onClick={() => setRomanaShares(s => Math.max(1, s - 1))}><Minus size={18}/></Button>
                    <strong className="min-w-10 text-center text-2xl">{romanaShares}</strong>
                    <Button variant="outline" size="icon" aria-label="Aumenta quote" disabled={romanaShares >= romanaPeople} onClick={() => setRomanaShares(s => Math.min(romanaPeople, s + 1))}><Plus size={18}/></Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="cash-pay-list bg-card">
              <div className="flex items-center justify-between gap-2 pb-3 border-b">
                <h2 className="font-bold">{splitMode === 'genovese' ? 'Tocca i piatti che paga questo cliente' : 'Prodotti da incassare'}</h2>
                {splitMode === 'genovese' && unpaidLines.length > 0 && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => { const all: Record<string, { qty: number; free: boolean }> = {}; for (const l of unpaidLines) all[l.id] = { qty: l.qty, free: false }; setSelectedMap(all); }}>Tutti</Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelectedMap({})}>Nessuno</Button>
                  </div>
                )}
              </div>
              {!unpaidLines.length && <p className="py-6 text-center text-muted-foreground">Tutte le voci di questo conto sono già saldate.</p>}
              {unpaidLines.map(l => {
                const sel = selectedMap[l.id];
                const isSelected = splitMode === 'full' || Boolean(sel);
                const selQty = splitMode === 'full' ? l.qty : (sel?.qty ?? l.qty);
                const isFree = Boolean(sel?.free);
                const notes = cashLineNotes(l);
                return (
                  <div key={l.id} className={`cash-pay-item${isSelected ? ' selected' : ''}`}>
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {splitMode === 'genovese' && (
                        <Button type="button" variant={isSelected ? 'default' : 'outline'} size="icon" aria-label={`Seleziona ${l.name}`} aria-pressed={isSelected} className="shrink-0" onClick={() => toggleLine(l)}>
                          <Check size={18}/>
                        </Button>
                      )}
                      <div className="min-w-0 flex-1" onClick={() => toggleLine(l)}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className={isFree ? 'line-through text-muted-foreground' : ''}>{selQty} × {l.name}</strong>
                          {isFree && <span className="cash-free-tag">OMAGGIO</span>}
                        </div>
                        {notes.length > 0 && <p className="text-xs text-muted-foreground mt-0.5">{notes.join(' · ')}</p>}
                        {l.note && <p className="text-xs text-muted-foreground italic mt-0.5">{l.note}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                      {splitMode === 'genovese' && isSelected && l.qty > 1 && (
                        <div className="flex items-center gap-1 mr-1">
                          <Button size="icon" variant="outline" className="h-8 w-8" aria-label={`Meno ${l.name}`} disabled={selQty <= 1} onClick={() => setLineQty(l, selQty - 1)}><Minus size={14}/></Button>
                          <span className="text-xs font-bold px-1">{selQty}/{l.qty}</span>
                          <Button size="icon" variant="outline" className="h-8 w-8" aria-label={`Più ${l.name}`} disabled={selQty >= l.qty} onClick={() => setLineQty(l, selQty + 1)}><Plus size={14}/></Button>
                        </div>
                      )}
                      {isSelected && (
                        <Button size="sm" variant={isFree ? 'default' : 'outline'} aria-pressed={isFree} onClick={() => toggleFree(l)}>
                          <Gift size={15}/>Omaggio
                        </Button>
                      )}
                      <strong className="min-w-16 text-right">{euro(isFree ? 0 : l.price * selQty)}</strong>
                    </div>
                  </div>
                );
              })}
              {paidLines.length > 0 && (
                <div className="pt-3 mt-2 border-t">
                  <p className="text-xs font-bold uppercase text-muted-foreground mb-2">Già pagati</p>
                  {paidLines.map(l => (
                    <div key={l.id} className="cash-paid-row text-sm">
                      <strong className="min-w-0 flex-1">{l.qty} × {l.name}</strong>
                      <span className="cash-paid-tag">{l.free ? 'OMAGGIO' : 'PAGATO'}</span>
                      <strong className="whitespace-nowrap">{euro(l.price * l.qty)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="cash-pay-summary bg-card">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold flex items-center gap-2"><Tag size={17}/>Sconti sulla quota</h2>
              {splitMode === 'genovese' && <span className="text-xs text-muted-foreground">Solo piatti scelti</span>}
              {splitMode === 'romana' && <span className="text-xs text-muted-foreground">Solo questa quota</span>}
            </div>
            <div className="cash-discount-grid">
              <Button size="sm" variant={discountType === 'none' ? 'default' : 'outline'} onClick={() => { setDiscountType('none'); setDiscountValue(0); }}>Nessuno</Button>
              <Button size="sm" variant={discountType === 'ten_for_one' ? 'default' : 'outline'} onClick={() => { setDiscountType('ten_for_one'); setDiscountValue(0); }}>1 € ogni 10 €</Button>
              {GOLD_DISCOUNT_PRESETS.map(pct => (
                <Button key={pct} size="sm" variant={discountType === 'percent' && discountValue === pct ? 'default' : 'outline'} onClick={() => { setDiscountType('percent'); setDiscountValue(pct); }}>
                  {pct === 10 ? 'Gold 10%' : `−${pct}%`}
                </Button>
              ))}
              <Button size="sm" variant={discountType === 'percent' && !GOLD_DISCOUNT_PRESETS.includes(discountValue as 10 | 15 | 20) ? 'default' : 'outline'} onClick={() => { setDiscountType('percent'); if (!discountValue) setDiscountValue(5); }}><Percent size={14}/>Altra %</Button>
              <Button size="sm" variant={discountType === 'amount' ? 'default' : 'outline'} onClick={() => { setDiscountType('amount'); if (!discountValue) setDiscountValue(2); }}>Importo €</Button>
            </div>
            {(discountType === 'percent' || discountType === 'amount') && (
              <label className="flex items-center justify-between gap-3 pt-1 text-sm font-semibold">
                <span>{discountType === 'percent' ? 'Percentuale sconto (%)' : 'Importo sconto (€)'}</span>
                <CashKeypadField
                  label={discountType === 'percent' ? 'Percentuale sconto' : 'Importo sconto'}
                  className="cash-pay-input"
                  decimals={discountType !== 'percent'}
                  unit={discountType === 'percent' ? '%' : '€'}
                  max={discountType === 'percent' ? 100 : 9999}
                  value={discountValue || null}
                  onChange={setDiscountValue}
                />
              </label>
            )}
            {channel === 'justeat' && (
              <label className="flex items-center justify-between gap-3 pt-1 text-sm font-semibold">
                <span>Commissione Just Eat (€)</span>
                <CashKeypadField label="Commissione Just Eat" className="cash-pay-input" unit="€" max={999} value={fee} onChange={setFee} />
              </label>
            )}
          </div>

          <div className="space-y-2 border-t pt-4">
            <h2 className="font-bold">Metodo di pagamento</h2>
            {channel === 'deliveroo' ? (
              <Button className="cash-delivery-payment w-full" disabled><DeliverooIcon size={18}/>Pagamento Deliveroo</Button>
            ) : channel === 'justeat' ? (
              <Button className="cash-justeat-payment w-full" disabled><JustEatIcon size={18}/>Pagamento Just Eat</Button>
            ) : (
              <div className="cash-pay-row">
                <Button variant={method === 'contanti' ? 'default' : 'outline'} aria-pressed={method === 'contanti'} onClick={() => { setMethod('contanti'); onClearPosError?.(); }}><Banknote size={20}/>Contanti</Button>
                <Button variant={method === 'carta' ? 'default' : 'outline'} aria-pressed={method === 'carta'} onClick={() => setMethod('carta')}><CreditCard size={20}/>Carta{soloReady || sumupAirReady ? ' · POS' : ''}</Button>
                <Button variant={method === 'mypos' ? 'default' : 'outline'} aria-pressed={method === 'mypos'} onClick={() => { setMethod('mypos'); onClearPosError?.(); }}><CreditCard size={20}/>myPOS BCC</Button>
              </div>
            )}
            {useSolo && (
              <p className="text-xs font-semibold text-primary">
                Al tocco il SumUp Solo si accende con {euro(totals.total)}. Lo scontrino fiscale esce solo a pagamento riuscito.
              </p>
            )}
            {useAutoPos && (
              <p className="text-xs font-semibold text-primary">
                Al tocco si apre subito l’app SumUp e il lettore Air si accende pronto per {euro(totals.total)}.
              </p>
            )}
          </div>

          <div className="space-y-1.5 border-t pt-4 text-sm">
            <div className="flex justify-between"><span>Subtotale selezionato</span><strong>{euro(totals.subtotal)}</strong></div>
            {totals.discount > 0 && <div className="flex justify-between text-primary"><span>{totals.discountLabel || 'Sconto'}</span><strong>−{euro(totals.discount)}</strong></div>}
            {totals.fee > 0 && <div className="flex justify-between text-muted-foreground"><span>Commissione Just Eat</span><strong>+{euro(totals.fee)}</strong></div>}
            <div className="flex items-end justify-between pt-2 border-t"><span className="text-base font-bold">Da incassare ora</span><strong className="cash-total-value">{euro(totals.total)}</strong></div>
          </div>

          {posError && (
            <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive space-y-2">
              <p className="flex items-start gap-2 font-bold">
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                <span>{posError}</span>
              </p>
              <p className="text-xs">Il conto è rimasto aperto e nessuno scontrino è stato emesso. Riprova con carta oppure passa ai contanti.</p>
            </div>
          )}

          {message && <p role="status" className="text-sm text-destructive">{message}</p>}

          {method === 'mypos' && <p className="text-sm text-muted-foreground">Incassa prima nell’app myPOS. La Cassa non verifica automaticamente l’esito e non avvia il SumUp.</p>}
          <Button className="cash-pay-confirm" disabled={!canConfirm} onClick={() => void handleConfirm()}>
            {busy
              ? 'Registrazione…'
              : totals.total === 0
                ? 'Conferma omaggio · 0,00 €'
                : method === 'mypos'
                  ? `Conferma transazione myPOS · ${euro(totals.total)}`
                : useSolo
                  ? `Invia al POS · ${euro(totals.total)}`
                : useAutoPos
                  ? `Avvia POS SumUp Air · ${euro(totals.total)}`
                  : `Conferma pagamento · ${euro(totals.total)}`}
          </Button>
          {(useAutoPos || useSolo) && (
            <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground" disabled={!canConfirm} onClick={() => void handleConfirm(true)}>
              {useSolo ? 'Oppure conferma pagamento carta manuale (senza usare il POS)' : 'Oppure conferma pagamento carta manuale (senza aprire SumUp)'}
            </Button>
          )}
        </aside>
      </main>
      <Dialog open={Boolean(myposQuote)} onOpenChange={open => { if (!open && !busy && !myposSubmitting.current) setMyposQuote(null); }}>
        <DialogContent className="cash-bank cash-mypos-dialog bg-card">
          <DialogTitle>Transazione myPOS già approvata?</DialogTitle>
          <DialogDescription>Controlla nell’app myPOS che il pagamento di {euro(myposQuote?.amount ?? 0)} sia riuscito. Trascina fino in fondo solo dopo la conferma. Questo gesto registra l’incasso e richiede lo scontrino fiscale, se attivo e raggiungibile.</DialogDescription>
          {myposQuote && <CashDeleteSlide purpose="confirm" disabled={busy} busy={busy} label="Transazione approvata: conferma" busyLabel="Registrazione pagamento…" onConfirm={() => {
            if (myposSubmitting.current) return;
            myposSubmitting.current = true;
            void onSubmit({ ...myposQuote.payload, myposConfirmed: true, note: [myposQuote.payload.note, 'myPOS: transazione approvata confermata dal personale'].filter(Boolean).join(' · ') }).then(resetAfterPayment).finally(() => { myposSubmitting.current = false; setMyposQuote(null); });
          }} />}
          <Button variant="outline" disabled={busy} onClick={() => setMyposQuote(null)}>Annulla</Button>
        </DialogContent>
      </Dialog>
      {soloTx && (
        <div className="cash-modal-backdrop">
          <section role="alertdialog" aria-modal="true" aria-label="Pagamento con carta sul POS" className="cash-modal cash-solo-wait bg-card">
            <CreditCard size={40} aria-hidden="true" />
            <h2 className="text-xl font-bold">Pagamento con carta · {euro(soloTx.amount)}</h2>
            <p className="text-sm text-muted-foreground">{soloTx.reference}</p>
            <p role="status" className="text-base font-semibold">
              {soloTx.phase === 'starting' ? 'Invio dell’importo al POS…'
                : soloTx.phase === 'waiting' ? 'In attesa della carta sul POS…'
                : soloTx.phase === 'cancelling' ? 'Annullamento in corso sul POS…'
                : 'Pagamento riuscito: registrazione in corso…'}
            </p>
            <p className="text-xs text-muted-foreground">Nessuno scontrino fiscale viene emesso finché il pagamento non è riuscito.</p>
            <Button className="cash-solo-cancel" variant="destructive" disabled={soloTx.phase === 'cancelling' || soloTx.phase === 'recording'} onClick={() => onCancelSolo?.()}>
              <Banknote size={22}/>{soloTx.phase === 'cancelling' ? 'Annullamento in corso…' : 'Annulla POS e passa a Contanti'}
            </Button>
          </section>
        </div>
      )}
    </div>
  );
}