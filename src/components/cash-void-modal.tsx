import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { AlertTriangle, ArrowLeft, Ban, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashDeleteSlide } from '@/components/cash-delete-slide';
import type { CashSoldEntry } from '@/lib/cash-bank.functions';
import { cashMethodLabel } from '@/lib/cash-bank';
import { confirmReceiptVoid, prepareReceiptVoid } from '@/lib/cash-receipt-void.functions';
import { cleanFiscalReference, type ReceiptVoid } from '@/lib/cash-receipt-void';
import { assertFiscalVoidPrinted, fiscalConfigKey, isFiscalModeActive, readFiscalConfig, sendFiscalVoid, type FiscalConfig } from '@/lib/epson-fiscal';
import { euro } from '@/lib/menu';

const QUICK_REASONS = ['Errore battitura', 'Doppio scontrino', 'Cliente ha cambiato idea'] as const;

export function CashVoidModal({
  entry,
  onClose,
  onCompleted,
}: {
  entry: CashSoldEntry;
  onClose: () => void;
  onCompleted: (record: ReceiptVoid) => void;
}) {
  const prepareFn = useServerFn(prepareReceiptVoid);
  const confirmFn = useServerFn(confirmReceiptVoid);
  const [fiscalCfg, setFiscalCfg] = useState<FiscalConfig | null>(null);
  const [mode, setMode] = useState<'fiscal' | 'demo'>('demo');
  const [date, setDate] = useState(() => new Date(entry.paidAt).toISOString().slice(0, 10));
  const [zNumber, setZNumber] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [serial, setSerial] = useState('');
  const [reason, setReason] = useState(entry.voided?.reason ?? '');
  const [originalOk, setOriginalOk] = useState(false);
  const [refundOk, setRefundOk] = useState(false);
  const [manualEvidence, setManualEvidence] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingRecord, setPendingRecord] = useState<ReceiptVoid | null>(
    entry.voided?.status === 'pending' ? entry.voided : null,
  );

  useEffect(() => {
    const cfg = readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)));
    setFiscalCfg(cfg);
    if (entry.kind === 'payment' && entry.fiscalStatus === 'failed') setMode('demo'); else if (isFiscalModeActive(cfg) || entry.fiscalStatus === 'emitted') setMode('fiscal');
  }, []);

  const isCard = entry.method === 'mypos' || entry.method === 'carta' || entry.method === 'card';
  const fiscalActive = fiscalCfg ? isFiscalModeActive(fiscalCfg) : false;
  const fiscalFailed = entry.kind === 'payment' && entry.fiscalStatus === 'failed';
  const fiscalEmitted = entry.kind === 'payment' && entry.fiscalStatus === 'emitted';
  const fiscalRefValid = (() => {
    if (mode !== 'fiscal') return true;
    try {
      cleanFiscalReference({ date, zNumber: Number(zNumber), documentNumber: Number(docNumber), serial });
      return true;
    } catch { return false; }
  })();
  const readyToSlide = !busy && reason.trim().length >= 3 && originalOk && refundOk && fiscalRefValid;

  const runVoid = async () => {
    setBusy(true);
    setError('');
    try {
      const reference = mode === 'fiscal'
        ? cleanFiscalReference({ date, zNumber: Number(zNumber), documentNumber: Number(docNumber), serial })
        : null;
      const res = await prepareFn({
        data: {
          id: entry.id,
          kind: entry.kind === 'payment' ? 'payment' : 'order',
          mode,
          reference,
          reason: reason.trim(),
          originalVerified: originalOk,
          refundVerified: refundOk,
        },
      });
      if (res.record.status === 'confirmed') {
        onCompleted(res.record);
        return;
      }
      setPendingRecord(res.record);
      if (mode === 'fiscal' && res.sendAllowed && fiscalCfg && reference) {
        const reply = await sendFiscalVoid(fiscalCfg, reference, window.location.protocol === 'https:');
        const evidence = assertFiscalVoidPrinted(reply);
        const confirmed = await confirmFn({ data: { voidId: res.record.id, evidence } });
        onCompleted(confirmed);
        return;
      }
      setError('Annullo fiscale già prenotato: verifica il registratore e conferma manualmente il numero del documento di annullo qui sotto.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Annullo scontrino non riuscito.');
    } finally {
      setBusy(false);
    }
  };

  const confirmPendingManual = async () => {
    if (!pendingRecord || manualEvidence.trim().length < 3) return;
    setBusy(true);
    setError('');
    try {
      const confirmed = await confirmFn({ data: { voidId: pendingRecord.id, evidence: manualEvidence.trim() } });
      onCompleted(confirmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conferma non riuscita.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cash-modal-backdrop cash-close-backdrop">
      <section role="dialog" aria-modal="true" aria-label="Annulla scontrino" className="cash-modal cash-close-panel max-h-[92vh] overflow-y-auto bg-card">
        <div className="flex items-start justify-between gap-3 border-b pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-destructive">
              <Ban size={22} />Annulla scontrino
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {entry.reference} · {cashMethodLabel(entry.method)} · <strong>{euro(entry.amount)}</strong>
            </p>
          </div>
          <span className="rounded-full bg-destructive/15 px-3 py-1 text-sm font-bold text-destructive">
            −{euro(entry.amount)}
          </span>
        </div>

        <div className="my-4 space-y-4 text-sm">
          {isCard && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-foreground">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
              <p>Pagamento con carta: l’eventuale rimborso sul servizio POS usato va eseguito separatamente.</p>
            </div>
          )}

          {pendingRecord ? (
            <div className="space-y-3 rounded-xl border border-amber-500/40 bg-background p-4">
              <p className="font-bold">Annullo in attesa di conferma</p>
              <p className="text-muted-foreground">
                Se il registratore Epson ha stampato il Documento Commerciale di Annullamento, scrivi il numero del documento qui sotto per chiudere lo storno in Prima Nota.
              </p>
              <input
                type="text"
                value={manualEvidence}
                onChange={e => setManualEvidence(e.target.value)}
                placeholder="Es. Doc. annullo 0042 · Z 0015"
                className="w-full rounded-lg border bg-card px-3 py-2.5 text-base"
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={busy} onClick={onClose}><ArrowLeft size={18} />Indietro</Button>
                <Button variant="destructive" disabled={busy || manualEvidence.trim().length < 3} onClick={() => void confirmPendingManual()}>
                  Conferma annullo stampato
                </Button>
              </div>
            </div>
          ) : (
            <>
              {fiscalActive || fiscalFailed || fiscalEmitted ? (
                <div className="space-y-3 rounded-xl border bg-background p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-bold"><Printer size={16} />Modalità annullo</span>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" disabled={fiscalFailed} variant={mode === 'fiscal' ? 'default' : 'outline'} onClick={() => setMode('fiscal')}>Fiscale Epson RT</Button>
                      <Button type="button" size="sm" disabled={fiscalEmitted} variant={mode === 'demo' ? 'default' : 'outline'} onClick={() => setMode('demo')}>Solo gestionale</Button>
                    </div>
                  </div>
                  {fiscalFailed && 'Scontrino fiscale non emesso: annullo solo gestionale, non servono matricola, Z o documento.'}
                  {fiscalEmitted && 'Scontrino fiscale emesso: serve annullo fiscale con i riferimenti originali.'}
                  {mode === 'fiscal' && (
                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-semibold">Data scontrino originale</span>
                        <input type="date" value={date} onChange={e => setDate(e.target.value)} className="rounded-lg border bg-card px-3 py-2" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-semibold">Matricola RT (11 caratteri)</span>
                        <input type="text" maxLength={11} value={serial} onChange={e => setSerial(e.target.value.toUpperCase())} placeholder="Es. 99MEY000001" className="rounded-lg border bg-card px-3 py-2 uppercase" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-semibold">N. chiusura Z (0001–9999)</span>
                        <input type="text" inputMode="numeric" maxLength={4} value={zNumber} onChange={e => setZNumber(e.target.value.replace(/\D/g, ''))} placeholder="Es. 0012" className="rounded-lg border bg-card px-3 py-2" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-semibold">N. documento fiscale (0001–9999)</span>
                        <input type="text" inputMode="numeric" maxLength={4} value={docNumber} onChange={e => setDocNumber(e.target.value.replace(/\D/g, ''))} placeholder="Es. 0045" className="rounded-lg border bg-card px-3 py-2" />
                      </label>
                    </div>
                  )}
                </div>
              ) : (
                <p className="rounded-lg border bg-background px-3 py-2 text-muted-foreground">
                  Stampante fiscale Epson non attiva su questo dispositivo: verrà registrato lo storno gestionale in Prima Nota e nello storico.
                </p>
              )}

              <div className="space-y-2">
                <label className="block font-semibold" htmlFor="void-reason">Motivo dell’annullo</label>
                <div className="flex flex-wrap gap-2">
                  {QUICK_REASONS.map(r => (
                    <Button key={r} type="button" size="sm" variant={reason === r ? 'default' : 'outline'} onClick={() => setReason(r)}>{r}</Button>
                  ))}
                </div>
                <input
                  id="void-reason"
                  type="text"
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Scrivi o scegli il motivo (min. 3 caratteri)"
                  className="w-full rounded-lg border bg-background px-3 py-2.5 text-base"
                />
              </div>

              <div className="space-y-2 rounded-xl border bg-background p-3">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input type="checkbox" checked={originalOk} onChange={e => setOriginalOk(e.target.checked)} className="mt-1 size-5" />
                  <span>Ho verificato lo scontrino originale da annullare.</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input type="checkbox" checked={refundOk} onChange={e => setRefundOk(e.target.checked)} className="mt-1 size-5" />
                  <span>Ho restituito l’importo al cliente (oppure l’importo non è stato incassato).</span>
                </label>
              </div>

              {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 font-semibold text-destructive">{error}</p>}

              <div className="cash-delete-actions pt-1">
                <Button type="button" variant="outline" className="cash-delete-back" disabled={busy} onClick={onClose}>
                  <ArrowLeft size={22} />Indietro
                </Button>
                <CashDeleteSlide
                  disabled={!readyToSlide}
                  busy={busy}
                  label={readyToSlide ? 'Trascina per annullare scontrino' : 'Compila motivo e spunte per sbloccare'}
                  busyLabel="Annullo in corso…"
                  readyLabel="Pronto: rilascia per annullare lo scontrino"
                  onConfirm={() => void runVoid()}
                />
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
