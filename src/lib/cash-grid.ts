export type CashGridSize = { columns: number; capacity: number };

/** Ignore collapsed measurements; keep at least six touch targets per page. */
export function cashGridSize(width: number, height: number, tileWidth = 144, tileHeight = 142, gap = 8): CashGridSize | null {
  if (![width, height, tileWidth, tileHeight, gap].every(Number.isFinite) || width < 48 || height < tileHeight || tileWidth <= 0 || tileHeight <= 0 || gap < 0) return null;
  const columns = Math.max(1, Math.floor((width + gap) / (tileWidth + gap)));
  const rows = Math.max(Math.ceil(6 / columns), Math.floor((height + gap) / (tileHeight + gap)));
  return { columns, capacity: columns * rows };
}