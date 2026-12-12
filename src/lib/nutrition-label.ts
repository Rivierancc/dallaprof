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

export const labelFilename = (name: string, kind: LabelKind) => `${(name.trim() || 'etichetta').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'etichetta'}-${kind}-40x30.png`;
