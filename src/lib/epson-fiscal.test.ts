import { afterEach, describe, expect, it, vi } from "vitest";
import { assertFiscalIdle, fiscalConfigKey, fiscalEndpoint, fiscalXml, parseFiscalReply, readFiscalConfig, sendFiscalCommand } from "./epson-fiscal";

const config = { ip: "192.168.1.50", https: true, operator: 1 };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("Epson FP-81II RT separata dalla cucina", () => {
  it("separa configurazione fiscale e locali", () => {
    expect(fiscalConfigKey("/cassa")).toBe("epson-fiscal:dallaprof");
    expect(fiscalConfigKey("/damario/cassa")).toBe("epson-fiscal:damario");
    expect(readFiscalConfig(null)).toEqual({ ip: "", https: true, operator: 1 });
  });
  it("rilegge le impostazioni e ripara dati corrotti", () => {
    expect(readFiscalConfig(JSON.stringify(config))).toEqual(config);
    expect(readFiscalConfig('{"operator":99}').operator).toBe(1);
    expect(readFiscalConfig("broken").ip).toBe("");
  });
  it("usa l’indirizzo fiscale, non quello delle comande", () => {
    expect(fiscalEndpoint(config, true)).toBe("https://192.168.1.50/cgi-bin/fpmate.cgi?devid=local_printer&timeout=10000");
  });
  it("rifiuta indirizzi esterni, URL e indirizzi non validi", () => {
    for (const ip of ["8.8.8.8", "127.0.0.1", "192.168.1.256", "192.168.1.255", "https://192.168.1.50", "192.168.1.50/path", "192.168.01.50"]) {
      expect(() => fiscalEndpoint({ ...config, ip }, true)).toThrow();
    }
  });
  it("blocca HTTP dalla pagina sicura", () => {
    expect(() => fiscalEndpoint({ ...config, https: false }, true)).toThrow();
    expect(fiscalEndpoint({ ...config, https: false }, false)).toContain("http://");
  });
  it("legge lo stato senza aprire o chiudere documenti", () => {
    expect(fiscalXml("rt-status", 1)).toContain('<queryPrinterStatus operator="1" statusType="1" />');
    expect(fiscalXml("basic-status", 1)).toContain('statusType="0"');
    expect(fiscalXml("rt-status", 1)).not.toMatch(/beginFiscal|printZReport|resetPrinter/);
  });
  it("stampa soltanto una prova NON fiscale, senza vendite o chiusure", () => {
    const doc = new DOMParser().parseFromString(fiscalXml("test", 1), "application/xml");
    expect(doc.getElementsByTagName("printerNonFiscal")).toHaveLength(1);
    expect(Array.from(doc.getElementsByTagName("printerNonFiscal")[0]?.children ?? []).map((node) => node.tagName)).toEqual(["beginNonFiscal", "printNormal", "printNormal", "endNonFiscal"]);
  });
  it("rifiuta comandi fuori dalla lista e operatori non validi", () => {
    expect(() => fiscalXml("sale" as "test", 1)).toThrow();
    expect(() => fiscalXml("test", 0)).toThrow();
  });
  it("riconosce una risposta Epson e lo stato aperto/chiuso reale", () => {
    expect(parseFiscalReply('<response success="true" status="0"><addInfo><rtDailyOpen>0</rtDailyOpen><rtFileToSend>2</rtFileToSend></addInfo></response>').info).toEqual({ rtDailyOpen: "0", rtFileToSend: "2" });
  });
  it("non scambia errori o HTML per una conferma", () => {
    expect(() => parseFiscalReply('<response success="false" code="PRINTER ERROR" status="17" />')).toThrow("PRINTER ERROR");
    expect(() => parseFiscalReply("<html><body>OK</body></html>")).toThrow();
    expect(() => parseFiscalReply('<response success="true">')).toThrow();
  });
  it("non stampa sopra uno scontrino aperto o in stato sconosciuto", () => {
    expect(() => assertFiscalIdle({ status: "", info: { fpStatus: "00110" } })).not.toThrow();
    for (const fpStatus of ["00100", "00130", "30110", "00112", "", "unknown"]) {
      expect(() => assertFiscalIdle({ status: "", info: { fpStatus } })).toThrow();
    }
  });
  it("blocca la richiesta di stampa se Cassa Pro ha un documento aperto", async () => {
    const request = vi.fn().mockResolvedValue(new Response('<response success="true"><addInfo><fpStatus>00100</fpStatus></addInfo></response>'));
    vi.stubGlobal("fetch", request);
    await expect(sendFiscalCommand(config, "test", true)).rejects.toThrow("Prova bloccata");
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ body: fiscalXml("basic-status", 1) }));
  });
  it("non ritenta automaticamente una stampa con esito incerto", async () => {
    const request = vi.fn().mockRejectedValue(new TypeError("network"));
    vi.stubGlobal("fetch", request);
    await expect(sendFiscalCommand(config, "test", true)).rejects.toThrow("controlla il foglietto");
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("invia la prova e legge la conferma senza credenziali del sito", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response('<response success="true"><addInfo><fpStatus>00110</fpStatus></addInfo></response>')).mockResolvedValueOnce(new Response('<response success="true" status="0" />'));
    vi.stubGlobal("fetch", request);
    await expect(sendFiscalCommand(config, "test", true)).resolves.toEqual({ status: "0", info: {} });
    expect(request).toHaveBeenCalledWith(fiscalEndpoint(config, true), expect.objectContaining({ credentials: "omit", redirect: "error", body: fiscalXml("test", 1) }));
  });
});