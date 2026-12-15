import { MAIN_VENUE, slugFromPath } from "@/lib/venue";
import { cleanFiscalReference, type FiscalReference } from "@/lib/cash-receipt-void";

// Epson ePOS Fiscal Print Solution Development Guide Rev U, §§2.2, 5.7, 5.9.16.
// Browser/local network only. Explicit Z report only after user confirmation; no automatic retries.
export type FiscalConfig = { ip: string; https: boolean; operator: number; department: number; auto: boolean; drawerAuto?: boolean };
export const DEFAULT_FISCAL_CONFIG: FiscalConfig = { ip: "", https: true, operator: 1, department: 1, auto: false };
export const FISCAL_DEPARTMENTS: ReadonlyArray<{ id: number; label: string }> = [
  { id: 1, label: "Reparto 1 · Alimentare / Somministrazione (10%)" },
  { id: 2, label: "Reparto 2 · Artigianale / Prima necessità (4%)" },
  { id: 3, label: "Reparto 3 · Rivendita / Commercio / Alcolici (22%)" },
  { id: 4, label: "Reparto 4 · Alimentare ridotta / Erbe e preparati (5%)" },
  { id: 5, label: "Reparto 5 · Esente / Fuori campo / Non soggetto (0%)" },
  { id: 6, label: "Reparto 6 · Gastronomia / Asporto alimentare (10%)" },
  { id: 7, label: "Reparto 7 · Panetteria / Pasticceria artigianale (4%)" },
  { id: 8, label: "Reparto 8 · Bibite confezionate / Rivendita bar (22%)" },
  { id: 9, label: "Reparto 9 · Prodotti agricoli / Km 0 (4%)" },
  { id: 10, label: "Reparto 10 · Altri articoli / Servizi (22%)" },
];
export const FISCAL_CONFIG_EVENT = "fiscal-config-changed";
export const isFiscalModeActive = (cfg: FiscalConfig) => Boolean(cfg.auto && cfg.ip.trim());
export type ExtraFiscalPrinter = FiscalConfig & { id: string; name: string };
export type FiscalAction = "basic-status" | "rt-status" | "test";
export type FiscalReply = { status: string; info: Record<string, string> };
export type FiscalOrderInput = { order_number?: number; items: Array<{ name: string; price: number; qty: number; department?: number }>; total: number };

export function fiscalConfigKey(path: string) {
  return `epson-fiscal:${slugFromPath(path) ?? MAIN_VENUE}`;
}

export function fiscalExtrasKey(path: string) {
  return `epson-fiscal-extras:${slugFromPath(path) ?? MAIN_VENUE}`;
}

export function readFiscalConfig(value: string | null, path?: string): FiscalConfig {
  const currentPath = path ?? (typeof window !== "undefined" ? window.location.pathname : undefined);
  const defaults = currentPath !== undefined && (slugFromPath(currentPath) ?? MAIN_VENUE) === "dallaprof"
    ? { ...DEFAULT_FISCAL_CONFIG, ip: "192.168.1.253", https: true, auto: true }
    : { ...DEFAULT_FISCAL_CONFIG };
  try {
    const data: unknown = JSON.parse(value ?? "null");
    if (!data || typeof data !== "object") return defaults;
    const record = data as Record<string, unknown>;
    return {
      ip: typeof record['ip'] === "string" ? record['ip'] : "",
      https: record['https'] !== false,
      operator: typeof record['operator'] === "number" && Number.isInteger(record['operator']) && record['operator'] >= 1 && record['operator'] <= 12 ? record['operator'] : 1,
      department: typeof record['department'] === "number" && Number.isInteger(record['department']) && record['department'] >= 1 && record['department'] <= 99 ? record['department'] : 1,
      auto: record['auto'] === true,
      ...(typeof record['drawerAuto'] === 'boolean' ? { drawerAuto: record['drawerAuto'] } : {}),
    };
  } catch { return defaults; }
}

