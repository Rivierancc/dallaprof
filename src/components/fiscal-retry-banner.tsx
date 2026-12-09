import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrinterPageLink } from "@/components/printer-page-link";
import { fiscalConfigKey, readFiscalConfig } from "@/lib/epson-fiscal";
import { euro } from "@/lib/menu";
import type { PendingFiscalReceipt } from "@/lib/fiscal-retry";

export function FiscalRetryBanner({
  pending,
  busy,
  onVerifyRetry,
  onConfirmAlreadyPrinted,
  onForceEmit,
  onDismiss,
}: {
  pending: PendingFiscalReceipt;
  busy: boolean;
  onVerifyRetry: () => void;
  onConfirmAlreadyPrinted: () => void;
  onForceEmit: () => void;
  onDismiss: () => void;
}) {
  const config = readFiscalConfig(typeof window === "undefined" ? null : localStorage.getItem(fiscalConfigKey(window.location.pathname)));
  return (
    <div
      role="alert"
      className="my-2 flex flex-col gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-destructive" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">
            Scontrino fiscale non emesso · {pending.reference} ({euro(pending.order.total)})
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{pending.error}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PrinterPageLink config={config} name="Registratore fiscale" />
        {pending.needsManualConfirm ? (
          <>
            <Button size="sm" variant="outline" disabled={busy} onClick={onConfirmAlreadyPrinted}>
              <CheckCircle2 size={15} />
              È già uscito
            </Button>
            <Button size="sm" variant="destructive" disabled={busy} onClick={onForceEmit}>
              <RefreshCw size={15} />
              {busy ? "Invio in corso…" : "Non è uscito: emetti ora"}
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" disabled={busy} onClick={onVerifyRetry}>
              <RefreshCw size={15} />
              {busy ? "Verifica stampante…" : "Verifica e riprova scontrino"}
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={onDismiss}>
              Chiudi avviso
            </Button>
          </>
        )}
      </div>
    </div>
  );
}