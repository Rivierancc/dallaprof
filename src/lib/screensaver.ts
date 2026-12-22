/** 1 = Lunedì ... 7 = Domenica (ordine italiano). */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const WEEKDAYS: { id: Weekday; short: string; name: string }[] = [
  { id: 1, short: "Lun", name: "Lunedì" },
  { id: 2, short: "Mar", name: "Martedì" },
  { id: 3, short: "Mer", name: "Mercoledì" },
  { id: 4, short: "Gio", name: "Giovedì" },
  { id: 5, short: "Ven", name: "Venerdì" },
  { id: 6, short: "Sab", name: "Sabato" },
  { id: 7, short: "Dom", name: "Domenica" },
];

export type SaverOverride = "auto" | "showcase" | "open";

export type SaverSlot = {
  id: string;
  name: string;
  enabled: boolean;
  /** Giorni della settimana attivi (vuoto = tutti i giorni). */
  days: Weekday[];
  /** Se attivo ignora start/end e vale tutto il giorno. */
  allDay: boolean;
  start: string;
  end: string;
  dishIds: string[];
  photos: string[];
};

export type SaverAnnouncementFont = "display" | "sans" | "serif" | "rounded" | "mono";
export type SaverAnnouncementSize = "small" | "normal" | "large" | "xlarge";
export type SaverAnnouncementAlign = "left" | "center" | "right";
export type SaverAnnouncementSpacing = "tight" | "normal" | "wide";
export type SaverAnnouncementLayout = "photo-left" | "photo-right" | "photo-top" | "fullscreen" | "text-only";
export type SaverAnnouncementBackgroundKind = "theme" | "color" | "gradient" | "photo" | "main-photo";
export type SaverAnnouncementGradientDirection = "horizontal" | "vertical" | "diagonal";
export type SaverAnnouncementPanelRadius = "none" | "small" | "medium" | "large";

/** Un tratto di testo con la sua formattazione: niente HTML salvato. */
export type SaverAnnouncementRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  uppercase?: boolean;
  /** Colore testo #rrggbb; vuoto/assente = colore del tema. */
  color?: string;
  /** Evidenziatore #rrggbb; vuoto/assente = nessuno. */
  highlight?: string;
  font?: SaverAnnouncementFont;
  size?: SaverAnnouncementSize;
};

export type SaverAnnouncementBlock = {
  type: "paragraph" | "bullet" | "number";
  runs: SaverAnnouncementRun[];
};

/** Testo formattato strutturato e sanitizzato, mai HTML arbitrario. */
export type SaverAnnouncementRichText = {
  align: SaverAnnouncementAlign;
  lineHeight: SaverAnnouncementSpacing;
  letterSpacing: SaverAnnouncementSpacing;
  blocks: SaverAnnouncementBlock[];
};

export type SaverAnnouncementBackground = {
  kind: SaverAnnouncementBackgroundKind;
  color: string;
  color2: string;
  direction: SaverAnnouncementGradientDirection;
  /** Foto di sfondo separata; usata solo con kind="photo". */
  photo: string;
  overlayTone: "dark" | "light";
  /** 0..80 */
  overlayOpacity: number;
  panelEnabled: boolean;
  panelColor: string;
  /** 0..100 */
  panelOpacity: number;
  panelRadius: SaverAnnouncementPanelRadius;
};

export type SaverAnnouncement = {
  id: string;
  enabled: boolean;
  /** Testo semplice sincronizzato col titolo formattato, per compatibilità. */
  title: string;
  /** Testo semplice sincronizzato col corpo formattato, per compatibilità. */
  text: string;
  titleRich: SaverAnnouncementRichText;
  textRich: SaverAnnouncementRichText;
  layout: SaverAnnouncementLayout;
  background: SaverAnnouncementBackground;
  /** Percorso foto principale nello storage; vuoto = nessuna foto principale. */
  photo: string;
};

