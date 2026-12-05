import { z } from "zod";

export const INVOICE_MODES = {
  off: "Spenta",
  enabled: "In cassa + Riviera Fattura",
  standalone: "Solo Riviera Fattura",
} as const;
export type InvoiceMode = keyof typeof INVOICE_MODES;
export const cleanInvoiceMode = (v: unknown): InvoiceMode =>
  v === "enabled" || v === "standalone" ? v : "off";
export const invoiceAllowed = (
  mode: unknown,
  status: string,
  expires: string | null,
  today: string,
) => cleanInvoiceMode(mode) !== "off" && status !== "expired" && (!expires || expires >= today);
const text = (max: number) => z.string().trim().max(max);
export const partySchema = z.object({
  name: text(80),
  vat: text(11),
  taxCode: text(16),
  address: text(60),
  zip: text(5),
  city: text(60),
  province: text(2),
  sdi: text(7),
  pec: text(256),
});
export type InvoiceParty = z.infer<typeof partySchema>;
export const EMPTY_PARTY: InvoiceParty = {
  name: "",
  vat: "",
  taxCode: "",
  address: "",
  zip: "",
  city: "",
  province: "",
  sdi: "",
  pec: "",
};
export const sellerSchema = partySchema.extend({
  regime: z.literal("RF01"),
  startNumber: z.number().int().min(1).max(999999),
});
export type InvoiceSeller = z.infer<typeof sellerSchema>;
export const EMPTY_SELLER: InvoiceSeller = { ...EMPTY_PARTY, regime: "RF01", startNumber: 1 };
export const lineSchema = z.object({
  description: text(1000),
  qty: z
    .number()
    .positive()
    .max(99999)
    .refine(
      (n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001,
      "Usa al massimo due decimali nella quantità",
    ),
  price: z.number().nonnegative().max(999999),
  vat: z.union([z.literal(4), z.literal(5), z.literal(10), z.literal(22)]),
});
export type InvoiceLine = z.infer<typeof lineSchema>;
export const payloadSchema = z.object({
  seller: sellerSchema,
  buyer: partySchema,
  date: text(10),
  lines: z.array(lineSchema).min(1).max(200),
  pricesIncludeVat: z.boolean(),
  note: text(200),
  source: text(150),
  payment: z.enum(["unpaid", "cash", "card", "bank"]),
});
export type InvoicePayload = z.infer<typeof payloadSchema>;
export type InvoiceDocument = {
  id: string;
  status: "draft" | "prepared" | "submitted" | "rejected";
  revision: number;
  number: number | null;
  year: number | null;
  payload: InvoicePayload;
  xml: string;
  sdi_receipt: string;
  created_at: string;
};
export const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
export function invoiceTotals(payload: Pick<InvoicePayload, "lines" | "pricesIncludeVat">) {
  const rows = payload.lines.map((l) => {
    const unit = payload.pricesIncludeVat ? l.price / (1 + l.vat / 100) : l.price;
    return { ...l, unit: Math.round(unit * 1e8) / 1e8, net: cents(unit * l.qty) };
  });
  const rates = [...new Set(rows.map((l) => l.vat))].sort((a, b) => a - b);
  const summaries = rates.map((rate) => {
    const group = rows.filter((l) => l.vat === rate);
    const lineNet = cents(group.reduce((n, l) => n + l.net, 0));
    const gross = cents(group.reduce((n, l) => n + l.price * l.qty, 0));
    const net = payload.pricesIncludeVat ? cents(gross / (1 + rate / 100)) : lineNet;
    return {
      rate,
      net,
      rounding: cents(net - lineNet),
      tax: payload.pricesIncludeVat ? cents(gross - net) : cents((net * rate) / 100),
    };
  });
  const net = cents(summaries.reduce((n, g) => n + g.net, 0)),
    tax = cents(summaries.reduce((n, g) => n + g.tax, 0));
  return { rows, summaries, net, tax, total: cents(net + tax) };
}
export function validItalianVat(v: string) {
  if (!/^\d{11}$/.test(v) || /^0+$/.test(v)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    let n = Number(v[i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return (10 - (sum % 10)) % 10 === Number(v[10]);
}
export function validItalianTaxCode(v: string) {
  if (/^\d{11}$/.test(v)) return validItalianVat(v);
  if (
    !/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(
      v,
    )
  )
    return false;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const odd = [
    1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23,
  ];
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    const ch = v[i];
    if (!ch) return false;
    const index = /\d/.test(ch) ? Number(ch) : alphabet.indexOf(ch);
    sum += i % 2 === 0 ? (odd[index] ?? 0) : index;
  }
  return alphabet[sum % 26] === v[15];
}
export function validateInvoiceParty(p: InvoiceParty, seller = false) {
  if (!p.name || !p.address || !p.city || !/^\d{5}$/.test(p.zip) || !/^[A-Z]{2}$/.test(p.province))
    throw new Error("Completa denominazione, indirizzo, CAP, città e provincia (due lettere).");
  if ((seller || p.vat) && !validItalianVat(p.vat))
    throw new Error("Partita IVA italiana non valida.");
  if (!seller && !p.vat && !validItalianTaxCode(p.taxCode))
    throw new Error("Inserisci la Partita IVA o il codice fiscale del cliente.");
  if (p.taxCode && !validItalianTaxCode(p.taxCode)) throw new Error("Codice fiscale non valido.");
  if (p.sdi && !/^[A-Z0-9]{7}$/.test(p.sdi))
    throw new Error("Il codice destinatario deve avere 7 caratteri (clienti privati).");
  if (p.pec && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.pec)) throw new Error("PEC non valida.");
}
export function validateInvoiceReady(raw: unknown): InvoicePayload {
  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error(
      "Controlla le righe e i dati della fattura: usa importi validi, quantità positive e al massimo due decimali.",
    );
  const p = parsed.data;
  validateInvoiceParty(p.seller, true);
  validateInvoiceParty(p.buyer);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(p.date) ||
    Number.isNaN(Date.parse(p.date)) ||
    new Date(p.date).toISOString().slice(0, 10) !== p.date
  )
    throw new Error("Data fattura non valida.");
  if (Number(p.date.slice(0, 4)) < 2020 || Number(p.date.slice(0, 4)) > 2079)
    throw new Error("Data fattura fuori dall’intervallo supportato.");
  if (p.lines.some((l) => !l.description))
    throw new Error("Inserisci la descrizione di tutte le righe.");
  if (invoiceTotals(p).total <= 0) throw new Error("Il totale deve essere maggiore di zero.");
  return p;
}
export const xmlEscape = (s: string) =>
  s.replace(
    /[<>&"']/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c] ?? c,
  );
const tag = (name: string, value: string | number) =>
  `<${name}>${xmlEscape(String(value))}</${name}>`;
const decimal = (n: number) => n.toFixed(2);
function partyXml(p: InvoiceParty, seller = false) {
  const tax =
    (p.vat ? `<IdFiscaleIVA><IdPaese>IT</IdPaese>${tag("IdCodice", p.vat)}</IdFiscaleIVA>` : "") +
    (p.taxCode ? tag("CodiceFiscale", p.taxCode) : "");
  return `<DatiAnagrafici>${tax}<Anagrafica>${tag("Denominazione", p.name)}</Anagrafica>${seller ? "<RegimeFiscale>RF01</RegimeFiscale>" : ""}</DatiAnagrafici><Sede>${tag("Indirizzo", p.address)}${tag("CAP", p.zip)}${tag("Comune", p.city)}${tag("Provincia", p.province)}<Nazione>IT</Nazione></Sede>`;
}
/** XML template: number assignment and storage happen atomically in the database. */
export function invoiceXml(p: InvoicePayload) {
  validateInvoiceReady(p);
  const t = invoiceTotals(p);
  const payment =
    p.payment === "unpaid"
      ? ""
      : `<DatiPagamento><CondizioniPagamento>TP02</CondizioniPagamento><DettaglioPagamento>${tag("ModalitaPagamento", p.payment === "cash" ? "MP01" : p.payment === "card" ? "MP08" : "MP05")}${tag("ImportoPagamento", decimal(t.total))}</DettaglioPagamento></DatiPagamento>`;
  return `<?xml version="1.0" encoding="UTF-8"?><p:FatturaElettronica xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2" versione="FPR12"><FatturaElettronicaHeader><DatiTrasmissione><IdTrasmittente><IdPaese>IT</IdPaese>${tag("IdCodice", p.seller.vat)}</IdTrasmittente><ProgressivoInvio>__RIVIERA_YEAR____RIVIERA_NUMBER__</ProgressivoInvio><FormatoTrasmissione>FPR12</FormatoTrasmissione>${tag("CodiceDestinatario", p.buyer.sdi || "0000000")}${p.buyer.pec && !p.buyer.sdi ? tag("PECDestinatario", p.buyer.pec) : ""}</DatiTrasmissione><CedentePrestatore>${partyXml(p.seller, true)}</CedentePrestatore><CessionarioCommittente>${partyXml(p.buyer)}</CessionarioCommittente></FatturaElettronicaHeader><FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><TipoDocumento>TD01</TipoDocumento><Divisa>EUR</Divisa>${tag("Data", p.date)}<Numero>RF-__RIVIERA_NUMBER__/__RIVIERA_YEAR__</Numero>${tag("ImportoTotaleDocumento", decimal(t.total))}${p.note ? tag("Causale", p.note) : ""}</DatiGeneraliDocumento></DatiGenerali><DatiBeniServizi>${t.rows.map((l, i) => `<DettaglioLinee>${tag("NumeroLinea", i + 1)}${tag("Descrizione", l.description)}${tag("Quantita", l.qty.toFixed(2))}${tag("PrezzoUnitario", l.unit.toFixed(8))}${tag("PrezzoTotale", decimal(l.net))}${tag("AliquotaIVA", decimal(l.vat))}</DettaglioLinee>`).join("")}${t.summaries.map((g) => `<DatiRiepilogo>${tag("AliquotaIVA", decimal(g.rate))}${g.rounding ? tag("Arrotondamento", decimal(g.rounding)) : ""}${tag("ImponibileImporto", decimal(g.net))}${tag("Imposta", decimal(g.tax))}<EsigibilitaIVA>I</EsigibilitaIVA></DatiRiepilogo>`).join("")}</DatiBeniServizi>${payment}</FatturaElettronicaBody></p:FatturaElettronica>`;
}
export const INVOICE_SEED_KEY = "riviera-invoice-draft";
/** Allocate the net-of-discount cash total to gross lines, without touching the account. */
export function cashInvoiceSeed(
  lines: { name: string; qty: number; price: number }[],
  total: number,
  source: string,
) {
  const subtotal = lines.reduce((n, l) => n + l.qty * l.price, 0);
  let allocated = 0;
  const rows = lines.map((l, i) => {
    const price =
      i === lines.length - 1
        ? cents(total - allocated)
        : cents(subtotal > 0 ? (l.qty * l.price * total) / subtotal : 0);
    allocated = cents(allocated + price);
    return {
      description: `${l.qty} × ${l.name}`,
      qty: 1,
      price: Math.max(0, price),
      vat: 10 as const,
    };
  });
  return { lines: rows, source: source.slice(0, 150) };
}
