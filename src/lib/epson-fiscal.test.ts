import { afterEach, describe, expect, it, vi } from "vitest";
import { assertFiscalIdle, drawerOpensFor, fiscalDrawerXml, fiscalMethodFor, sendFiscalDrawer, fiscalConfigKey, fiscalEndpoint, fiscalReceiptXml, fiscalXml, fiscalXReportXml, fiscalZReportXml, isFiscalModeActive, parseFiscalReply, readFiscalConfig, sendFiscalCommand, sendFiscalReceipt, sendFiscalZReport } from "./epson-fiscal";

const config = { ip: "192.168.1.50", https: true, operator: 1, department: 1, auto: false };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("Epson FP-81II RT separata dalla cucina", () => {
  it("rispetta l’interruttore cassetto senza spegnere il fiscale", () => {
    const off = readFiscalConfig(JSON.stringify({ ...config, auto: true, drawerAuto: false }));
    expect(drawerOpensFor("cash", off)).toBe(false);
    expect(isFiscalModeActive(off)).toBe(true);
    expect(drawerOpensFor("cash", readFiscalConfig(JSON.stringify(config)))).toBe(true);
    expect(drawerOpensFor("cash", { drawerAuto: true })).toBe(true);
    for (const method of ["card", "deliveroo", "justeat", "mypos"] as const) expect(drawerOpensFor(method, { drawerAuto: true })).toBe(false);
  });
  it("myPOS è elettronico e non apre il cassetto", () => {
    expect(fiscalMethodFor('mypos')).toBe('mypos');
    expect(drawerOpensFor(fiscalMethodFor('mypos'))).toBe(false);
    const xml = fiscalReceiptXml({items:[{name:'Articolo',qty:1,price:10}],total:10},fiscalMethodFor('mypos'),1,1);
    expect(xml).toContain('description="myPOS BCC"');
    expect(xml).toContain('paymentType="2"');
  });
  it("considera fiscale attiva solo l’emissione automatica con indirizzo configurato", () => {
    expect(isFiscalModeActive({ ...config, auto: true })).toBe(true);
    expect(isFiscalModeActive(config)).toBe(false);
    expect(isFiscalModeActive({ ...config, auto: true, ip: "" })).toBe(false);
    expect(isFiscalModeActive({ ...config, auto: true, ip: "   " })).toBe(false);
  });
  it("separa configurazione fiscale e locali", () => {
    expect(fiscalConfigKey("/cassa")).toBe("epson-fiscal:dallaprof");
    expect(fiscalConfigKey("/damario/cassa")).toBe("epson-fiscal:damario");
    expect(readFiscalConfig(null, "/damario/cassa")).toEqual({ ip: "", https: true, operator: 1, department: 1, auto: false });
  });
  it("preconfigura solo Dalla Prof anche dalla sua icona Cassa", () => {
    for (const path of ["/cassa", "/dallaprof/cassa", "/back-office"]) {
      expect(readFiscalConfig(null, path)).toEqual({ ip: "192.168.1.253", https: true, operator: 1, department: 1, auto: true });
    }
  });
  it("conserva l’indirizzo modificato e la disattivazione fiscale salvata", () => {
    expect(readFiscalConfig(JSON.stringify({ ...config, ip: "192.168.1.99", https: false, auto: false }), "/cassa"))
      .toEqual({ ...config, ip: "192.168.1.99", https: false, auto: false });
    expect(readFiscalConfig(JSON.stringify({ ...config, ip: "" }), "/cassa").ip).toBe("");
  });
  it("lascia gli altri locali senza IP e in modalità demo", () => {
    expect(readFiscalConfig(null, "/iemme/cassa")).toEqual({ ip: "", https: true, operator: 1, department: 1, auto: false });
  });
  it("rilegge le impostazioni e ripara dati corrotti", () => {
    expect(readFiscalConfig(JSON.stringify(config))).toEqual(config);
    expect(readFiscalConfig(JSON.stringify({ ...config, auto: true, department: 2 }))).toEqual({ ...config, auto: true, department: 2 });
    expect(readFiscalConfig('{"operator":99}').operator).toBe(1);
    expect(readFiscalConfig('{"department":0}').department).toBe(1);
    expect(readFiscalConfig('{"auto":"yes"}').auto).toBe(false);
    expect(readFiscalConfig("broken", "/damario/cassa").ip).toBe("");
  });
  it("usa l’indirizzo fiscale, non quello delle comande", () => {
    expect(fiscalEndpoint(config, true)).toBe("https://192.168.1.50/cgi-bin/fpmate.cgi?devid=local_printer&timeout=10000");
  });
  it("rifiuta indirizzi esterni, URL e indirizzi non validi", () => {
    for (const ip of ["8.8.8.8", "127.0.0.1", "192.168.1.256", "192.168.1.255", "https://192.168.1.50", "192.168.1.50/path", "192.168.01.50"]) {
      expect(() => fiscalEndpoint({ ...config, ip }, true)).toThrow();
    }
  });
  it("consente HTTP anche dalla pagina sicura quando HTTPS è disattivato", () => {
    expect(fiscalEndpoint({ ...config, https: false }, true)).toBe("http://192.168.1.50/cgi-bin/fpmate.cgi?devid=local_printer&timeout=10000");
    expect(fiscalEndpoint({ ...config, https: false }, false)).toBe("http://192.168.1.50/cgi-bin/fpmate.cgi?devid=local_printer&timeout=10000");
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
  it("blocca la richiesta di stampa se il registratore ha un documento aperto", async () => {
    const request = vi.fn().mockResolvedValue(new Response('<response success="true"><addInfo><fpStatus>00100</fpStatus></addInfo></response>'));
    vi.stubGlobal("fetch", request);
    await expect(sendFiscalCommand(config, "test", true)).rejects.toThrow();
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
  it("genera lo scontrino fiscale per contanti e carta con articoli, accenti puliti e sconto", () => {
    const cashXml = fiscalReceiptXml({ items: [{ name: "Caffè", price: 1.2, qty: 2 }], total: 2.4 }, "cash", 1, 1);
    const cashDoc = new DOMParser().parseFromString(cashXml, "application/xml");
    expect(cashDoc.getElementsByTagName("printerFiscalReceipt")).toHaveLength(1);
    expect(cashXml).toContain('<printRecItem operator="1" description="Caffe" quantity="2" unitPrice="1.20" department="1" justification="1" />');
    expect(cashXml).toContain('<printRecTotal operator="1" description="CONTANTI" payment="2.40" paymentType="0" index="1" justification="1" />');

    const cardXml = fiscalReceiptXml({ items: [{ name: "Menù Classico", price: 12, qty: 1 }], total: 10 }, "card", 2, 3);
    expect(cardXml).toContain('<printRecItem operator="2" description="Menu Classico" quantity="1" unitPrice="12.00" department="3" justification="1" />');
    expect(cardXml).toContain('<printRecSubtotalAdjustment operator="2" description="SCONTO" amount="2.00" adjustmentType="1" justification="1" />');
    expect(cardXml).toContain('<printRecTotal operator="2" description="CARTA DI CREDITO" payment="10.00" paymentType="2" index="1" justification="1" />');
  });
  it("lo sconto sul conto usa un tipo ammesso sul subtotale e precede il totale pagato", () => {
    const xml = fiscalReceiptXml({ items: [{ name: "Pirandello", price: 9, qty: 2 }, { name: "Acqua", price: 1.5, qty: 2 }, { name: "Caffè", price: 1.3, qty: 2 }], total: 21.6 }, "card", 1, 1);
    const adjust = /<printRecSubtotalAdjustment [^>]*amount="2\.00" adjustmentType="(\d+)"/.exec(xml);
    expect(["1", "2"]).toContain(adjust?.[1]);
    expect(xml.indexOf("printRecSubtotalAdjustment")).toBeLessThan(xml.indexOf("printRecTotal"));
    expect(xml).toContain('payment="21.60" paymentType="2"');
  });
  it("Just Eat e Deliveroo hanno la propria dicitura e restano pagamenti elettronici, senza aprire il cassetto", () => {
    const order = { items: [{ name: "Panino", price: 18.5, qty: 1 }], total: 18.5 };
    expect(fiscalReceiptXml(order, fiscalMethodFor("justeat"), 1, 1)).toContain('<printRecTotal operator="1" description="JUST EAT" payment="18.50" paymentType="2" index="1" justification="1" />');
    expect(fiscalReceiptXml(order, fiscalMethodFor("deliveroo"), 1, 1)).toContain('<printRecTotal operator="1" description="DELIVEROO" payment="18.50" paymentType="2" index="1" justification="1" />');
    expect(fiscalReceiptXml(order, fiscalMethodFor("carta"), 1, 1)).toContain('description="CARTA DI CREDITO" payment="18.50" paymentType="2"');
    expect(fiscalReceiptXml(order, fiscalMethodFor("contanti"), 1, 1)).toContain('description="CONTANTI" payment="18.50" paymentType="0"');
    expect(fiscalMethodFor("sconosciuto")).toBe("card");
    expect(drawerOpensFor("justeat")).toBe(false);
    expect(drawerOpensFor("deliveroo")).toBe(false);
  });
  it("rifiuta scontrini fiscali con importo nullo o negativo", () => {
    expect(() => fiscalReceiptXml({ items: [{ name: "Omaggio", price: 0, qty: 1 }], total: 0 }, "cash", 1, 1)).toThrow();
  });
  it("controlla lo stato libero prima di emettere lo scontrino fiscale e non ritenta", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response('<response success="true"><addInfo><fpStatus>00110</fpStatus></addInfo></response>'))
      .mockResolvedValueOnce(new Response('<response success="true" status="0" />'));
    vi.stubGlobal("fetch", request);
    const order = { items: [{ name: "Caffè", price: 1.2, qty: 1 }], total: 1.2 };
    await expect(sendFiscalReceipt(config, order, "card", true)).resolves.toEqual({ status: "0", info: {} });
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(fiscalEndpoint(config, true), expect.objectContaining({ body: fiscalReceiptXml(order, "card", 1, 1) }));
  });
  it("il cassetto si apre solo con lo scontrino in contanti, con un comando separato dal documento fiscale", async () => {
    expect(drawerOpensFor("cash")).toBe(true);
    expect(drawerOpensFor("card")).toBe(false);
    const xml = fiscalDrawerXml(1);
    expect(xml).toContain('<printerCommand><openDrawer operator="1" /></printerCommand>');
    expect(xml).not.toContain("printerFiscalReceipt");
    expect(fiscalReceiptXml({ items: [{ name: "Caffe", price: 1, qty: 1 }], total: 1 }, "cash", 1, 1)).not.toContain("openDrawer");
    expect(() => fiscalDrawerXml(0)).toThrow();
    const request = vi.fn().mockResolvedValue(new Response('<response success="true" code="" status="0" />'));
    vi.stubGlobal("fetch", request);
    await sendFiscalDrawer(config, true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(fiscalEndpoint(config, true), expect.objectContaining({ body: xml }));
  });
  it("il Rapporto X è una lettura: non contiene mai il comando di chiusura Z", () => {
    const xml = fiscalXReportXml(1);
    expect(xml).toContain('<printXReport operator="1" />');
    expect(xml).not.toContain("printZReport");
    expect(() => fiscalXReportXml(0)).toThrow();
  });
  it("genera il comando XML del Rapporto Z e rifiuta operatori non validi", () => {
    const xml = fiscalZReportXml(1);
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    expect(doc.getElementsByTagName("printerFiscalReport")).toHaveLength(1);
    expect(xml).toContain('<printZReport operator="1" timeout="60000" />');
    expect(() => fiscalZReportXml(0)).toThrow();
    expect(() => fiscalZReportXml(13)).toThrow();
  });
  it("controlla lo stato libero prima del Rapporto Z, usa timeout lungo e non ritenta", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response('<response success="true"><addInfo><fpStatus>00110</fpStatus></addInfo></response>'))
      .mockResolvedValueOnce(new Response('<response success="true" status="0" />'));
    vi.stubGlobal("fetch", request);
    await expect(sendFiscalZReport(config, true)).resolves.toEqual({ status: "0", info: {} });
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(
      fiscalEndpoint(config, true, 60000),
      expect.objectContaining({ credentials: "omit", redirect: "error", body: fiscalZReportXml(1) }),
    );
  });
  it("blocca il Rapporto Z se la stampante fiscale è occupata", async () => {
    const request = vi.fn().mockResolvedValue(new Response('<response success="true"><addInfo><fpStatus>00100</fpStatus></addInfo></response>'));
    vi.stubGlobal("fetch", request);
    await expect(sendFiscalZReport(config, true)).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
  });
});