import { afterEach, describe, expect, it, vi } from "vitest";
import { emitFiscalReceiptSafe, verifyAndRetryFiscalReceipt } from "./fiscal-retry";

const config = { ip: "192.168.1.50", https: true, operator: 1, department: 1, auto: true };
const order = { items: [{ name: "Piadina", price: 8, qty: 1 }], total: 8 };

const idleXml = (receiptNumber?: string) =>
  `<response success="true"><addInfo><fpStatus>00110</fpStatus>${receiptNumber ? `<fiscalReceiptNumber>${receiptNumber}</fiscalReceiptNumber>` : ""}</addInfo></response>`;
const busyXml = '<response success="true"><addInfo><fpStatus>00100</fpStatus></addInfo></response>';
const okXml = '<response success="true" status="0" />';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Verifica e riprova sicura scontrino fiscale", () => {
  it("se la stampante era senza carta prima dell’invio (precheck), riprova ed emette un solo scontrino", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(busyXml))
      .mockResolvedValueOnce(new Response(idleXml("0010")))
      .mockResolvedValueOnce(new Response(okXml));
    vi.stubGlobal("fetch", request);

    const first = await emitFiscalReceiptSafe(config, order, "cash", true, "Cliente 1");
    expect(first.ok).toBe(false);
    if (first.ok) return;
    expect(first.pending.stage).toBe("precheck");

    const retry = await verifyAndRetryFiscalReceipt(config, first.pending, true);
    expect(retry.outcome).toBe("emitted");
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("se la carta finisce a metà stampa e il contatore fiscale avanza al cambio rotolo, NON emette un duplicato", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(idleXml("0042")))
      .mockRejectedValueOnce(new TypeError("network drop"))
      .mockResolvedValueOnce(new Response(idleXml("0043")));
    vi.stubGlobal("fetch", request);

    const first = await emitFiscalReceiptSafe(config, order, "card", true, "Cliente 2");
    expect(first.ok).toBe(false);
    if (first.ok) return;
    expect(first.pending.stage).toBe("post_send");
    expect(first.pending.beforeReceiptNumber).toBe("0042");

    const retry = await verifyAndRetryFiscalReceipt(config, first.pending, true);
    expect(retry.outcome).toBe("already_emitted");
    if (retry.outcome !== "already_emitted") return;
    expect(retry.receiptNumber).toBe("0043");
    // Solo 3 chiamate: basic-status, invio fallito, basic-status di verifica. Nessun secondo invio!
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("se l’errore avviene dopo l’invio ma il contatore non è avanzato e la stampante è libera, emette in sicurezza", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(idleXml("0042")))
      .mockResolvedValueOnce(new Response('<response success="false" code="PAPER_END" status="17" />'))
      .mockResolvedValueOnce(new Response(idleXml("0042")))
      .mockResolvedValueOnce(new Response(okXml));
    vi.stubGlobal("fetch", request);

    const first = await emitFiscalReceiptSafe(config, order, "cash", true, "Cliente 3");
    expect(first.ok).toBe(false);
    if (first.ok) return;

    const retry = await verifyAndRetryFiscalReceipt(config, first.pending, true);
    expect(retry.outcome).toBe("emitted");
    expect(request).toHaveBeenCalledTimes(4);
  });

  it("se il firmware non fornisce il contatore e l’errore è post-invio, chiede controllo visivo prima di riemettere", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(idleXml()))
      .mockRejectedValueOnce(new TypeError("timeout"))
      .mockResolvedValueOnce(new Response(idleXml()))
      .mockResolvedValueOnce(new Response(idleXml()))
      .mockResolvedValueOnce(new Response(okXml));
    vi.stubGlobal("fetch", request);

    const first = await emitFiscalReceiptSafe(config, order, "cash", true, "Cliente 4");
    expect(first.ok).toBe(false);
    if (first.ok) return;

    const check = await verifyAndRetryFiscalReceipt(config, first.pending, true);
    expect(check.outcome).toBe("manual_check_required");
    expect(request).toHaveBeenCalledTimes(3);

    const forced = await verifyAndRetryFiscalReceipt(config, first.pending, true, { confirmedNotPrinted: true });
    expect(forced.outcome).toBe("emitted");
    expect(request).toHaveBeenCalledTimes(5);
  });

  it("se la stampante è ancora occupata o senza carta, blocca la riprova senza inviare nulla", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(busyXml))
      .mockResolvedValueOnce(new Response(busyXml));
    vi.stubGlobal("fetch", request);

    const first = await emitFiscalReceiptSafe(config, order, "cash", true, "Cliente 5");
    expect(first.ok).toBe(false);
    if (first.ok) return;

    const retry = await verifyAndRetryFiscalReceipt(config, first.pending, true);
    expect(retry.outcome).toBe("still_busy");
    expect(request).toHaveBeenCalledTimes(2);
  });
});