export const SAVER_ANNOUNCEMENT_TITLE_MAX = 80;
export const SAVER_ANNOUNCEMENT_TEXT_MAX = 300;
export const SAVER_ANNOUNCEMENT_MAX = 20;
export const SAVER_ANNOUNCEMENT_EVERY_MIN = 1;
export const SAVER_ANNOUNCEMENT_EVERY_MAX = 30;
export type SaverAnnouncementEvery = number;
export const DEFAULT_SAVER_ANNOUNCEMENT_EVERY: SaverAnnouncementEvery = 2;

export const DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND: SaverAnnouncementBackground = {
  kind: "theme",
  color: "#173f35",
  color2: "#f59e0b",
  direction: "diagonal",
  photo: "",
  overlayTone: "dark",
  overlayOpacity: 0,
  panelEnabled: false,
  panelColor: "#000000",
  panelOpacity: 55,
  panelRadius: "medium",
};

export function emptySaverAnnouncementRichText(
  align: SaverAnnouncementAlign = "left",
): SaverAnnouncementRichText {
  return { align, lineHeight: "normal", letterSpacing: "normal", blocks: [] };
}

export function plainSaverAnnouncementRichText(
  plain: string,
  align: SaverAnnouncementAlign = "left",
): SaverAnnouncementRichText {
  const blocks = plain
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ type: "paragraph" as const, runs: [{ text: line }] }));
  return { align, lineHeight: "normal", letterSpacing: "normal", blocks };
}

export function saverAnnouncementRichPlainText(rich: SaverAnnouncementRichText): string {
  return rich.blocks
    .map((block) => block.runs.map((run) => run.text).join(""))
    .join("\n")
    .trim();
}

export type Saver = {
  on: boolean;
  after: number;
  kind: "photos" | "video";
  video: string;
  photos: string[];
  closedDays: Weekday[];
  override: SaverOverride;
  forcedSlotId: string;
  showcaseAllSlots: boolean;
  showcaseMessage: string;
  slots: SaverSlot[];
  /** Pubblicità generale della sola pagina Vetrina, indipendente dalle fasce. */
  announcements: SaverAnnouncement[];
  /** Ogni quante slide del menu inserire un annuncio in Vetrina. */
  announcementEvery: SaverAnnouncementEvery;
};

export const DEFAULT_SHOWCASE_MSG = "Solo vetrina · Ordini momentaneamente non attivi";

function cleanWeekdays(v: unknown): Weekday[] {
  if (!Array.isArray(v)) return [];
  const out: Weekday[] = [];
  for (const x of v) {
    const n = Number(x);
    if (Number.isInteger(n) && n >= 1 && n <= 7 && !out.includes(n as Weekday)) out.push(n as Weekday);
  }
  return out.sort((a, b) => a - b);
}

function cleanTime(v: unknown, fallback: string): string {
  const s = typeof v === "string" ? v.trim() : "";
  return minutesOf(s) !== null ? s : fallback;
}

function cleanStrings(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, max);
}

function cleanSlot(raw: unknown): SaverSlot | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r["id"] === "string" && r["id"].trim() ? r["id"].trim() : "";
  if (!id) return null;
  return {
    id,
    name: typeof r["name"] === "string" ? r["name"].slice(0, 60) : "",
    enabled: r["enabled"] !== false,
    days: cleanWeekdays(r["days"]),
    allDay: r["allDay"] === true,
    start: cleanTime(r["start"], "11:30"),
    end: cleanTime(r["end"], "15:00"),
    dishIds: cleanStrings(r["dishIds"], 30),
    photos: cleanStrings(r["photos"], 20),
  };
}

const ANNOUNCEMENT_FONTS = new Set(["display", "sans", "serif", "rounded", "mono"]);
const ANNOUNCEMENT_SIZES = new Set(["small", "normal", "large", "xlarge"]);
const ANNOUNCEMENT_ALIGNS = new Set(["left", "center", "right"]);
const ANNOUNCEMENT_SPACINGS = new Set(["tight", "normal", "wide"]);
const ANNOUNCEMENT_LAYOUTS = new Set(["photo-left", "photo-right", "photo-top", "fullscreen", "text-only"]);
const ANNOUNCEMENT_BACKGROUND_KINDS = new Set(["theme", "color", "gradient", "photo", "main-photo"]);
const ANNOUNCEMENT_DIRECTIONS = new Set(["horizontal", "vertical", "diagonal"]);
const ANNOUNCEMENT_RADII = new Set(["none", "small", "medium", "large"]);

