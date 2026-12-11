import { describe, expect, it } from "vitest";
import {
  cashInvoiceSeed,
  clientTaxKey,
  cleanInvoiceMode,
  invoiceAllowed,
  invoiceTotals,
  invoiceXml,
  invoiceFileName,
  invoiceTransmitterCode,
  rankCashOrdersForClient,
  validateInvoiceClientDraft,
  validateInvoiceReady,
  validateInvoiceProfile,
  validItalianTaxCode,
  validItalianVat,
  FISCAL_REGIMES,
  VAT_COMPARTMENTS,
  EMPTY_PARTY,
  EMPTY_SELLER,
  sellerSchema,
  type InvoiceCashOrder,
  type InvoicePayload,
} from "./invoices";
import { cleanPublicLicense } from "./license";
import { stripSlug } from "./venue";
const party = {
  ...EMPTY_PARTY,
  name: "Attività di prova",
  vat: "01234567897",
  address: "Via Roma 1",
  zip: "16100",
  city: "Genova",
  province: "GE",
};
const payload: InvoicePayload = {
  seller: { ...EMPTY_SELLER, ...party },
  buyer: party,
  date: "2026-12-05",
  lines: [{ description: "Somministrazione", qty: 1, price: 110, vat: 10 }],
  pricesIncludeVat: true,
  note: "",
  source: "",
  payment: "unpaid",
};
describe("Riviera Fattura", () => {
  it("lascia vuota la numerazione delle nuove casse finché il personale non la imposta", () => {
    expect(EMPTY_SELLER.startNumber).toBeNull();
    const { startNumber: _initial, ...unconfigured } = EMPTY_SELLER;
    expect(sellerSchema.parse(unconfigured).startNumber).toBeNull();
    expect(sellerSchema.parse({ ...EMPTY_SELLER, startNumber: 3 }).startNumber).toBe(3);
    expect(sellerSchema.safeParse({ ...EMPTY_SELLER, startNumber: 0 }).success).toBe(false);
  });
  it("impedisce di salvare una nuova configurazione senza il controllo del numero iniziale", () => {
    expect(() => validateInvoiceProfile({ ...payload.seller, startNumber: null })).toThrow("Controlla e inserisci il primo numero");
    expect(() => validateInvoiceProfile({ ...payload.seller, startNumber: 1 })).not.toThrow();
  });
  it("resta spenta quando il fornitore non ha abilitato la funzione", () => {
    expect(cleanInvoiceMode(undefined)).toBe("off");
    expect(cleanPublicLicense({}).invoice_mode).toBe("off");
    expect(invoiceAllowed("off", "active", null, "2026-12-05")).toBe(false);
  });
  it("si abilita per attività anche senza cassa", () => {
    expect(invoiceAllowed("standalone", "active", null, "2026-12-05")).toBe(true);
    expect(cleanPublicLicense({ invoice_mode: "enabled", cash_mode: "off" }).invoice_mode).toBe(
      "enabled",
    );
  });
  it("non è accessibile quando la licenza scade", () => {
    expect(invoiceAllowed("enabled", "expired", null, "2026-12-05")).toBe(false);
    expect(invoiceAllowed("enabled", "active", "2026-12-04", "2026-12-05")).toBe(false);
    expect(invoiceAllowed("enabled", "active", "2026-12-05", "2026-12-05")).toBe(true);
  });
  it("mantiene la sigla dell’attività anche per la pagina autonoma", () => {
    expect(stripSlug("/fatture")).toEqual({ slug: null, path: "/fatture" });
    expect(stripSlug("/iemme/fatture")).toEqual({ slug: "iemme", path: "/fatture" });
  });
  it("scorpora 10% IVA da 110 euro: imponibile 100, IVA 10", () => {
    expect(invoiceTotals(payload)).toMatchObject({ net: 100, tax: 10, total: 110 });
  });
  it("calcola aliquote distinte senza forzare 10% sulle altre attività", () => {
    const p = {
      pricesIncludeVat: false,
      lines: [
        { description: "A", price: 100, qty: 1, vat: 22 as const },
        { description: "B", price: 100, qty: 1, vat: 4 as const },
      ],
    };
    expect(invoiceTotals(p)).toMatchObject({ net: 200, tax: 26, total: 226 });
  });
  it("mantiene i centesimi del totale lordo con arrotondamento esplicito", () => {
    const p = {
      pricesIncludeVat: true,
      lines: Array.from({ length: 3 }, () => ({
        description: "A",
        price: 0.05,
        qty: 1,
        vat: 10 as const,
      })),
    };
    expect(invoiceTotals(p)).toMatchObject({ net: 0.14, tax: 0.01, total: 0.15 });
    expect(invoiceTotals(p).summaries[0]?.rounding).toBe(-0.01);
  });
  it("copia lo sconto del conto 48 da 26 a 24 senza cambiare le righe originali", () => {
    const lines = [
      { name: "Piadina", price: 10, qty: 2 },
      { name: "Chinotto", price: 3, qty: 1 },
      { name: "Sprite", price: 3, qty: 1 },
    ];
    const seed = cashInvoiceSeed(lines, 24, "Totem 048");
    expect(seed.lines.reduce((n, l) => n + l.price * l.qty, 0)).toBe(24);
    expect(invoiceTotals({ ...payload, lines: seed.lines }).total).toBe(24);
    expect(lines[0]?.price).toBe(10);
  });
  it("rifiuta Partita IVA o codice fiscale con cifra di controllo errata", () => {
    expect(validItalianVat("01234567897")).toBe(true);
    expect(validItalianVat("01234567890")).toBe(false);
    expect(validItalianTaxCode("RSSMRA80A01H501U")).toBe(true);
    expect(validItalianTaxCode("RSSMRA80A01H501A")).toBe(false);
  });
  it("usa il codice fiscale del trasmittente nell’XML e nel nome file, conservando la Partita IVA del cedente", () => {
    const seller = { ...payload.seller, taxCode: "RSSMRA80A01H501U" };
    const xml = invoiceXml({ ...payload, seller });
    expect(invoiceTransmitterCode({ ...seller, taxCode: " rssmra80a01h501u " })).toBe("RSSMRA80A01H501U");
    expect(xml).toContain("<IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>RSSMRA80A01H501U</IdCodice></IdTrasmittente>");
    expect(xml).toContain("<CedentePrestatore><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>01234567897</IdCodice></IdFiscaleIVA>");
    expect(invoiceFileName({ year: 2026, number: 3, payload: { ...payload, seller } })).toBe("ITRSSMRA80A01H501U_3KLMR.xml");
  });
  it("mantiene la Partita IVA come trasmittente quando non è indicato un codice fiscale", () => {
    expect(invoiceXml(payload)).toContain("<IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>01234567897</IdCodice></IdTrasmittente>");
    expect(invoiceFileName({ year: 2026, number: 3, payload })).toBe("IT01234567897_3KLMR.xml");
  });
  it("non prepara un XML senza intestazione o righe complete", () => {
    expect(() => validateInvoiceReady({ ...payload, seller: EMPTY_SELLER })).toThrow();
    expect(() =>
      validateInvoiceReady({ ...payload, lines: [{ ...payload.lines[0], description: "" }] }),
    ).toThrow();
  });
  it("non accetta una data inesistente", () => {
    expect(() => validateInvoiceReady({ ...payload, date: "2026-02-30" })).toThrow();
  });
  it("supporta regime forfettario RF19 con natura N2.2 nell’XML senza EsigibilitaIVA", () => {
    const forfettario: InvoicePayload = {
      ...payload,
      seller: { ...payload.seller, regime: "RF19" },
      lines: [{ description: "Consulenza", qty: 1, price: 250, vat: 0, natura: "N2.2" }],
    };
    const xml = invoiceXml(forfettario);
    expect(xml).toContain("<RegimeFiscale>RF19</RegimeFiscale>");
    expect(xml).toContain("<AliquotaIVA>0.00</AliquotaIVA><Natura>N2.2</Natura>");
    expect(xml).toContain("<RiferimentoNormativo>Regime forfettario art. 1 c. 54-89 L. 190/2014</RiferimentoNormativo>");
    expect(xml).not.toContain("<EsigibilitaIVA>");
    expect(invoiceTotals(forfettario)).toMatchObject({ net: 250, tax: 0, total: 250 });
  });
  it("separa nel riepilogo due righe a 0% con nature diverse e blocca 0% senza natura", () => {
    const multi: InvoicePayload = {
      ...payload,
      lines: [
        { description: "Prestazione esente", qty: 1, price: 100, vat: 0, natura: "N4" },
        { description: "Marca da bollo", qty: 1, price: 2, vat: 0, natura: "N1" },
      ],
    };
    const totals = invoiceTotals(multi);
    expect(totals.summaries).toHaveLength(2);
    expect(totals.summaries.map((s) => s.natura)).toEqual(["N1", "N4"]);
    expect(() =>
      validateInvoiceReady({ ...payload, lines: [{ description: "X", qty: 1, price: 10, vat: 0 }] }),
    ).toThrow();
    expect(FISCAL_REGIMES.length).toBeGreaterThanOrEqual(18);
    expect(VAT_COMPARTMENTS.some((c) => c.natura === "N6.7")).toBe(true);
  });
  it("valida un’anagrafica cliente manuale e genera la chiave fiscale coerente", () => {
    expect(() => validateInvoiceClientDraft({ ...EMPTY_PARTY })).toThrow("denominazione");
    expect(() =>
      validateInvoiceClientDraft({ ...EMPTY_PARTY, name: "Ditta Rossi", vat: "01234567890" }),
    ).toThrow("Partita IVA");
    expect(() =>
      validateInvoiceClientDraft({ ...EMPTY_PARTY, name: "Ditta Rossi", vat: "01234567897" }),
    ).not.toThrow();
    expect(clientTaxKey({ vat: "01234567897", taxCode: "" }, "abc")).toBe("01234567897");
    expect(clientTaxKey({ vat: "", taxCode: "rssmra80a01h501u" }, "abc")).toBe("RSSMRA80A01H501U");
    expect(clientTaxKey({ vat: "", taxCode: "" }, "abc")).toBe("id:abc");
  });
  it("ordina per prime le commesse collegate al cliente sia per ID che per nome libero", () => {
    const orders: InvoiceCashOrder[] = [
      {
        id: "1",
        label: "Altro Tavolo",
        customerNumber: 10,
        invoiceClientId: null,
        closedAt: null,
        updatedAt: "2026-12-07T09:00:00.000Z",
        total: 15,
        items: [{ name: "Panino", qty: 1, price: 15 }],
      },
      {
        id: "2",
        label: "Commessa Rossi Srl - cantiere",
        customerNumber: 11,
        invoiceClientId: null,
        closedAt: "2026-12-07T08:00:00.000Z",
        updatedAt: "2026-12-07T08:00:00.000Z",
        total: 40,
        items: [{ name: "Pranzo", qty: 4, price: 10 }],
      },
      {
        id: "3",
        label: "Commessa 99",
        customerNumber: 12,
        invoiceClientId: "client-rossi",
        closedAt: null,
        updatedAt: "2026-12-07T08:30:00.000Z",
        total: 25,
        items: [{ name: "Acqua", qty: 5, price: 5 }],
      },
    ];
    const ranked = rankCashOrdersForClient(orders, { id: "client-rossi", name: "Rossi Srl" });
    expect(ranked.map((r) => [r.order.id, r.matched])).toEqual([
      ["3", true],
      ["2", true],
      ["1", false],
    ]);
    const searched = rankCashOrdersForClient(orders, null, "cantiere");
    expect(searched.map((r) => r.order.id)).toEqual(["2"]);
  });
});
