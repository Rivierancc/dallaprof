import { formatNutrient, ingredientList, linearNutrition, NUTRIENT_KEYS, NUTRIENT_SHORT, nutritionPer, type NutritionRecipe, type NutritionValues } from './nutrition';

// Etichetta adesiva 40 × 30 mm: 24 punti per millimetro, abbastanza per restare nitida
// quando l'app della stampante termica la riduce ai suoi 203 dpi.
export const LABEL_MM = { width: 40, height: 30 } as const;
const DOTS = 24;
export const LABEL_PX = { width: LABEL_MM.width * DOTS, height: LABEL_MM.height * DOTS } as const;
const PAD = 26;
/** Corpo che dà un'altezza della «x» di 0,9 mm, il minimo di legge per le confezioni piccole. */
export const LEGAL_FONT_PX = 42;
const MIN_FONT_PX = 22;
const FACE = 'Arial, Helvetica, sans-serif';

export type LabelKind = 'compatta' | 'ingredienti' | 'valori';
export const LABEL_KINDS: { key: LabelKind; label: string; hint: string }[] = [
  { key: 'compatta', label: 'Etichetta unica', hint: 'Nome, ingredienti e valori in una sola etichetta' },
  { key: 'ingredienti', label: 'Ingredienti', hint: 'Prima etichetta: nome, ingredienti e riga libera' },
  { key: 'valori', label: 'Valori', hint: 'Seconda etichetta: tabella nutrizionale' },
];

export interface LabelBlock { text: string; bold?: boolean; scale?: number }
/** Testi dell'etichetta a blocchi: separato dal disegno così resta verificabile senza canvas. */
export function labelBlocks(kind: Exclude<LabelKind, 'valori'>, recipe: NutritionRecipe): LabelBlock[] {
  const values = nutritionPer(recipe);
  const list = ingredientList(recipe);
  const blocks: LabelBlock[] = [{ text: recipe.name.trim() || 'Prodotto', bold: true, scale: 1.25 }];
  if (list) blocks.push({ text: `Ingredienti: ${list}` });
  if (kind === 'compatta' && values) blocks.push({ text: linearNutrition(values) });
  if (recipe.extra.trim()) blocks.push({ text: recipe.extra.trim(), bold: true });
  return blocks;
}

export function tableRows(per100: NutritionValues, piece: NutritionValues | null): string[][] {
  const row = (label: string, pick: (v: NutritionValues) => string) => [label, pick(per100), ...(piece ? [pick(piece)] : [])];
  return [
    row('Energia', v => `${Math.round(v.kj)} kJ`),
    row('', v => `${Math.round(v.kcal)} kcal`),
    ...NUTRIENT_KEYS.map(key => row(NUTRIENT_SHORT[key], v => `${formatNutrient(key, v[key])} g`)),
  ];
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function drawText(ctx: CanvasRenderingContext2D, blocks: LabelBlock[]): number {
  const width = LABEL_PX.width - PAD * 2;
  const layout = (size: number) => blocks.map(block => {
    const px = Math.round(size * (block.scale ?? 1));
    ctx.font = `${block.bold ? 'bold ' : ''}${px}px ${FACE}`;
    return { block, px, lines: wrap(ctx, block.text, width) };
  });
  const height = (parts: ReturnType<typeof layout>) => parts.reduce((sum, part) => sum + part.lines.length * part.px * 1.14 + part.px * 0.3, 0);
  let size = 64;
  let parts = layout(size);
  while (size > MIN_FONT_PX && height(parts) > LABEL_PX.height - PAD * 2) { size -= 1; parts = layout(size); }
  let y = PAD;
  for (const part of parts) {
    ctx.font = `${part.block.bold ? 'bold ' : ''}${part.px}px ${FACE}`;
    for (const line of part.lines) { ctx.fillText(line, PAD, y); y += part.px * 1.14; }
    y += part.px * 0.3;
  }
  return size;
}

function drawTable(ctx: CanvasRenderingContext2D, recipe: NutritionRecipe, per100: NutritionValues): number {
  const piece = recipe.pieceGrams > 0 ? nutritionPer(recipe, recipe.pieceGrams) : null;
  const head = ['Valori medi', '100 g', ...(piece ? [`${recipe.pieceGrams.toLocaleString('it-IT')} g`] : [])];
  const rows = [head, ...tableRows(per100, piece)];
  const width = LABEL_PX.width - PAD * 2;
  const columns = (size: number) => {
    const widths = head.map((_, col) => Math.max(...rows.map((row, index) => {
      ctx.font = `${index === 0 || col === 0 ? 'bold ' : ''}${size}px ${FACE}`;
      return ctx.measureText(row[col] ?? '').width;
    })));
    return widths;
  };
  const gap = 22;
  let size = 60;
  let widths = columns(size);
  const fits = () => size * 1.24 * rows.length <= LABEL_PX.height - PAD * 2 && widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1) <= width;
  while (size > MIN_FONT_PX && !fits()) { size -= 1; widths = columns(size); }
  const step = (LABEL_PX.height - PAD * 2) / rows.length;
  rows.forEach((row, index) => {
    const y = PAD + step * index + (step - size) / 2;
    let right = LABEL_PX.width - PAD;
    for (let col = row.length - 1; col >= 1; col--) {
      ctx.font = `${index === 0 ? 'bold ' : ''}${size}px ${FACE}`;
      ctx.textAlign = 'right';
      ctx.fillText(row[col] ?? '', right, y);
      right -= (widths[col] ?? 0) + gap;
    }
    ctx.textAlign = 'left';
    ctx.font = `${index === 0 || !(row[0] ?? '').startsWith('di cui') ? 'bold ' : ''}${size}px ${FACE}`;
    ctx.fillText(row[0] ?? '', PAD, y);
    if (index === 0) ctx.fillRect(PAD, PAD + step - 3, width, 3);
  });
  return size;
}