function cleanHexColor(v: unknown, fallback = ""): string {
  if (typeof v !== "string") return fallback;
  const value = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(value)) return value;
  if (/^#[0-9a-f]{3}$/.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(value);
  if (rgb) {
    const parts = rgb.slice(1).map(Number);
    if (parts.every((n) => n >= 0 && n <= 255)) {
      return `#${parts.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
    }
  }
  return fallback;
}

function cleanEnum<T extends string>(v: unknown, allowed: Set<string>, fallback: T): T {
  return typeof v === "string" && allowed.has(v) ? (v as T) : fallback;
}

function cleanPercent(v: unknown, fallback: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(0, Math.round(n)));
}

function cleanAnnouncementRun(raw: unknown): SaverAnnouncementRun | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r["text"] !== "string" || r["text"].length === 0) return null;
  const run: SaverAnnouncementRun = { text: r["text"].split("\u0000").join("") };
  if (r["bold"] === true) run.bold = true;
  if (r["italic"] === true) run.italic = true;
  if (r["underline"] === true) run.underline = true;
  if (r["uppercase"] === true) run.uppercase = true;
  const color = cleanHexColor(r["color"]);
  if (color) run.color = color;
  const highlight = cleanHexColor(r["highlight"]);
  if (highlight) run.highlight = highlight;
  if (typeof r["font"] === "string" && ANNOUNCEMENT_FONTS.has(r["font"])) {
    run.font = r["font"] as SaverAnnouncementFont;
  }
  if (typeof r["size"] === "string" && ANNOUNCEMENT_SIZES.has(r["size"]) && r["size"] !== "normal") {
    run.size = r["size"] as SaverAnnouncementSize;
  }
  return run;
}

/**
 * Sanitizza il testo formattato strutturato. Qualunque campo non previsto
 * (HTML, URL, eventi, stili arbitrari) viene scartato; restano solo enum,
 * booleani e colori esadecimali validati. Il limite conta il testo semplice.
 */
export function cleanSaverAnnouncementRichText(
  raw: unknown,
  fallbackPlain: string,
  max: number,
  fallbackAlign: SaverAnnouncementAlign = "left",
): SaverAnnouncementRichText {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return plainSaverAnnouncementRichText(fallbackPlain.slice(0, max), fallbackAlign);
  }
  const r = raw as Record<string, unknown>;
  const align = cleanEnum(r["align"], ANNOUNCEMENT_ALIGNS, fallbackAlign);
  const lineHeight = cleanEnum(r["lineHeight"], ANNOUNCEMENT_SPACINGS, "normal" as SaverAnnouncementSpacing);
  const letterSpacing = cleanEnum(r["letterSpacing"], ANNOUNCEMENT_SPACINGS, "normal" as SaverAnnouncementSpacing);
  const rawBlocks = Array.isArray(r["blocks"]) ? r["blocks"].slice(0, 30) : [];
  const blocks: SaverAnnouncementBlock[] = [];
  let remaining = max;
  for (const rawBlock of rawBlocks) {
    if (remaining <= 0) break;
    if (!rawBlock || typeof rawBlock !== "object" || Array.isArray(rawBlock)) continue;
    const b = rawBlock as Record<string, unknown>;
    const type = b["type"] === "bullet" || b["type"] === "number" ? b["type"] : "paragraph";
    const rawRuns = Array.isArray(b["runs"]) ? b["runs"].slice(0, 80) : [];
    const runs: SaverAnnouncementRun[] = [];
    for (const rawRun of rawRuns) {
      if (remaining <= 0) break;
      const run = cleanAnnouncementRun(rawRun);
      if (!run) continue;
      if (run.text.length > remaining) run.text = run.text.slice(0, remaining);
      remaining -= run.text.length;
      if (run.text) runs.push(run);
    }
    for (let i = runs.length - 1; i >= 0; i -= 1) {
      const run = runs[i]!;
      if (!run.text.trim() && (runs[i - 1]?.text.endsWith(" ") || runs[i + 1]?.text.startsWith(" "))) {
        runs.splice(i, 1);
      }
    }
    while (runs.length && !runs[0]!.text.trim()) runs.shift();
    while (runs.length && !runs.at(-1)!.text.trim()) runs.pop();
    if (runs.length) {
      runs[0]!.text = runs[0]!.text.replace(/^\s+/, "");
      runs.at(-1)!.text = runs.at(-1)!.text.replace(/\s+$/, "");
    }
    // Un blocco vuoto in mezzo può essere una riga vuota voluta; quelli
    // iniziali/finali vengono tolti sotto.
    blocks.push({ type, runs: runs.filter((run) => run.text.length > 0) });
  }
  while (blocks.length && saverAnnouncementRichPlainText({ align, lineHeight, letterSpacing, blocks: [blocks[0]!] }) === "") blocks.shift();
  while (blocks.length && saverAnnouncementRichPlainText({ align, lineHeight, letterSpacing, blocks: [blocks.at(-1)!] }) === "") blocks.pop();
  if (!blocks.length && fallbackPlain.trim()) {
    return plainSaverAnnouncementRichText(fallbackPlain.slice(0, max), align);
  }
  return { align, lineHeight, letterSpacing, blocks };
}

export function cleanSaverAnnouncementBackground(raw: unknown): SaverAnnouncementBackground {
  const d = DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...d };
  const r = raw as Record<string, unknown>;
  return {
    kind: cleanEnum(r["kind"], ANNOUNCEMENT_BACKGROUND_KINDS, d.kind),
    color: cleanHexColor(r["color"], d.color),
    color2: cleanHexColor(r["color2"], d.color2),
    direction: cleanEnum(r["direction"], ANNOUNCEMENT_DIRECTIONS, d.direction),
    photo: typeof r["photo"] === "string" ? r["photo"].trim().slice(0, 200) : "",
    overlayTone: r["overlayTone"] === "light" ? "light" : "dark",
    overlayOpacity: cleanPercent(r["overlayOpacity"], d.overlayOpacity, 80),
    panelEnabled: r["panelEnabled"] === true,
    panelColor: cleanHexColor(r["panelColor"], d.panelColor),
    panelOpacity: cleanPercent(r["panelOpacity"], d.panelOpacity, 100),
    panelRadius: cleanEnum(r["panelRadius"], ANNOUNCEMENT_RADII, d.panelRadius),
  };
}

function cleanAnnouncement(raw: unknown): SaverAnnouncement | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r["id"] === "string" && r["id"].trim() ? r["id"].trim().slice(0, 80) : "";
  if (!id) return null;
  const oldTitle = typeof r["title"] === "string" ? r["title"].trim().slice(0, SAVER_ANNOUNCEMENT_TITLE_MAX) : "";
  const oldText = typeof r["text"] === "string" ? r["text"].trim().slice(0, SAVER_ANNOUNCEMENT_TEXT_MAX) : "";
  const titleRich = cleanSaverAnnouncementRichText(r["titleRich"], oldTitle, SAVER_ANNOUNCEMENT_TITLE_MAX);
  const textRich = cleanSaverAnnouncementRichText(r["textRich"], oldText, SAVER_ANNOUNCEMENT_TEXT_MAX);
  return {
    id,
    enabled: r["enabled"] !== false,
    title: saverAnnouncementRichPlainText(titleRich).slice(0, SAVER_ANNOUNCEMENT_TITLE_MAX),
    text: saverAnnouncementRichPlainText(textRich).slice(0, SAVER_ANNOUNCEMENT_TEXT_MAX),
    titleRich,
    textRich,
    layout: cleanEnum(r["layout"], ANNOUNCEMENT_LAYOUTS, "photo-left" as SaverAnnouncementLayout),
    background: cleanSaverAnnouncementBackground(r["background"]),
    photo: typeof r["photo"] === "string" ? r["photo"].trim().slice(0, 200) : "",
  };
}

export function cleanSaverAnnouncements(v: unknown): SaverAnnouncement[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: SaverAnnouncement[] = [];
  for (const raw of v) {
    const item = cleanAnnouncement(raw);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= SAVER_ANNOUNCEMENT_MAX) break;
  }
  return out;
}

export function cleanSaverAnnouncementEvery(v: unknown): SaverAnnouncementEvery {
  const n = Number(v);
  if (!Number.isFinite(n)) return DEFAULT_SAVER_ANNOUNCEMENT_EVERY;
  return Math.min(
    SAVER_ANNOUNCEMENT_EVERY_MAX,
    Math.max(SAVER_ANNOUNCEMENT_EVERY_MIN, Math.round(n)),
  );
}

export function saverAnnouncementIsShowable(item: SaverAnnouncement): boolean {
  return item.enabled && (item.title.trim().length > 0 || item.text.trim().length > 0);
}

export type VetrinaAnnouncementSlide = {
  kind: "announcement";
  key: string;
  announcement: SaverAnnouncement;
};

/**
 * Mescola gli annunci attivi alle slide già scelte per la Vetrina.
 * Dopo ogni gruppo completo di `every` slide entra il prossimo annuncio,
 * a rotazione. Se le slide sono meno della frequenza, un annuncio entra
 * comunque in fondo al giro: altrimenti con pochi piatti non si vedrebbe mai.
 * Senza slide del menu ruotano solo gli annunci; senza annunci attivi
 * restituisce le slide originali, nello stesso ordine.
 */
export function mixVetrinaAnnouncements<T>(
  slides: readonly T[],
  announcements: readonly SaverAnnouncement[],
  every: unknown,
): (T | VetrinaAnnouncementSlide)[] {
  const active = announcements.filter(saverAnnouncementIsShowable);
  if (!active.length) return [...slides];
  const step = cleanSaverAnnouncementEvery(every);
  if (!slides.length) {
    return active.map((announcement) => ({
      kind: "announcement" as const,
      key: `announcement-${announcement.id}`,
      announcement,
    }));
  }
  const out: (T | VetrinaAnnouncementSlide)[] = [];
  let announcementIndex = 0;
  let inserted = 0;
  slides.forEach((slide, index) => {
    out.push(slide);
    if ((index + 1) % step === 0) {
      const announcement = active[announcementIndex % active.length]!;
      announcementIndex += 1;
      inserted += 1;
      out.push({
        kind: "announcement",
        key: `announcement-${announcement.id}-${inserted}`,
        announcement,
      });
    }
  });
  if (!inserted) {
    const announcement = active[0]!;
    out.push({ kind: "announcement", key: `announcement-${announcement.id}-1`, announcement });
  }
  return out;
}

export function readSaver(s: Record<string, unknown> | undefined): Saver {
  const v = s ?? {};
  const ov = v["saverOverride"];
  const slots = Array.isArray(v["saverSlots"])
    ? (v["saverSlots"] as unknown[]).map(cleanSlot).filter((x): x is SaverSlot => x !== null).slice(0, 20)
    : [];
  const forced = typeof v["saverForcedSlot"] === "string" ? v["saverForcedSlot"] : "";
  return {
    on: v["saver"] !== false,
    after: Number(v["saverAfter"] ?? 60) || 60,
    kind: v["saverKind"] === "video" ? "video" : "photos",
    video: typeof v["saverVideo"] === "string" ? v["saverVideo"] : "",
    photos: cleanStrings(v["saverPhotos"], 20),
    closedDays: cleanWeekdays(v["saverClosedDays"]),
    override: ov === "showcase" || ov === "open" ? ov : "auto",
    forcedSlotId: slots.some((x) => x.id === forced) ? forced : "",
    showcaseAllSlots: v["saverShowcaseAll"] !== false,
    showcaseMessage: typeof v["saverShowcaseMsg"] === "string" ? v["saverShowcaseMsg"].slice(0, 120) : DEFAULT_SHOWCASE_MSG,
    slots,
    announcements: cleanSaverAnnouncements(v["saverAnnouncements"]),
    announcementEvery: cleanSaverAnnouncementEvery(v["saverAnnouncementEvery"]),
  };
}

export function weekdayOf(date: Date): Weekday {
  const d = date.getDay();
  return (d === 0 ? 7 : d) as Weekday;
}

export function minutesOf(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function slotHasContent(slot: SaverSlot): boolean {
  return slot.dishIds.length > 0 || slot.photos.length > 0;
}

export function slotMatchesNow(slot: SaverSlot, now: Date): boolean {
  if (!slot.enabled) return false;
  if (slot.days.length > 0 && !slot.days.includes(weekdayOf(now))) return false;
  if (slot.allDay) return true;
  const start = minutesOf(slot.start);
  const end = minutesOf(slot.end);
  if (start === null || end === null) return true;
  const cur = now.getHours() * 60 + now.getMinutes();
  if (start === end) return true;
  if (start < end) return cur >= start && (end === 1439 ? cur <= end : cur < end);
  // Fascia a cavallo della mezzanotte (es. 22:00 -> 02:00).
  return cur >= start || cur < end;
}

/** True quando il totem deve restare bloccato in modalità solo salvaschermo / vetrina (ordini disabilitati). */
export function isShowcaseMode(cfg: Saver, now: Date): boolean {
  if (cfg.override === "showcase") return true;
  if (cfg.override === "open") return false;
  return cfg.closedDays.includes(weekdayOf(now));
}

/** Restituisce le fasce da mostrare adesso: eventuale fascia forzata, vetrina o fasce del giorno/ora. */
export function resolveActiveSlots(cfg: Saver, now: Date): SaverSlot[] {
  if (cfg.forcedSlotId) {
    const forced = cfg.slots.find((x) => x.id === cfg.forcedSlotId);
    if (forced && slotHasContent(forced)) return [forced];
  }
  const showcase = isShowcaseMode(cfg, now);
  if (showcase) {
    if (cfg.showcaseAllSlots) {
      const all = cfg.slots.filter((x) => x.enabled && slotHasContent(x));
      if (all.length) return all;
    } else {
      const matched = cfg.slots.filter((x) => slotMatchesNow(x, now) && slotHasContent(x));
      if (matched.length) return matched;
      const fallback = cfg.slots.filter((x) => x.enabled && slotHasContent(x));
      if (fallback.length) return fallback;
    }
    return [];
  }
  const matched = cfg.slots.filter((x) => slotMatchesNow(x, now) && slotHasContent(x));
  // Le fasce dedicate a giorni specifici (es. Giovedì Trippa) hanno priorità visiva rispetto a quelle giornaliere.
  return matched.sort((a, b) => (a.days.length === 0 ? 1 : 0) - (b.days.length === 0 ? 1 : 0));
}

export function collectSaverPhotoPaths(cfg: Saver): string[] {
  const set = new Set<string>(cfg.photos);
  for (const slot of cfg.slots) for (const p of slot.photos) set.add(p);
  for (const item of cfg.announcements) {
    if (item.photo) set.add(item.photo);
    if (item.background.photo) set.add(item.background.photo);
  }
  return Array.from(set);
}

export function makeNewSaverAnnouncement(): SaverAnnouncement {
  return {
    id: `annuncio-${Math.random().toString(36).slice(2, 10)}`,
    enabled: true,
    title: "",
    text: "",
    titleRich: emptySaverAnnouncementRichText(),
    textRich: emptySaverAnnouncementRichText(),
    layout: "photo-left",
    background: { ...DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND },
    photo: "",
  };
}

export function makeNewSlot(name: string, start: string, end: string, days: Weekday[] = [], allDay = false): SaverSlot {
  return {
    id: `slot-${Math.random().toString(36).slice(2, 10)}`,
    name,
    enabled: true,
    days,
    allDay,
    start,
    end,
    dishIds: [],
    photos: [],
  };
}