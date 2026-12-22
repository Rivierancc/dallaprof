import {
  cleanSaverAnnouncementRichText,
  saverAnnouncementRichPlainText,
  type SaverAnnouncementBlock,
  type SaverAnnouncementFont,
  type SaverAnnouncementRichText,
  type SaverAnnouncementRun,
  type SaverAnnouncementSize,
} from "./screensaver";

const FONT_STACKS: Record<SaverAnnouncementFont, string> = {
  display: '"Bebas Neue", "Barlow", sans-serif',
  sans: '"Barlow", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  rounded: '"Arial Rounded MT Bold", "Barlow", system-ui, sans-serif',
  mono: 'ui-monospace, "Courier New", monospace',
};

export function announcementFontStack(font: SaverAnnouncementFont | undefined): string | undefined {
  return font ? FONT_STACKS[font] : undefined;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function runToHtml(run: SaverAnnouncementRun): string {
  const styles: string[] = [];
  if (run.color) styles.push(`color:${run.color}`);
  if (run.highlight) styles.push(`background-color:${run.highlight}`);
  if (run.font) styles.push(`font-family:${FONT_STACKS[run.font]}`);
  if (run.size && run.size !== "normal") {
    styles.push(`font-size:${run.size === "small" ? "0.78em" : run.size === "large" ? "1.28em" : "1.55em"}`);
  }
  if (run.uppercase) styles.push("text-transform:uppercase");
  let html = escapeHtml(run.text).replace(/\n/g, "<br>");
  if (run.underline) html = `<u>${html}</u>`;
  if (run.italic) html = `<em>${html}</em>`;
  if (run.bold) html = `<strong>${html}</strong>`;
  if (styles.length) html = `<span style="${escapeHtml(styles.join(";"))}">${html}</span>`;
  return html;
}

/** HTML solo per popolare l'editor: generato dai dati strutturati sanitizzati. */
export function announcementRichTextToHtml(rich: SaverAnnouncementRichText): string {
  if (!rich.blocks.length) return "";
  const out: string[] = [];
  let listType: "bullet" | "number" | null = null;
  for (const block of rich.blocks) {
    const inner = block.runs.map(runToHtml).join("") || "<br>";
    if (block.type === "paragraph") {
      if (listType) out.push(listType === "bullet" ? "</ul>" : "</ol>");
      listType = null;
      out.push(`<p>${inner}</p>`);
    } else {
      if (listType !== block.type) {
        if (listType) out.push(listType === "bullet" ? "</ul>" : "</ol>");
        out.push(block.type === "bullet" ? "<ul>" : "<ol>");
        listType = block.type;
      }
      out.push(`<li>${inner}</li>`);
    }
  }
  if (listType) out.push(listType === "bullet" ? "</ul>" : "</ol>");
  return out.join("");
}

type RunStyle = Omit<SaverAnnouncementRun, "text">;

function parseColor(value: string): string {
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(v)) return v;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/.exec(v);
  if (!rgb || rgb[4] === "0") return "";
  const parts = rgb.slice(1, 4).map(Number);
  if (!parts.every((n) => n >= 0 && n <= 255)) return "";
  return `#${parts.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

function fontFromFamily(value: string): SaverAnnouncementFont | undefined {
  const v = value.toLowerCase();
  if (v.includes("bebas")) return "display";
  if (v.includes("georgia") || v.includes("times") || v.includes("serif")) return "serif";
  if (v.includes("rounded")) return "rounded";
  if (v.includes("mono") || v.includes("courier")) return "mono";
  if (v.includes("barlow") || v.includes("system-ui") || v.includes("sans")) return "sans";
  return undefined;
}

function sizeFromValue(value: string): SaverAnnouncementSize | undefined {
  const v = value.trim().toLowerCase();
  if (["1", "2", "x-small", "small"].includes(v)) return "small";
  if (["3", "medium", "normal"].includes(v)) return "normal";
  if (["5", "6", "large", "x-large"].includes(v)) return "large";
  if (["7", "xx-large"].includes(v)) return "xlarge";
  const em = /^(\d+(?:\.\d+)?)em$/.exec(v);
  if (em) {
    const n = Number(em[1]);
    if (n <= 0.88) return "small";
    if (n >= 1.42) return "xlarge";
    if (n >= 1.14) return "large";
    return "normal";
  }
  const percent = /^(\d+(?:\.\d+)?)%$/.exec(v);
  if (percent) return sizeFromValue(`${Number(percent[1]) / 100}em`);
  return undefined;
}

function styleFromElement(el: Element, inherited: RunStyle): RunStyle {
  const next: RunStyle = { ...inherited };
  const tag = el.tagName.toLowerCase();
  if (tag === "b" || tag === "strong") next.bold = true;
  if (tag === "i" || tag === "em") next.italic = true;
  if (tag === "u") next.underline = true;
  if (el instanceof HTMLElement) {
    const style = el.style;
    const color = parseColor(style.color || el.getAttribute("color") || "");
    if (color) next.color = color;
    const highlight = parseColor(style.backgroundColor || "");
    if (highlight) next.highlight = highlight;
    if (style.fontFamily) {
      const font = fontFromFamily(style.fontFamily);
      if (font) next.font = font;
    }
    if (style.fontSize) {
      const size = sizeFromValue(style.fontSize);
      if (size) next.size = size;
    }
    if (style.fontWeight === "bold" || Number(style.fontWeight) >= 600) next.bold = true;
    if (style.fontWeight === "normal" || style.fontWeight === "400") delete next.bold;
    if (style.fontStyle === "italic" || style.fontStyle === "oblique") next.italic = true;
    if (style.fontStyle === "normal") delete next.italic;
    if (style.textDecorationLine.includes("underline") || style.textDecoration.includes("underline")) next.underline = true;
    if (style.textTransform === "uppercase") next.uppercase = true;
    if (style.textTransform === "none") delete next.uppercase;
    const face = el.getAttribute("face");
    if (face) {
      const font = fontFromFamily(face);
      if (font) next.font = font;
    }
    const size = el.getAttribute("size");
    if (size) {
      const parsedSize = sizeFromValue(size);
      if (parsedSize) next.size = parsedSize;
    }
  }
  if (next.size === "normal") delete next.size;
  return next;
}

function sameStyle(a: SaverAnnouncementRun, b: RunStyle): boolean {
  return (
    !!a.bold === !!b.bold &&
    !!a.italic === !!b.italic &&
    !!a.underline === !!b.underline &&
    !!a.uppercase === !!b.uppercase &&
    (a.color ?? "") === (b.color ?? "") &&
    (a.highlight ?? "") === (b.highlight ?? "") &&
    (a.font ?? "") === (b.font ?? "") &&
    (a.size ?? "normal") === (b.size ?? "normal")
  );
}

/**
 * Legge il contenuto dell'editor e lo riduce al modello strutturato.
 * Tag e attributi non previsti vengono ignorati: link, immagini, script,
 * eventi e stili arbitrari non arrivano mai nei dati salvati.
 */
export function announcementRichTextFromEditor(
  root: HTMLElement,
  previous: SaverAnnouncementRichText,
  max: number,
  allowLists: boolean,
): SaverAnnouncementRichText {
  const blocks: SaverAnnouncementBlock[] = [];
  let current: SaverAnnouncementBlock | null = null;

  const ensureBlock = (type: SaverAnnouncementBlock["type"] = "paragraph") => {
    if (!current || current.type !== type) {
      current = { type, runs: [] };
      blocks.push(current);
    }
    return current;
  };
  const addText = (rawText: string, style: RunStyle) => {
    const text = rawText.replace(/\s*\n\s*/g, " ");
    if (!text) return;
    if (!text.trim() && (!current || current.runs.length === 0)) return;
    const block = ensureBlock(current?.type ?? "paragraph");
    const last = block.runs.at(-1);
    if (last && sameStyle(last, style)) last.text += text;
    else block.runs.push({ text, ...style });
  };
  const walk = (node: Node, style: RunStyle, listType: "bullet" | "number" | null) => {
    if (node.nodeType === Node.TEXT_NODE) {
      addText(node.textContent ?? "", style);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (["script", "style", "iframe", "img", "video", "audio", "object", "embed", "form", "input", "button"].includes(tag)) return;
    if (tag === "br") {
      if (current?.runs.length) current = null;
      return;
    }
    const nextStyle = styleFromElement(el, style);
    if (tag === "ul" || tag === "ol") {
      const type = allowLists ? (tag === "ul" ? "bullet" : "number") : null;
      for (const child of Array.from(el.childNodes)) walk(child, nextStyle, type);
      current = null;
      return;
    }
    if (tag === "li") {
      current = { type: listType ?? "paragraph", runs: [] };
      blocks.push(current);
      for (const child of Array.from(el.childNodes)) walk(child, nextStyle, listType);
      current = null;
      return;
    }
    const isBlock = ["p", "div", "section", "article", "h1", "h2", "h3", "h4", "blockquote"].includes(tag);
    if (isBlock) {
      current = { type: "paragraph", runs: [] };
      blocks.push(current);
    }
    for (const child of Array.from(el.childNodes)) walk(child, nextStyle, listType);
    if (isBlock) current = null;
  };

  for (const child of Array.from(root.childNodes)) walk(child, {}, null);
  return cleanSaverAnnouncementRichText(
    { align: previous.align, lineHeight: previous.lineHeight, letterSpacing: previous.letterSpacing, blocks },
    "",
    max,
    previous.align,
  );
}

export function announcementRichPlainLength(rich: SaverAnnouncementRichText): number {
  return saverAnnouncementRichPlainText(rich).length;
}