export interface DrawnLabel { canvas: HTMLCanvasElement; /** true se il testo è sceso sotto il minimo di legge per starci. */ small: boolean }

/** Disegna l'etichetta in bianco e nero puro; da chiamare solo nel browser. */
export function drawLabel(kind: LabelKind, recipe: NutritionRecipe): DrawnLabel | null {
  const per100 = nutritionPer(recipe);
  if (kind === 'valori' && !per100) return null;
  const canvas = document.createElement('canvas');
  canvas.width = LABEL_PX.width;
  canvas.height = LABEL_PX.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'top';
  const size = kind === 'valori' && per100 ? drawTable(ctx, recipe, per100) : drawText(ctx, labelBlocks(kind === 'valori' ? 'ingredienti' : kind, recipe));
  return { canvas, small: size < LEGAL_FONT_PX };
}

export const canvasBlob = (canvas: HTMLCanvasElement) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));

const encoder = new TextEncoder();

/** Avvolge un JPEG in un PDF 1.4 di una pagina delle dimensioni esatte dell'etichetta (40 × 30 mm). */
export function jpegToLabelPdfBytes(jpeg: Uint8Array, widthPx: number, heightPx: number, widthMm: number = LABEL_MM.width, heightMm: number = LABEL_MM.height): Uint8Array<ArrayBuffer> {
  const wPt = +(widthMm * 72 / 25.4).toFixed(2);
  const hPt = +(heightMm * 72 / 25.4).toFixed(2);
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const pushBytes = (bytes: Uint8Array) => { chunks.push(bytes); pos += bytes.length; };
  const pushStr = (s: string) => pushBytes(encoder.encode(s));
  const startObj = (n: number) => { offsets[n] = pos; pushStr(`${n} 0 obj\n`); };

  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  startObj(1); pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  startObj(2); pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  startObj(3); pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
  startObj(4);
  pushStr(`<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  pushBytes(jpeg);
  pushStr('\nendstream\nendobj\n');
  const draw = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q\n`;
  startObj(5); pushStr(`<< /Length ${draw.length} >>\nstream\n${draw}endstream\nendobj\n`);

  const xrefPos = pos;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) pushStr(`${String(offsets[i] ?? 0).padStart(10, '0')} 00000 n \n`);
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const out = new Uint8Array(new ArrayBuffer(pos));
  let cursor = 0;
  for (const chunk of chunks) { out.set(chunk, cursor); cursor += chunk.length; }
  return out;
}

export const jpegToLabelPdf = (jpeg: Uint8Array, widthPx: number, heightPx: number, widthMm: number = LABEL_MM.width, heightMm: number = LABEL_MM.height) =>
  new Blob([jpegToLabelPdfBytes(jpeg, widthPx, heightPx, widthMm, heightMm)], { type: 'application/pdf' });

export async function canvasPdfBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.98));
  if (!jpeg) return null;
  return jpegToLabelPdf(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Su tablet e telefono apre «Condividi» (per passarla all'app della stampante), altrove la scarica. */
export async function deliverLabel(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return; }
  }
  downloadBlob(blob, filename);
}

export const labelFilename = (name: string, kind: LabelKind, ext: 'png' | 'pdf' = 'png') => `${(name.trim() || 'etichetta').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'etichetta'}-${kind}-40x30.${ext}`;
