// Stampa diretta su Epson TM-m30III (ePOS-Print) in rete locale,
// con due configurazioni distinte: Totem (talloncino cliente) e Cucina (comanda piatti).
import type { CartItem, Order } from "@/lib/menu";
import { isCombo } from "@/lib/options";
import { orderLines, productOf, type MenuData } from "@/lib/order-lines";
import { formatOrderNumber } from "@/lib/order-number";
import { kitchenDineLabel } from "@/lib/cash-bank";
import { loadLogoRaster, solidRuleRaster, type EposRasterImage } from "@/lib/epson-logo";

const KEY = "epson-printer";
export type PrinterCfg = { ip: string; https: boolean; auto: boolean };
export type ExtraPrinterRole = "kitchen" | "bar" | "pizzeria" | "totem" | "other";
export type ExtraPrinter = PrinterCfg & { id: string; name: string; role: ExtraPrinterRole };
export type VenuePrinters = { totem: PrinterCfg; kitchen: PrinterCfg; extras?: ExtraPrinter[] };
export type TotemTicketHeader = { title?: string | undefined; logo?: EposRasterImage | null | undefined };
export type TotemPrintHeader = { title?: string | undefined; logoUrl?: string | undefined };

export type TotemOrderTicket = {
  order_number: number;
  dine_option: string;
  items: CartItem[];
  total: number;
  created_at: string;
  payment_method?: string | null;
  discount?: number | null;
};

export function cleanPrinterIp(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .replace(/\s+/g, "")
    .slice(0, 64);
}

export function cleanPrinterCfg(raw: unknown, fallbackAuto: boolean): PrinterCfg {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    ip: cleanPrinterIp(o["ip"]),
    https: o["https"] !== false,
    auto: typeof o["auto"] === "boolean" ? o["auto"] : fallbackAuto,
  };
}

const EXTRA_ROLES = new Set<ExtraPrinterRole>(["kitchen", "bar", "pizzeria", "totem", "other"]);

export function cleanExtraPrinters(raw: unknown): ExtraPrinter[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ExtraPrinter[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || out.length >= 12) continue;
    const o = item as Record<string, unknown>;
    const id = String(o["id"] ?? "").trim().slice(0, 48) || `extra-${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const name = String(o["name"] ?? "").trim().slice(0, 40) || `Stampante ${out.length + 1}`;
    const roleRaw = String(o["role"] ?? "kitchen") as ExtraPrinterRole;
    const role: ExtraPrinterRole = EXTRA_ROLES.has(roleRaw) ? roleRaw : "kitchen";
    out.push({ id, name, role, ...cleanPrinterCfg(o, true) });
  }
  return out;
}

export function cleanVenuePrinters(raw: unknown): VenuePrinters {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const extras = cleanExtraPrinters(o["extras"]);
  const base: VenuePrinters = {
    totem: cleanPrinterCfg(o["totem"], false),
    kitchen: cleanPrinterCfg(o["kitchen"], true),
  };
  return extras.length ? { ...base, extras } : base;
}

export function resolvePrinters(
  bannerSettings: Record<string, unknown> | undefined,
  localKitchen?: PrinterCfg,
): VenuePrinters {
  const shared = cleanVenuePrinters(bannerSettings?.["printers"]);
  if (!shared.kitchen.ip && localKitchen?.ip) {
    return shared.extras?.length
      ? { totem: shared.totem, kitchen: cleanPrinterCfg(localKitchen, true), extras: shared.extras }
      : { totem: shared.totem, kitchen: cleanPrinterCfg(localKitchen, true) };
  }
  return shared;
}

export const loadPrinter = (): PrinterCfg => {
  try {
    return cleanPrinterCfg(JSON.parse(localStorage.getItem(KEY) || "{}"), true);
  } catch {
    return { ip: "", https: true, auto: true };
  }
};
export const savePrinter = (c: PrinterCfg) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(cleanPrinterCfg(c, true)));
  } catch {
    /* Browser senza localStorage disponibile. */
  }
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const formatEur = (n: number) => `EUR ${Number(n || 0).toFixed(2).replace(".", ",")}`;

const MENU_RULE = solidRuleRaster(512, 6, 2);
export const MENU_RULE_XML = `<image width="${MENU_RULE.width}" height="${MENU_RULE.height}" color="color_1" mode="mono" align="center">${MENU_RULE.base64}</image><text align="left"/>`;

export function isMenuItem(i: CartItem, l: ReturnType<typeof orderLines>, menu?: MenuData): boolean {
  if (i.edit) return i.edit.asMenu;
  if (l.side.length > 0 || l.drink.length > 0 || !!i.dishId) return true;
  const prod = menu ? productOf(i, menu.products) : undefined;
  if (prod && isCombo(prod) && (prod.combo_price === null || i.name !== prod.name)) return true;
  return /^men[uù]\b/i.test(i.name.trim());
}

function itemsXml(items: CartItem[], menu?: MenuData) {
  const t = (s: string, attrs = "") => `<text${attrs}>${esc(s)}&#10;</text>`;
  let prevWasMenu = false;
  return items
    .map((i) => {
      const l = orderLines(i, menu);
      const isMenu = isMenuItem(i, l, menu);
      const small = (n: string) => t(`    ${n}`, ' width="1" height="1" em="false"');
      const block = (head: string, xs: string[], insideMenu: boolean) =>
        xs.length
          ? (insideMenu ? "" : t("  ------------------------", ' width="1" height="1" em="false"')) +
            t(`  ${head}`, ' width="1" height="1" em="true"') +
            xs.map(small).join("")
          : "";
      const body =
        (isMenu ? t("MENU", ' width="1" height="1" em="true"') : "") +
        t(`${i.qty} x ${l.title}`, ' width="1" height="2" em="true"') +
        l.dish.map(small).join("") +
        block("CONTORNO", l.side, isMenu) +
        block("BEVANDA", l.drink, isMenu);
      const topRule = isMenu && !prevWasMenu ? MENU_RULE_XML : "";
      const bottomRule = isMenu ? MENU_RULE_XML : "";
      prevWasMenu = isMenu;
      return topRule + body + bottomRule;
    })
    .join("");
}

