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
export const FISCAL_REGIME_CODES = [
  "RF01", "RF19", "RF02", "RF04", "RF05", "RF06", "RF07", "RF08", "RF09",
  "RF10", "RF11", "RF12", "RF13", "RF14", "RF15", "RF16", "RF17", "RF18",
] as const;
export type FiscalRegime = (typeof FISCAL_REGIME_CODES)[number];
export const FISCAL_REGIMES: ReadonlyArray<{ code: FiscalRegime; label: string }> = [
  { code: "RF01", label: "RF01 · Regime ordinario" },
  { code: "RF19", label: "RF19 · Regime forfettario (L. 190/2014)" },
  { code: "RF02", label: "RF02 · Contribuenti minimi (L. 244/2007)" },
  { code: "RF04", label: "RF04 · Agricoltura, attività connesse e pesca" },
  { code: "RF05", label: "RF05 · Vendita sali e tabacchi" },
  { code: "RF06", label: "RF06 · Commercio fiammiferi" },
  { code: "RF07", label: "RF07 · Editoria" },
  { code: "RF08", label: "RF08 · Gestione servizi telefonia pubblica" },
  { code: "RF09", label: "RF09 · Rivendita documenti di trasporto pubblico e sosta" },
  { code: "RF10", label: "RF10 · Intrattenimenti, giochi e altre attività" },
  { code: "RF11", label: "RF11 · Agenzie viaggi e turismo" },
  { code: "RF12", label: "RF12 · Agriturismo" },
  { code: "RF13", label: "RF13 · Vendite a domicilio" },
  { code: "RF14", label: "RF14 · Rivendita beni usati, arte, antiquariato" },
  { code: "RF15", label: "RF15 · Agenzie vendite all’asta (arte/antiquariato)" },
  { code: "RF16", label: "RF16 · IVA per cassa P.A." },
  { code: "RF17", label: "RF17 · IVA per cassa (art. 32-bis D.L. 83/2012)" },
  { code: "RF18", label: "RF18 · Altro" },
];
export const VAT_NATURE_CODES = [
  "N1", "N2.1", "N2.2", "N3.1", "N3.2", "N3.3", "N3.4", "N3.5", "N3.6",
  "N4", "N5", "N6.1", "N6.2", "N6.3", "N6.4", "N6.5", "N6.6", "N6.7", "N6.8", "N6.9", "N7",
] as const;
export type InvoiceVatNatura = (typeof VAT_NATURE_CODES)[number];
export type VatCompartment = { key: string; vat: 0 | 4 | 5 | 10 | 22; natura?: InvoiceVatNatura; label: string; short: string; ref?: string };
export const VAT_COMPARTMENTS: readonly VatCompartment[] = [
  { key: "22", vat: 22, label: "22% · Ordinaria (rivendita, servizi, alcolici)", short: "22%" },
  { key: "10", vat: 10, label: "10% · Ridotta (ristorazione, alimentare, asporto)", short: "10%" },
  { key: "5", vat: 5, label: "5% · Ridotta speciale (erbe, alimenti specifici, socio-sanitarie)", short: "5%" },
  { key: "4", vat: 4, label: "4% · Minima (pane, latte, ortofrutta, artigianale prima necessità)", short: "4%" },
  { key: "0:N2.2", vat: 0, natura: "N2.2", label: "0% · N2.2 Forfettario / Minimi / Non soggette altri casi", short: "0% (N2.2)", ref: "Operazione non soggetta a IVA (N2.2)" },
  { key: "0:N1", vat: 0, natura: "N1", label: "0% · N1 Escluse art. 15 (bolli, anticipazioni documentate)", short: "0% (N1)", ref: "Esclusa ex art. 15 DPR 633/72" },
  { key: "0:N2.1", vat: 0, natura: "N2.1", label: "0% · N2.1 Non soggette (territorialità artt. 7–7-septies)", short: "0% (N2.1)", ref: "Non soggetta artt. 7-7-septies DPR 633/72" },
  { key: "0:N3.1", vat: 0, natura: "N3.1", label: "0% · N3.1 Non imponibili - esportazioni", short: "0% (N3.1)", ref: "Non imponibile art. 8 DPR 633/72" },
  { key: "0:N3.2", vat: 0, natura: "N3.2", label: "0% · N3.2 Non imponibili - cessioni intracomunitarie", short: "0% (N3.2)", ref: "Non imponibile art. 41 DL 331/93" },
  { key: "0:N3.3", vat: 0, natura: "N3.3", label: "0% · N3.3 Non imponibili - cessioni verso San Marino", short: "0% (N3.3)", ref: "Non imponibile art. 71 DPR 633/72" },
  { key: "0:N3.4", vat: 0, natura: "N3.4", label: "0% · N3.4 Non imponibili - assimilate esportazioni", short: "0% (N3.4)", ref: "Non imponibile art. 8-bis/9 DPR 633/72" },
  { key: "0:N3.5", vat: 0, natura: "N3.5", label: "0% · N3.5 Non imponibili - dichiarazioni d’intento", short: "0% (N3.5)", ref: "Non imponibile art. 8 c.1 lett. c DPR 633/72" },
  { key: "0:N3.6", vat: 0, natura: "N3.6", label: "0% · N3.6 Non imponibili - altre (no plafond)", short: "0% (N3.6)", ref: "Operazione non imponibile (N3.6)" },
  { key: "0:N4", vat: 0, natura: "N4", label: "0% · N4 Esenti (art. 10 DPR 633/72)", short: "0% (N4)", ref: "Esente art. 10 DPR 633/72" },
  { key: "0:N5", vat: 0, natura: "N5", label: "0% · N5 Regime del margine / IVA non esposta", short: "0% (N5)", ref: "Regime del margine / art. 74-ter DPR 633/72" },
  { key: "0:N6.1", vat: 0, natura: "N6.1", label: "0% · N6.1 Reverse charge - rottami e recupero", short: "0% (N6.1)", ref: "Inversione contabile art. 74 c.7-8 DPR 633/72" },
  { key: "0:N6.2", vat: 0, natura: "N6.2", label: "0% · N6.2 Reverse charge - oro e argento", short: "0% (N6.2)", ref: "Inversione contabile art. 17 c.5 DPR 633/72" },
  { key: "0:N6.3", vat: 0, natura: "N6.3", label: "0% · N6.3 Reverse charge - subappalto edile", short: "0% (N6.3)", ref: "Inversione contabile art. 17 c.6 lett. a DPR 633/72" },
  { key: "0:N6.4", vat: 0, natura: "N6.4", label: "0% · N6.4 Reverse charge - cessione fabbricati", short: "0% (N6.4)", ref: "Inversione contabile art. 17 c.6 lett. a-bis DPR 633/72" },
  { key: "0:N6.5", vat: 0, natura: "N6.5", label: "0% · N6.5 Reverse charge - telefoni cellulari", short: "0% (N6.5)", ref: "Inversione contabile art. 17 c.6 lett. b DPR 633/72" },
  { key: "0:N6.6", vat: 0, natura: "N6.6", label: "0% · N6.6 Reverse charge - prodotti elettronici", short: "0% (N6.6)", ref: "Inversione contabile art. 17 c.6 lett. c DPR 633/72" },
  { key: "0:N6.7", vat: 0, natura: "N6.7", label: "0% · N6.7 Reverse charge - prestazioni settore edile/pulizie", short: "0% (N6.7)", ref: "Inversione contabile art. 17 c.6 lett. a-ter DPR 633/72" },
  { key: "0:N6.8", vat: 0, natura: "N6.8", label: "0% · N6.8 Reverse charge - settore energetico", short: "0% (N6.8)", ref: "Inversione contabile art. 17 c.6 lett. d-bis/ter/quater" },
  { key: "0:N6.9", vat: 0, natura: "N6.9", label: "0% · N6.9 Reverse charge - altri casi", short: "0% (N6.9)", ref: "Inversione contabile (N6.9)" },
  { key: "0:N7", vat: 0, natura: "N7", label: "0% · N7 IVA assolta in altro Stato UE", short: "0% (N7)", ref: "IVA assolta in altro Stato UE (OSS/IOSS)" },
];
export const lineCompartmentKey = (l: Pick<InvoiceLine, "vat" | "natura">) =>
  l.vat === 0 ? `0:${l.natura ?? "N2.2"}` : String(l.vat);