export function readExtraFiscalPrinters(value: string | null): ExtraFiscalPrinter[] {
  try {
    const data: unknown = JSON.parse(value ?? "[]");
    if (!Array.isArray(data)) return [];
    const seen = new Set<string>();
    const out: ExtraFiscalPrinter[] = [];
    for (const item of data) {
      if (!item || typeof item !== "object" || out.length >= 10) continue;
      const record = item as Record<string, unknown>;
      const id = String(record["id"] ?? "").trim().slice(0, 48) || `rt-${out.length + 2}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const name = String(record["name"] ?? "").trim().slice(0, 40) || `Registratore fiscale ${out.length + 2}`;
      out.push({ id, name, ...readFiscalConfig(JSON.stringify(record)) });
    }
    return out;
  } catch { return []; }
}

export function fiscalEndpoint(config: FiscalConfig, _securePage?: boolean, timeoutMs = 10000) {
  const parts = config.ip.trim().split(".");
  if (parts.length !== 4 || parts.some((p) => !/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255)) {
    throw new Error("Inserisci l’indirizzo IP locale della stampante fiscale, senza http o altri testi.");
  }
  const [a, b, , d] = parts.map(Number);
  if (!(a === 10 || (a === 172 && b !== undefined && b >= 16 && b <= 31) || (a === 192 && b === 168)) || d === 0 || d === 255) {
    throw new Error("Serve un indirizzo della rete locale (10…, 172.16–31… oppure 192.168…).");
  }
  if (!Number.isInteger(config.operator) || config.operator < 1 || config.operator > 12) throw new Error("L’operatore deve essere tra 1 e 12.");
  if (!Number.isInteger(config.department) || config.department < 1 || config.department > 99) throw new Error("Il reparto IVA deve essere tra 1 e 99.");
  return `${config.https ? "https" : "http"}://${config.ip.trim()}/cgi-bin/fpmate.cgi?devid=local_printer&timeout=${timeoutMs}`;
}

const xmlEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const fiscalText = (raw: string, maxLen = 30) => {
  const clean = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLen).trim();
  return xmlEsc(clean || "ARTICOLO");
};
const round2 = (n: number) => Math.round(n * 100) / 100;

/* Metodo con cui lo scontrino viene chiuso: per il fisco esistono solo contante (0) ed elettronico (2),
   ma la dicitura stampata e mostrata sul display distingue POS, Deliveroo e Just Eat. */
export type FiscalMethod = "cash" | "card" | "mypos" | "deliveroo" | "justeat";
const FISCAL_PAYMENT: Record<FiscalMethod, { description: string; type: "0" | "2" }> = {
  cash: { description: "CONTANTI", type: "0" },
  card: { description: "CARTA DI CREDITO", type: "2" },
  mypos: { description: "myPOS BCC", type: "2" },
  deliveroo: { description: "DELIVEROO", type: "2" },
  justeat: { description: "JUST EAT", type: "2" },
};
/** Dal metodo salvato sull'incasso (contanti, carta, deliveroo, justeat) a quello dello scontrino; un valore sconosciuto resta elettronico generico. */
export const fiscalMethodFor = (method: string): FiscalMethod =>
  method === "contanti" || method === "cash" ? "cash" : method === "mypos" ? "mypos" : method === "deliveroo" ? "deliveroo" : method === "justeat" ? "justeat" : "card";

/** Sconto a importo sul subtotale, con stampa del subtotale (printRecSubtotalAdjustment). */
export const FISCAL_SUBTOTAL_DISCOUNT = "1";

export function fiscalReceiptXml(order: FiscalOrderInput, method: FiscalMethod, operator: number, department: number, labels?: string[]) {
  if (!Number.isInteger(operator) || operator < 1 || operator > 12) throw new Error("Operatore non valido");
  if (!Number.isInteger(department) || department < 1 || department > 99) throw new Error("Reparto non valido");
  const total = round2(Number(order.total));
  if (!Number.isFinite(total) || total <= 0) throw new Error("Importo nullo: nessuno scontrino fiscale da emettere.");
  const lines: string[] = [];
  let itemsSum = 0;
  order.items.forEach((item, idx) => {
    const qty = Math.round(Number(item.qty));
    const unit = round2(Number(item.price));
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unit) || unit <= 0) return;
    itemsSum = round2(itemsSum + unit * qty);
    const desc = fiscalText(labels?.[idx] ?? item.name);
    const dept = item.department !== undefined && Number.isInteger(item.department) && item.department >= 1 && item.department <= 99 ? item.department : department;
    lines.push(`<printRecItem operator="${operator}" description="${desc}" quantity="${qty}" unitPrice="${unit.toFixed(2)}" department="${dept}" justification="1" />`);
  });
  if (lines.length === 0) {
    lines.push(`<printRecItem operator="${operator}" description="CONSUMAZIONE" quantity="1" unitPrice="${total.toFixed(2)}" department="${department}" justification="1" />`);
  } else if (itemsSum > total + 0.005) {
    const discount = round2(itemsSum - total);
    // Sul subtotale la Epson accetta solo 1/2 (sconto, con o senza stampa del subtotale) e 6/7 (maggiorazione):
    // lo 0 vale solo per printRecItemAdjustment e qui lascia lo scontrino aperto prima del totale.
    lines.push(`<printRecSubtotalAdjustment operator="${operator}" description="SCONTO" amount="${discount.toFixed(2)}" adjustmentType="${FISCAL_SUBTOTAL_DISCOUNT}" justification="1" />`);
  } else if (total > itemsSum + 0.005) {
    const diff = round2(total - itemsSum);
    lines.push(`<printRecItem operator="${operator}" description="SUPPLEMENTO" quantity="1" unitPrice="${diff.toFixed(2)}" department="${department}" justification="1" />`);
  }
  const pay = FISCAL_PAYMENT[method] ?? FISCAL_PAYMENT.card;
  const payDesc = pay.description;
  const payType = pay.type;
  const payment = `<printRecTotal operator="${operator}" description="${payDesc}" payment="${total.toFixed(2)}" paymentType="${payType}" index="1" justification="1" />`;
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><printerFiscalReceipt><beginFiscalReceipt operator="${operator}" />${lines.join("")}${payment}<endFiscalReceipt operator="${operator}" /></printerFiscalReceipt></s:Body></s:Envelope>`;
}

export function fiscalXml(action: FiscalAction, operator: number) {
  if (!Number.isInteger(operator) || operator < 1 || operator > 12) throw new Error("Operatore non valido");
  let document: string;
  if (action === "test") {
    document = `<printerNonFiscal><beginNonFiscal operator="${operator}" /><printNormal operator="${operator}" font="1" data="PROVA COLLEGAMENTO CASSA" /><printNormal operator="${operator}" font="1" data="DOCUMENTO NON FISCALE - NESSUN INCASSO" /><endNonFiscal operator="${operator}" /></printerNonFiscal>`;
  } else if (action === "basic-status" || action === "rt-status") {
    document = `<printerCommand><queryPrinterStatus operator="${operator}" statusType="${action === "rt-status" ? "1" : "0"}" /></printerCommand>`;
  } else { throw new Error("Comando non consentito"); }
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>${document}</s:Body></s:Envelope>`;
}

