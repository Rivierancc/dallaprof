import { useEffect, useState } from 'react';
import { Link, useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { AlertTriangle, FileCheck2, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { completeCashClose, openAccountsForClose, type OpenAccountsSummary } from '@/lib/cash-bank.functions';
import {
  DEFAULT_FISCAL_CONFIG,
  fiscalConfigKey,
  isFiscalModeActive,
  readFiscalConfig,
  sendFiscalZReport,
  type FiscalConfig,
} from '@/lib/epson-fiscal';
import { gateFlags } from '@/lib/gate';
import { kitchenStatus } from '@/lib/kitchen.functions';
import { recordZReportUsage } from '@/lib/usage-metrics.functions';

export type CashCloseModalProps = {
  onClose: () => void;
  fetchOpenAccounts?: () => Promise<OpenAccountsSummary>;
  readFiscal?: () => FiscalConfig;
  verifyStaff?: () => Promise<void>;
  runZReport?: (cfg: FiscalConfig, secure: boolean) => Promise<void>;
  onLockSession?: (opts?: { resetOrderNumber: boolean }) => Promise<void>;
  onAfterClosed?: () => Promise<void>;
};

export function CashCloseModal({
  onClose,
  fetchOpenAccounts,
  readFiscal,
  verifyStaff,
  runZReport,
  onLockSession,
  onAfterClosed,
}: CashCloseModalProps) {
  const router = useRouter();
  const readOpenFn = useServerFn(openAccountsForClose);
  const checkStaffFn = useServerFn(kitchenStatus);
  const closeFn = useServerFn(completeCashClose);
  const trackZFn = useServerFn(recordZReportUsage);

  const [summary, setSummary] = useState<OpenAccountsSummary | null>(null);
  const [fiscalCfg, setFiscalCfg] = useState<FiscalConfig>(DEFAULT_FISCAL_CONFIG);
  const [resetOrderNumber, setResetOrderNumber] = useState(true);
  const [skipFiscal, setSkipFiscal] = useState(false);
  const [checking, setChecking] = useState(true);
  const [closing, setClosing] = useState(false);
  const [step, setStep] = useState('');
  const [error, setError] = useState('');

  const loadStatus = async () => {
    setChecking(true);
    setError('');
    try {
      const cfg = readFiscal
        ? readFiscal()
        : typeof window !== 'undefined'
          ? readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)))
          : DEFAULT_FISCAL_CONFIG;
      setFiscalCfg(cfg);
      const res = fetchOpenAccounts ? await fetchOpenAccounts() : await readOpenFn();
      setSummary(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossibile verificare i conti aperti.');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const fiscalActive = isFiscalModeActive(fiscalCfg);
  const hasOpen = (summary?.totalOpen ?? 0) > 0;
  // Più postazioni condividono un solo registratore: il Rapporto Z si fa una volta sola.
  const runFiscalClose = fiscalActive && !skipFiscal;
  const showTotemReset = Boolean(summary?.hasTotem);

  const confirmClose = async () => {
    if (closing || hasOpen) return;
    setClosing(true);
    setError('');
    try {
      const fresh = fetchOpenAccounts ? await fetchOpenAccounts() : await readOpenFn();
      setSummary(fresh);
      if (fresh.totalOpen > 0) {
        setClosing(false);
        return;
      }

      if (runFiscalClose) {
        setStep('Chiusura fiscale giornaliera (Rapporto Z) in corso sulla stampante RT…');
        if (verifyStaff) {
          await verifyStaff();
        } else {
          const s = await checkStaffFn();
          if (!s.unlocked) throw new Error('Sessione personale scaduta: inserisci nuovamente il PIN.');
        }
        const clean = { ...fiscalCfg, ip: fiscalCfg.ip.trim() };
        const secure = typeof window !== 'undefined' && window.location.protocol === 'https:';
        if (runZReport) {
          await runZReport(clean, secure);
        } else {
          await sendFiscalZReport(clean, secure);
          void trackZFn().catch(() => {});
        }
      }

      setStep('Chiusura della cassa in corso…');
      const shouldReset = Boolean(fresh.hasTotem && resetOrderNumber);
      if (onLockSession) {
        await onLockSession({ resetOrderNumber: shouldReset });
      } else {
        await closeFn({ data: { ...gateFlags(), resetOrderNumber: shouldReset } });
      }

      if (onAfterClosed) {
        await onAfterClosed();
      } else {
        await router.invalidate();
        await router.navigate({ to: '/cassa' });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore durante la chiusura della cassa.');
      setStep('');
      setClosing(false);
    }
  };

  return (
    <div className="cash-modal-backdrop cash-close-backdrop" role="dialog" aria-modal="true" aria-label="Chiusura cassa">
      <section className="cash-modal cash-close-panel space-y-4 bg-card text-card-foreground">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
              <Lock size={22} />
            </span>
            <div>
              <h2 className="text-xl font-extrabold">Chiusura cassa</h2>
              <p className="text-sm text-muted-foreground">
                {fiscalActive ? `Modalità Fiscale attiva (RT ${fiscalCfg.ip.trim()})` : 'Modalità Demo / Prova (non fiscale)'}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" disabled={closing} onClick={onClose}>Annulla</Button>
        </div>

        {checking && (
          <p className="rounded-lg border bg-secondary/50 p-4 text-sm font-semibold">
            Controllo dei conti aperti in corso…
          </p>
        )}

        {!checking && hasOpen && summary && (
          <div role="alert" className="space-y-3 rounded-xl border-2 border-destructive bg-destructive/10 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={22} className="mt-0.5 shrink-0 text-destructive" />
              <div className="space-y-1">
                <p className="text-base font-extrabold text-destructive">
                  Impossibile chiudere la cassa: ci sono {summary.totalOpen} {summary.totalOpen === 1 ? 'conto aperto' : 'conti aperti'}
                </p>
                <p className="text-sm text-foreground">
                  Prima di effettuare la chiusura devi saldare o chiudere tutti i conti aperti
                  {summary.cashTabsCount > 0 && summary.salaTabsCount > 0
                    ? ` (${summary.cashTabsCount} al banco e ${summary.salaTabsCount} in sala)`
                    : summary.salaTabsCount > 0
                      ? ` (${summary.salaTabsCount} in sala)`
                      : ''}
                  .
                </p>
              </div>
            </div>
            {summary.sampleLabels.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {summary.sampleLabels.map((lbl, i) => (
                  <span key={`${lbl}-${i}`} className="rounded-md border bg-card px-2.5 py-1 text-xs font-bold">
                    {lbl}
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild>
                <Link to="/cassa">Vai alla Cassa e chiudi i conti</Link>
              </Button>
              <Button variant="outline" onClick={() => void loadStatus()}>
                <RefreshCw size={15} />Ricontrolla
              </Button>
            </div>
          </div>
        )}

        {!checking && !hasOpen && summary && (
          <div className={`space-y-2 rounded-xl border-2 p-4 ${runFiscalClose ? 'border-destructive/60 bg-destructive/5' : 'border-accent bg-accent/15'}`}>
            {fiscalActive && skipFiscal ? (
              <>
                <p className="flex items-center gap-2 text-base font-extrabold text-foreground">
                  <Lock size={20} />Chiusura della sola cassa, senza Rapporto Z
                </p>
                <p className="text-sm text-foreground">
                  Tutti i conti risultano chiusi. Confermando, <strong>non</strong> verrà inviato nulla al registratore fiscale RT: la cassa passerà subito allo stato <strong>«Cassa chiusa»</strong>. La chiusura fiscale giornaliera resta da fare una sola volta, da un’altra postazione o da Stampanti &amp; Fiscale.
                </p>
              </>
            ) : fiscalActive ? (
              <>
                <p className="flex items-center gap-2 text-base font-extrabold text-destructive">
                  <FileCheck2 size={20} />Chiusura Fiscale Agenzia delle Entrate (Rapporto Z)
                </p>
                <p className="text-sm text-foreground">
                  Tutti i conti risultano chiusi. Confermando, verrà avviata la chiusura giornaliera sul registratore fiscale RT (<strong>{fiscalCfg.ip.trim()}</strong>) con trasmissione dei corrispettivi all’Agenzia delle Entrate. Al termine la cassa passerà allo stato <strong>«Cassa chiusa»</strong>, pronta per la prossima apertura.
                </p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-base font-extrabold text-foreground">
                  <AlertTriangle size={20} className="text-destructive" />Chiusura in Modalità Demo (non fiscale)
                </p>
                <p className="text-sm text-foreground">
                  Tutti i conti risultano chiusi. La cassa è in <strong>Modalità Demo</strong>: nessuna chiusura fiscale verrà inviata all’Agenzia delle Entrate. Confermando, la cassa passerà subito allo stato <strong>«Cassa chiusa»</strong>, pronta per essere riaperta.
                </p>
              </>
            )}
            {summary.hasTotem && summary.totemSyncEnabled && (
              <p className="pt-1 text-sm font-semibold text-foreground">
                Il Totem collegato passerà subito in standby a schermo oscurato fino alla prossima apertura della cassa.
              </p>
            )}
          </div>
        )}

        {!checking && !hasOpen && summary && fiscalActive && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-background p-3.5 text-sm">
            <input
              type="checkbox"
              checked={skipFiscal}
              disabled={closing}
              onChange={(e) => setSkipFiscal(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-primary"
            />
            <span className="space-y-0.5">
              <strong className="block text-foreground">Chiudi solo la cassa, senza chiusura fiscale (Rapporto Z)</strong>
              <span className="block text-xs text-muted-foreground">
                Metti la spunta se la chiusura fiscale è già stata fatta oppure verrà fatta da un’altra postazione.
              </span>
            </span>
          </label>
        )}

        {!checking && !hasOpen && summary && showTotemReset && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-background p-3.5 text-sm">
            <input
              type="checkbox"
              checked={resetOrderNumber}
              disabled={closing}
              onChange={(e) => setResetOrderNumber(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-primary"
            />
            <span className="space-y-0.5">
              <strong className="block text-foreground">Azzera la numerazione del Totem a 001 per la prossima apertura</strong>
              <span className="block text-xs text-muted-foreground">
                Togli la spunta se stai facendo solo una chiusura temporanea e vuoi mantenere la numerazione attuale.
              </span>
            </span>
          </label>
        )}

        {step && <p role="status" className="text-sm font-bold text-primary">{step}</p>}
        {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-bold text-destructive">{error}</p>}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" disabled={closing} onClick={onClose}>Annulla</Button>
          {!checking && !hasOpen && summary && (
            <Button variant="destructive" disabled={closing} onClick={() => void confirmClose()}>
              <Lock size={17} />
              {closing
                ? 'Chiusura in corso…'
                : runFiscalClose
                  ? 'Avvia Chiusura Fiscale e Chiudi cassa'
                  : fiscalActive
                    ? 'Chiudi cassa senza chiusura fiscale'
                    : 'Chiudi cassa (Modalità Demo)'}
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}