export const vatLabelFor = (vat: number, natura?: InvoiceVatNatura) =>
  natura ? `0% (${natura})` : `${vat}%`;
export function vatNatureReference(natura: InvoiceVatNatura, regime: FiscalRegime) {
  if (natura === "N2.2" && regime === "RF19") return "Regime forfettario art. 1 c. 54-89 L. 190/2014";
  if (natura === "N2.2" && regime === "RF02") return "Regime contribuenti minimi art. 1 c. 96-117 L. 244/2007";
  return VAT_COMPARTMENTS.find((c) => c.natura === natura)?.ref ?? `Natura ${natura}`;
}
export const sellerSchema = partySchema.extend({
  regime: z.enum(FISCAL_REGIME_CODES),
  startNumber: z.number().int().min(1).max(999999).nullable().default(null),
});
export type InvoiceSeller = z.infer<typeof sellerSchema>;
export const EMPTY_SELLER: InvoiceSeller = { ...EMPTY_PARTY, regime: "RF01", startNumber: null };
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
  vat: z.union([z.literal(0), z.literal(4), z.literal(5), z.literal(10), z.literal(22)]),
  natura: z.enum(VAT_NATURE_CODES).optional(),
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
  const keys = [...new Set(rows.map((l) => lineCompartmentKey(l)))].sort((a, b) => {
    const aRate = Number(a.split(":")[0]);
    const bRate = Number(b.split(":")[0]);
    return aRate !== bRate ? aRate - bRate : a.localeCompare(b);
  });
  const summaries = keys.map((key) => {
    const group = rows.filter((l) => lineCompartmentKey(l) === key);
    const first = group[0];
    const rate = first?.vat ?? 0;
    const natura = rate === 0 ? first?.natura : undefined;
    const lineNet = cents(group.reduce((n, l) => n + l.net, 0));
    const gross = cents(group.reduce((n, l) => n + l.price * l.qty, 0));
    const net = payload.pricesIncludeVat ? cents(gross / (1 + rate / 100)) : lineNet;
    return {
      key,
      rate,
      ...(natura ? { natura } : {}),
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
export function validateInvoiceClientDraft(p: InvoiceParty) {
  if (!p.name.trim()) throw new Error("Inserisci la denominazione o il nome del cliente.");
  if (p.vat && !validItalianVat(p.vat)) throw new Error("Partita IVA italiana non valida.");
  if (p.taxCode && !validItalianTaxCode(p.taxCode)) throw new Error("Codice fiscale non valido.");
  if (p.zip && !/^\d{5}$/.test(p.zip)) throw new Error("Il CAP deve avere 5 cifre.");
  if (p.province && !/^[A-Z]{2}$/.test(p.province))
    throw new Error("La provincia deve avere 2 lettere (es. SV).");
  if (p.sdi && !/^[A-Z0-9]{7}$/.test(p.sdi))
    throw new Error("Il codice destinatario deve avere 7 caratteri.");
  if (p.pec && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.pec)) throw new Error("PEC non valida.");
}
export const clientTaxKey = (p: Pick<InvoiceParty, "vat" | "taxCode">, fallbackId: string) =>
  p.vat.trim() || p.taxCode.trim().toUpperCase() || `id:${fallbackId}`;
export function validateInvoiceProfile(profile: InvoiceSeller) {
  validateInvoiceParty(profile, true);
  if (profile.startNumber === null)
    throw new Error("Controlla e inserisci il primo numero della serie RF prima di salvare i Dati fiscali.");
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
  if (p.lines.some((l) => l.vat === 0 && !l.natura))
    throw new Error("Seleziona la natura IVA per tutte le righe con aliquota 0%.");
  if (p.lines.some((l) => l.vat > 0 && Boolean(l.natura)))
    throw new Error("La natura IVA va indicata solo per le righe con aliquota 0%.");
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
  const regime = seller && "regime" in p ? (p as InvoiceSeller).regime : "RF01";
  return `<DatiAnagrafici>${tax}<Anagrafica>${tag("Denominazione", p.name)}</Anagrafica>${seller ? tag("RegimeFiscale", regime) : ""}</DatiAnagrafici><Sede>${tag("Indirizzo", p.address)}${tag("CAP", p.zip)}${tag("Comune", p.city)}${tag("Provincia", p.province)}<Nazione>IT</Nazione></Sede>`;
}
/** The seller transmits directly: use its fiscal identity, not its VAT registration. */
export const invoiceTransmitterCode = (seller: Pick<InvoiceSeller, "taxCode" | "vat">) =>
  seller.taxCode.trim().toUpperCase() || seller.vat.trim();

/** XML template: number assignment and storage happen atomically in the database. */
export function invoiceXml(p: InvoicePayload) {
  validateInvoiceReady(p);
  const t = invoiceTotals(p);
  const payment =
    p.payment === "unpaid"
      ? ""
      : `<DatiPagamento><CondizioniPagamento>TP02</CondizioniPagamento><DettaglioPagamento>${tag("ModalitaPagamento", p.payment === "cash" ? "MP01" : p.payment === "card" ? "MP08" : "MP05")}${tag("ImportoPagamento", decimal(t.total))}</DettaglioPagamento></DatiPagamento>`;
  return `<?xml version="1.0" encoding="UTF-8"?><p:FatturaElettronica xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2" versione="FPR12"><FatturaElettronicaHeader><DatiTrasmissione><IdTrasmittente><IdPaese>IT</IdPaese>${tag("IdCodice", invoiceTransmitterCode(p.seller))}</IdTrasmittente><ProgressivoInvio>__RIVIERA_YEAR____RIVIERA_NUMBER__</ProgressivoInvio><FormatoTrasmissione>FPR12</FormatoTrasmissione>${tag("CodiceDestinatario", p.buyer.sdi || "0000000")}${p.buyer.pec && !p.buyer.sdi ? tag("PECDestinatario", p.buyer.pec) : ""}</DatiTrasmissione><CedentePrestatore>${partyXml(p.seller, true)}</CedentePrestatore><CessionarioCommittente>${partyXml(p.buyer)}</CessionarioCommittente></FatturaElettronicaHeader><FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><TipoDocumento>TD01</TipoDocumento><Divisa>EUR</Divisa>${tag("Data", p.date)}<Numero>RF-__RIVIERA_NUMBER__/__RIVIERA_YEAR__</Numero>${tag("ImportoTotaleDocumento", decimal(t.total))}${p.note ? tag("Causale", p.note) : ""}</DatiGeneraliDocumento></DatiGenerali><DatiBeniServizi>${t.rows.map((l, i) => `<DettaglioLinee>${tag("NumeroLinea", i + 1)}${tag("Descrizione", l.description)}${tag("Quantita", l.qty.toFixed(2))}${tag("PrezzoUnitario", l.unit.toFixed(8))}${tag("PrezzoTotale", decimal(l.net))}${tag("AliquotaIVA", decimal(l.vat))}${l.natura ? tag("Natura", l.natura) : ""}</DettaglioLinee>`).join("")}${t.summaries.map((g) => `<DatiRiepilogo>${tag("AliquotaIVA", decimal(g.rate))}${g.natura ? tag("Natura", g.natura) : ""}${g.rounding ? tag("Arrotondamento", decimal(g.rounding)) : ""}${tag("ImponibileImporto", decimal(g.net))}${tag("Imposta", decimal(g.tax))}${g.natura ? tag("RiferimentoNormativo", vatNatureReference(g.natura, p.seller.regime)) : "<EsigibilitaIVA>I</EsigibilitaIVA>"}</DatiRiepilogo>`).join("")}</DatiBeniServizi>${payment}</FatturaElettronicaBody></p:FatturaElettronica>`;
}
export const INVOICE_SEED_KEY = "riviera-invoice-draft";
export type InvoiceCashOrder = {
  id: string;
  label: string;
  customerNumber: number;
  invoiceClientId: string | null;
  closedAt: string | null;
  updatedAt: string;
  total: number;
  items: { name: string; qty: number; price: number }[];
};
export function rankCashOrdersForClient(
  orders: InvoiceCashOrder[],
  client?: { id?: string | null; name?: string | null } | null,
  query = "",
) {
  const q = query.trim().toLowerCase();
  const cName = (client?.name ?? "").trim().toLowerCase();
  return orders
    .filter((o) => {
      if (!q) return true;
      return (
        o.label.toLowerCase().includes(q) ||
        String(o.customerNumber).includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    })
    .map((order) => ({
      order,
      matched: Boolean(
        (client?.id && order.invoiceClientId === client.id) ||
          (cName.length >= 2 && order.label.toLowerCase().includes(cName)),
      ),
    }))
    .sort((a, b) => {
      if (a.matched !== b.matched) return a.matched ? -1 : 1;
      const aOpen = !a.order.closedAt;
      const bOpen = !b.order.closedAt;
      if (aOpen !== bOpen) return aOpen ? -1 : 1;
      return new Date(b.order.updatedAt).getTime() - new Date(a.order.updatedAt).getTime();
    });
}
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
/** Nome del file XML: stessa identità fiscale del trasmittente e progressivo per anno e numero. */
export const invoiceFileName = (doc: Pick<InvoiceDocument, "year" | "number" | "payload">) =>
  `IT${invoiceTransmitterCode(doc.payload.seller)}_${((Number(doc.year) - 2020) * 1000000 + Number(doc.number)).toString(36).toUpperCase()}.xml`;