export function fiscalZReportXml(operator: number) {
  if (!Number.isInteger(operator) || operator < 1 || operator > 12) throw new Error("Operatore non valido");
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><printerFiscalReport><printZReport operator="${operator}" timeout="60000" /></printerFiscalReport></s:Body></s:Envelope>`;
}

export function fiscalXReportXml(operator: number) {
  if (!Number.isInteger(operator) || operator < 1 || operator > 12) throw new Error("Operatore non valido");
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><printerFiscalReport><printXReport operator="${operator}" /></printerFiscalReport></s:Body></s:Envelope>`;
}

/* Cassetto contanti collegato alla presa DK del registratore: comando a sé, mai dentro il documento fiscale. */
export const drawerOpensFor = (method: FiscalMethod, config?: Pick<FiscalConfig, "drawerAuto">) => method === "cash" && config?.drawerAuto !== false;

export function fiscalDrawerXml(operator: number) {
  if (!Number.isInteger(operator) || operator < 1 || operator > 12) throw new Error("Operatore non valido");
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><printerCommand><openDrawer operator="${operator}" /></printerCommand></s:Body></s:Envelope>`;
}

export async function sendFiscalDrawer(config: FiscalConfig, securePage: boolean): Promise<FiscalReply> {
  return postFiscalXml(fiscalEndpoint(config, securePage), fiscalDrawerXml(config.operator));
}

export function fiscalVoidXml(reference: FiscalReference, operator: number) {
  if (!Number.isInteger(operator) || operator < 1 || operator > 12) throw new Error("Operatore non valido");
  const ref = cleanFiscalReference(reference);
  const [yyyy, mm, dd] = ref.date.split("-");
  const zPad = String(ref.zNumber).padStart(4, "0");
  const docPad = String(ref.documentNumber).padStart(4, "0");
  const msg = xmlEsc(`VOID ${dd}-${mm}-${yyyy} ${zPad} ${docPad} ${ref.serial}`);
  return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><printerFiscalReceipt><printRecMessage operator="${operator}" messageType="4" message="${msg}" /></printerFiscalReceipt></s:Body></s:Envelope>`;
}

export function assertFiscalVoidPrinted(reply: FiscalReply): string {
  const docNo = reply.info["fiscalReceiptNumber"] ?? "";
  const zNo = reply.info["zRepNumber"] ?? "";
  const date = reply.info["fiscalReceiptDate"] ?? "";
  const amount = reply.info["fiscalReceiptAmount"] ?? "";
  if (!docNo && !zNo && !reply.status) {
    throw new Error("Il registratore non ha restituito la conferma del documento di annullamento. Controlla il rotolo prima di riprovare.");
  }
  return [
    docNo ? `Doc. annullo ${docNo}` : "Annullo fiscale confermato",
    zNo ? `Z ${zNo}` : "",
    date ? `del ${date}` : "",
    amount ? `(${amount})` : "",
  ].filter(Boolean).join(" · ").slice(0, 240);
}