export function ticketXml(o: Order, menu?: MenuData) {
  const t = (s: string, attrs = "") => `<text${attrs}>${esc(s)}&#10;</text>`;
  const time = new Date(o.created_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  const lines = itemsXml(o.items, menu);
  return `<epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
<text lang="it" smooth="true" align="center"/>
${t("COMANDA CUCINA", ' width="2" height="1" em="true"')}
${t(formatOrderNumber(o.order_number), ' width="6" height="6" em="true"')}
${t(`${kitchenDineLabel(o.dine_option)}  -  ${time}`, ' width="1" height="1" em="true"')}
<feed line="1"/>
<text align="left"/>
${lines}
<feed line="3"/>
<cut type="feed"/>
</epos-print>`;
}

export function totemTicketXml(o: TotemOrderTicket, menu?: MenuData, header?: TotemTicketHeader) {
  const t = (s: string, attrs = "") => `<text${attrs}>${esc(s)}&#10;</text>`;
  const time = new Date(o.created_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  const pay =
    o.payment_method === "cash"
      ? t("PAGAMENTO: CONTANTI", ' width="1" height="1" em="true"')
      : o.payment_method === "card"
        ? t("PAGAMENTO: CARTA", ' width="1" height="1" em="true"')
        : "";
  const disc = Number(o.discount ?? 0) > 0 ? t(`SCONTO: -${formatEur(Number(o.discount))}`, ' width="1" height="1" em="false"') : "";
  const lines = itemsXml(o.items, menu);
  const logoXml = header?.logo?.base64
    ? `<image width="${header.logo.width}" height="${header.logo.height}" color="color_1" mode="mono" align="center">${header.logo.base64}</image>\n`
    : "";
  const title = header?.title?.trim() ?? "";
  const titleXml = title ? `${t(title.toUpperCase(), ' width="2" height="2" em="true"')}\n` : "";
  const headSep = logoXml || titleXml ? `<feed line="1"/>\n` : "";
  return `<epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
<text lang="it" smooth="true" align="center"/>
${logoXml}${titleXml}${headSep}${t("ORDINE TOTEM", ' width="2" height="1" em="true"')}
${t(formatOrderNumber(o.order_number), ' width="6" height="6" em="true"')}
${t(`${o.dine_option === "qui" ? "MANGIA QUI" : "ASPORTO"}  -  ${time}`, ' width="1" height="1" em="true"')}
${pay}<feed line="1"/>
<text align="left"/>
${lines}${t("--------------------------------", ' width="1" height="1" em="false"')}${disc}<text align="center"/>
${t(`TOTALE: ${formatEur(Number(o.total))}`, ' width="2" height="2" em="true"')}
<feed line="1"/>
${t("CONSEGNA QUESTO SCONTRINO", ' width="1" height="1" em="true"')}
${t("ALLA CASSA PER PAGARE", ' width="1" height="1" em="true"')}
<feed line="3"/>
<cut type="feed"/>
</epos-print>`;
}

async function sendEposXml(cfg: PrinterCfg, xml: string) {
  const ip = cleanPrinterIp(cfg.ip);
  if (!ip) throw new Error("Stampante non impostata");
  const url = `${cfg.https ? "https" : "http"}://${ip}/cgi-bin/epos/service.cgi?devid=local_printer&timeout=10000`;
  const body = `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>${xml}</s:Body></s:Envelope>`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: '""' },
    body,
  });
  const txt = await r.text();
  if (!/success="true"/.test(txt)) throw new Error("La stampante non ha risposto");
}

