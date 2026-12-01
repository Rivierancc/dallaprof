import { MAIN_VENUE, slugFromPath } from "@/lib/venue";

// Epson ePOS Fiscal Print Solution Development Guide Rev U, §§2.2, 5.7, 5.9.16.
// Browser/local network only. Deliberately no sales, Z reports, resets or retries.
export type FiscalConfig = { ip: string; https: boolean; operator: number };
export const DEFAULT_FISCAL_CONFIG: FiscalConfig = { ip: "", https: true, operator: 1 };
export type FiscalAction = "basic-status" | "rt-status" | "test";
export type FiscalReply = { status: string; info: Record<string, string> };

export function fiscalConfigKey(path: string) {
  return `epson-fiscal:${slugFromPath(path) ?? MAIN_VENUE}`;
}

export function readFiscalConfig(value: string | null): FiscalConfig {
  try {
    const data: unknown = JSON.parse(value ?? "null");
    if (!data || typeof data !== "object") return { ...DEFAULT_FISCAL_CONFIG };
    const record = data as Record<string, unknown>;
    return {
      ip: typeof record['ip'] === "string" ? record['ip'] : "",
      https: record['https'] !== false,
      operator: typeof record['operator'] === "number" && Number.isInteger(record['operator']) && record['operator'] >= 1 && record['operator'] <= 12 ? record['operator'] : 1,
    };
  } catch { return { ...DEFAULT_FISCAL_CONFIG }; }
}

export function fiscalEndpoint(config: FiscalConfig, securePage: boolean) {
  const parts = config.ip.trim().split(".");
  if (parts.length !== 4 || parts.some((p) => !/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255)) {
    throw new Error("Inserisci l’indirizzo IP locale della stampante fiscale, senza http o altri testi.");
  }
  const [a, b, , d] = parts.map(Number);
  if (!(a === 10 || (a === 172 && b !== undefined && b >= 16 && b <= 31) || (a === 192 && b === 168)) || d === 0 || d === 255) {
    throw new Error("Serve un indirizzo della rete locale (10…, 172.16–31… oppure 192.168…).");
  }
  if (!Number.isInteger(config.operator) || config.operator < 1 || config.operator > 12) throw new Error("L’operatore deve essere tra 1 e 12.");
  if (securePage && !config.https) throw new Error("Questa pagina è sicura: anche il collegamento alla stampante deve usare HTTPS.");
  return `${config.https ? "https" : "http"}://${config.ip.trim()}/cgi-bin/fpmate.cgi?devid=local_printer&timeout=10000`;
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

export function parseFiscalReply(text: string): FiscalReply {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Risposta della stampante non leggibile.");
  const response = Array.from(doc.getElementsByTagName("*")).find((element) => element.localName === "response");
  if (!response) throw new Error("L’indirizzo non ha restituito una risposta Epson fiscale.");
  if (response.getAttribute("success") !== "true") {
    throw new Error(`La stampante ha rifiutato il comando: ${response.getAttribute("code") || "errore"} (stato ${response.getAttribute("status") || "non indicato"}).`);
  }
  const info: Record<string, string> = {};
  const allowed = new Set(["cpuRel", "mfRel", "mfStatus", "fpStatus", "printerStatus", "rtDailyOpen", "rtNoWorkingPeriod", "rtFileToSend", "rtOldFileToSend", "rtFileRejected"]);
  for (const element of Array.from(response.getElementsByTagName("*"))) {
    if (allowed.has(element.localName)) info[element.localName] = element.textContent?.trim() ?? "";
  }
  return { status: response.getAttribute("status") ?? "", info };
}

export function assertFiscalIdle(reply: FiscalReply) {
  // Communication Protocol 8.1, H1=1 H2=074: byte 4 = 1 means no open document.
  const status = reply.info['fpStatus'];
  if (!status || status.length !== 5 || status[0] !== "0" || status[3] !== "1" || status[4] !== "0") {
    throw new Error("Prova bloccata: stampante occupata, non pronta o stato non riconosciuto. Completa le operazioni in Cassa Pro prima di riprovare.");
  }
}

export async function sendFiscalCommand(config: FiscalConfig, action: FiscalAction, securePage: boolean): Promise<FiscalReply> {
  const url = fiscalEndpoint(config, securePage);
  const body = fiscalXml(action, config.operator);
  if (action === "test") assertFiscalIdle(await sendFiscalCommand(config, "basic-status", securePage));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "text/xml; charset=utf-8" }, body, signal: controller.signal, credentials: "omit", redirect: "error" });
    if (!response.ok) throw new Error(`La stampante ha risposto con errore HTTP ${response.status}.`);
    return parseFiscalReply(await response.text());
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Tempo scaduto: esito non confermato. Controlla la stampante prima di ripetere la prova.");
    if (error instanceof TypeError) throw new Error("Stampante non raggiungibile: verifica rete, indirizzo, certificato HTTPS e permesso del browser alla rete locale. Se hai chiesto una stampa, controlla il foglietto prima di riprovare.");
    throw error;
  } finally { clearTimeout(timeout); }
}