export function parseFiscalReply(text: string): FiscalReply {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Risposta della stampante non leggibile.");
  const response = Array.from(doc.getElementsByTagName("*")).find((element) => element.localName === "response");
  if (!response) throw new Error("L’indirizzo non ha restituito una risposta Epson fiscale.");
  if (response.getAttribute("success") !== "true") {
    throw new Error(`La stampante ha rifiutato il comando: ${response.getAttribute("code") || "errore"} (stato ${response.getAttribute("status") || "non indicato"}).`);
  }
  const info: Record<string, string> = {};
  const allowed = new Set(["cpuRel", "mfRel", "mfStatus", "fpStatus", "printerStatus", "rtDailyOpen", "rtNoWorkingPeriod", "rtFileToSend", "rtOldFileToSend", "rtFileRejected", "fiscalReceiptNumber", "zRepNumber", "fiscalReceiptDate", "fiscalReceiptAmount"]);
  for (const element of Array.from(response.getElementsByTagName("*"))) {
    if (allowed.has(element.localName)) info[element.localName] = element.textContent?.trim() ?? "";
  }
  return { status: response.getAttribute("status") ?? "", info };
}

export function assertFiscalIdle(reply: FiscalReply) {
  // Communication Protocol 8.1, H1=1 H2=074: byte 4 = 1 means no open document.
  const status = reply.info['fpStatus'];
  if (!status || status.length !== 5 || status[0] !== "0" || status[3] !== "1" || status[4] !== "0") {
    throw new Error("Operazione bloccata: il registratore è occupato, non pronto oppure il suo stato non è riconosciuto. Controlla il display, la carta e il coperchio. Se segnala un documento aperto, segui le istruzioni Epson per completarlo o annullarlo. Prima di riprovare, verifica che lo scontrino non sia già uscito.");
  }
}

export async function sendFiscalCommand(config: FiscalConfig, action: FiscalAction, securePage: boolean): Promise<FiscalReply> {
  const url = fiscalEndpoint(config, securePage);
  const body = fiscalXml(action, config.operator);
  if (action === "test") assertFiscalIdle(await sendFiscalCommand(config, "basic-status", securePage));
  return postFiscalXml(url, body);
}

export async function sendFiscalReceipt(config: FiscalConfig, order: FiscalOrderInput, method: FiscalMethod, securePage: boolean, labels?: string[]): Promise<FiscalReply> {
  const url = fiscalEndpoint(config, securePage);
  const body = fiscalReceiptXml(order, method, config.operator, config.department, labels);
  assertFiscalIdle(await sendFiscalCommand(config, "basic-status", securePage));
  return postFiscalXml(url, body);
}

export async function sendFiscalZReport(config: FiscalConfig, securePage: boolean): Promise<FiscalReply> {
  const url = fiscalEndpoint(config, securePage, 60000);
  const body = fiscalZReportXml(config.operator);
  assertFiscalIdle(await sendFiscalCommand(config, "basic-status", securePage));
  return postFiscalXml(url, body, 65000);
}

export async function sendFiscalXReport(config: FiscalConfig, securePage: boolean): Promise<FiscalReply> {
  const url = fiscalEndpoint(config, securePage, 30000);
  const body = fiscalXReportXml(config.operator);
  assertFiscalIdle(await sendFiscalCommand(config, "basic-status", securePage));
  return postFiscalXml(url, body, 35000);
}

export async function sendFiscalVoid(config: FiscalConfig, reference: FiscalReference, securePage: boolean): Promise<FiscalReply> {
  const url = fiscalEndpoint(config, securePage, 30000);
  const body = fiscalVoidXml(reference, config.operator);
  assertFiscalIdle(await sendFiscalCommand(config, "basic-status", securePage));
  return postFiscalXml(url, body, 35000);
}

export async function postFiscalXml(url: string, body: string, timeoutMs = 15000): Promise<FiscalReply> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "text/xml; charset=utf-8" }, body, signal: controller.signal, credentials: "omit", redirect: "error" });
    if (!response.ok) throw new Error(`La stampante ha risposto con errore HTTP ${response.status}.`);
    return parseFiscalReply(await response.text());
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Tempo scaduto: esito non confermato. Controlla la stampante prima di ripetere la prova.");
    if (error instanceof TypeError) throw new Error("Stampante non raggiungibile: verifica rete, indirizzo e permessi del browser (contenuti non protetti per HTTP, certificato per HTTPS). Se hai chiesto una stampa, controlla il foglietto prima di riprovare.");
    throw error;
  } finally { clearTimeout(timeout); }
}