import {
  assertFiscalIdle,
  fiscalEndpoint,
  fiscalReceiptXml,
  postFiscalXml,
  sendFiscalCommand,
  type FiscalConfig,
  type FiscalMethod,
  type FiscalOrderInput,
  type FiscalReply,
} from "@/lib/epson-fiscal";

export type PendingFiscalReceipt = {
  id: string;
  reference: string;
  order: FiscalOrderInput;
  method: FiscalMethod;
  stage: "precheck" | "post_send";
  beforeReceiptNumber: string | null;
  error: string;
  needsManualConfirm?: boolean;
  paymentId?: string;
  /** 'table' quando paymentId è un tavolo chiuso dalla Sala. */
  paymentKind?: "payment" | "table";
};

export type FiscalEmitAttempt =
  | { ok: true; reply: FiscalReply }
  | { ok: false; pending: PendingFiscalReceipt };

export type FiscalRetryResult =
  | { outcome: "emitted"; reply: FiscalReply; message: string }
  | { outcome: "already_emitted"; receiptNumber: string; message: string }
  | { outcome: "still_busy"; message: string }
  | { outcome: "manual_check_required"; message: string }
  | { outcome: "failed"; pending: PendingFiscalReceipt; message: string };

const readReceiptNumber = (reply: FiscalReply): string | null => {
  const num = reply.info["fiscalReceiptNumber"]?.trim();
  return num ? num : null;
};

export async function emitFiscalReceiptSafe(
  config: FiscalConfig,
  order: FiscalOrderInput,
  method: FiscalMethod,
  securePage: boolean,
  reference: string,
  labels?: string[],
): Promise<FiscalEmitAttempt> {
  let url: string;
  let body: string;
  let beforeReceiptNumber: string | null = null;
  try {
    url = fiscalEndpoint(config, securePage);
    body = fiscalReceiptXml(order, method, config.operator, config.department, labels);
    const statusReply = await sendFiscalCommand(config, "basic-status", securePage);
    assertFiscalIdle(statusReply);
    beforeReceiptNumber = readReceiptNumber(statusReply);
  } catch (err) {
    return {
      ok: false,
      pending: {
        id: crypto.randomUUID(),
        reference,
        order,
        method,
        stage: "precheck",
        beforeReceiptNumber: null,
        error: err instanceof Error ? err.message : "Stampante fiscale non pronta.",
      },
    };
  }

  try {
    const reply = await postFiscalXml(url, body);
    return { ok: true, reply };
  } catch (err) {
    return {
      ok: false,
      pending: {
        id: crypto.randomUUID(),
        reference,
        order,
        method,
        stage: "post_send",
        beforeReceiptNumber,
        error: err instanceof Error ? err.message : "Errore durante l’emissione dello scontrino fiscale.",
      },
    };
  }
}

export async function verifyAndRetryFiscalReceipt(
  config: FiscalConfig,
  pending: PendingFiscalReceipt,
  securePage: boolean,
  options?: { confirmedNotPrinted?: boolean; labels?: string[] },
): Promise<FiscalRetryResult> {
  let url: string;
  let body: string;
  let statusReply: FiscalReply;
  try {
    url = fiscalEndpoint(config, securePage);
    body = fiscalReceiptXml(pending.order, pending.method, config.operator, config.department, options?.labels);
    statusReply = await sendFiscalCommand(config, "basic-status", securePage);
    assertFiscalIdle(statusReply);
  } catch (err) {
    return {
      outcome: "still_busy",
      message: err instanceof Error
        ? `Stampante non ancora pronta: ${err.message}`
        : "La stampante non è ancora pronta. Controlla rotolo e coperchio prima di riprovare.",
    };
  }

  const afterReceiptNumber = readReceiptNumber(statusReply);

  if (pending.stage === "post_send") {
    if (pending.beforeReceiptNumber && afterReceiptNumber && afterReceiptNumber !== pending.beforeReceiptNumber) {
      return {
        outcome: "already_emitted",
        receiptNumber: afterReceiptNumber,
        message: `Scontrino fiscale già completato dalla stampante (doc. ${afterReceiptNumber}). Nessun duplicato emesso.`,
      };
    }
    const counterUnchanged = Boolean(
      pending.beforeReceiptNumber && afterReceiptNumber && afterReceiptNumber === pending.beforeReceiptNumber,
    );
    if (!counterUnchanged && !options?.confirmedNotPrinted) {
      return {
        outcome: "manual_check_required",
        message:
          "La stampante è ora libera, ma lo scontrino era già stato inviato prima dell’errore. Controlla il rotolo: se lo scontrino è uscito alla chiusura del coperchio premi «È già uscito»; solo se non è uscito nulla conferma l’emissione.",
      };
    }
  }

  try {
    const reply = await postFiscalXml(url, body);
    return { outcome: "emitted", reply, message: "Scontrino fiscale emesso." };
  } catch (err) {
    return {
      outcome: "failed",
      pending: {
        ...pending,
        stage: "post_send",
        beforeReceiptNumber: afterReceiptNumber ?? pending.beforeReceiptNumber,
        error: err instanceof Error ? err.message : "Errore durante l’emissione dello scontrino fiscale.",
      },
      message: err instanceof Error ? err.message : "Errore durante l’emissione dello scontrino fiscale.",
    };
  }
}