export const printTicket = (cfg: PrinterCfg, o: Order, menu?: MenuData) => sendEposXml(cfg, ticketXml(o, menu));
export async function printTotemTicket(cfg: PrinterCfg, o: TotemOrderTicket, menu?: MenuData, header?: TotemPrintHeader) {
  const logo = header?.logoUrl ? await loadLogoRaster(header.logoUrl) : null;
  return sendEposXml(cfg, totemTicketXml(o, menu, { title: header?.title, logo }));
}

// Scontrino di banco della Cassa: uno per ogni pagamento, documento non fiscale.
export type CashReceiptLine = { name: string; qty: number; price: number; notes?: string[] };
export type CashReceipt = {
  reference: string;
  method: string;
  amount: number;
  subtotal?: number;
  discount?: number;
  fee?: number;
  remaining: number;
  total: number;
  created_at: string;
  lines: CashReceiptLine[];
};

export function cashReceiptXml(r: CashReceipt, header?: TotemTicketHeader) {
  const t = (s: string, attrs = "") => `<text${attrs}>${esc(s)}&#10;</text>`;
  const time = new Date(r.created_at).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const logoXml = header?.logo?.base64
    ? `<image width="${header.logo.width}" height="${header.logo.height}" color="color_1" mode="mono" align="center">${header.logo.base64}</image>\n`
    : "";
  const title = header?.title?.trim() ?? "";
  const titleXml = title ? `${t(title.toUpperCase(), ' width="2" height="2" em="true"')}\n` : "";
  const headSep = logoXml || titleXml ? `<feed line="1"/>\n` : "";
  const body = r.lines
    .map((l) =>
      t(`${l.qty} x ${l.name}`, ' width="1" height="1" em="true"') +
      t(`    ${formatEur(Number(l.price) * l.qty)}`, ' width="1" height="1" em="false"') +
      (l.notes ?? []).map((n) => t(`    ${n}`, ' width="1" height="1" em="false"')).join(""),
    )
    .join("");
  return `<epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">
<text lang="it" smooth="true" align="center"/>
${logoXml}${titleXml}${headSep}${t("SCONTRINO DI BANCO", ' width="2" height="1" em="true"')}
${t(r.reference || "CONTO", ' width="1" height="1" em="true"')}
${t(time, ' width="1" height="1" em="false"')}
<feed line="1"/>
<text align="left"/>
${body}
<text align="center"/>
${t("--------------------------------", ' width="1" height="1" em="false"')}
${Number(r.discount ?? 0) > 0 ? t(`SCONTO: -${formatEur(Number(r.discount))}`, ' width="1" height="1" em="false"') : ""}${Number(r.fee ?? 0) > 0 ? t(`COMMISSIONE: +${formatEur(Number(r.fee))}`, ' width="1" height="1" em="false"') : ""}${t(`PAGATO CON: ${r.method === "deliveroo" ? "DELIVEROO" : r.method === "justeat" ? "JUST EAT" : r.method === "mypos" ? "myPOS BCC" : r.method === "carta" ? "CARTA" : "CONTANTI"}`, ' width="1" height="1" em="true"')}
${t(`TOTALE PAGATO: ${formatEur(Number(r.amount))}`, ' width="2" height="2" em="true"')}
${Number(r.remaining) > 0 ? t(`RESIDUO DA PAGARE: ${formatEur(Number(r.remaining))}`, ' width="1" height="1" em="true"') : t("CONTO SALDATO", ' width="1" height="1" em="true"')}
${t("DOCUMENTO NON FISCALE", ' width="1" height="1" em="false"')}
<feed line="3"/>
<cut type="feed"/>
</epos-print>`;
}

export async function printCashReceipt(cfg: PrinterCfg, r: CashReceipt, header?: TotemPrintHeader) {
  const logo = header?.logoUrl ? await loadLogoRaster(header.logoUrl) : null;
  return sendEposXml(cfg, cashReceiptXml(r, { title: header?.title, logo }));
}

// Ricerca stampanti in rete locale: prova ogni indirizzo delle reti indicate.
async function probe(url: string, ms: number) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    await fetch(url, { mode: "no-cors", signal: c.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

export async function scanPrinters(
  subnets: string[],
  https: boolean,
  onProgress: (done: number, total: number) => void,
) {
  const ips = subnets.flatMap((s) => Array.from({ length: 254 }, (_, i) => `${s}.${i + 1}`));
  const found: string[] = [];
  let done = 0;
  let idx = 0;
  const worker = async () => {
    while (idx < ips.length) {
      const ip = ips[idx++]!;
      if (await probe(`${https ? "https" : "http"}://${ip}/cgi-bin/epos/service.cgi?devid=local_printer`, 2000)) found.push(ip);
      onProgress(++done, ips.length);
    }
  };
  await Promise.all(Array.from({ length: 40 }, worker));
  return found;
}
