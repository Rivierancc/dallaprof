import type { CashLine } from '@/lib/cash-bank';

export type ReorderKey =
  | 'burger'
  | 'piadine'
  | 'schiacciate'
  | 'toast'
  | 'hot_dog'
  | 'pan_porchetta'
  | 'senza_glutine'
  | 'hamburger_manzo'
  | 'cotolette_pollo'
  | 'wurstel'
  | 'pancake'
  | 'dolci';

export type ReorderGroup = 'pani' | 'carni' | 'dolci';

export type ReorderBucket = {
  key: ReorderKey;
  label: string;
  group: ReorderGroup;
  count: number;
  breakdown: { name: string; count: number }[];
};

export type ReorderReport = {
  buckets: ReorderBucket[];
  salesCount: number;
  itemsCount: number;
};

export type ReorderCatalogProduct = {
  id: string;
  name: string;
  categoryName: string;
  description: string;
  ingredients: string[];
  comboName?: string;
};

export type ReorderCatalogCategory = {
  id: string;
  name: string;
};

export type SoldLineInput = {
  productId?: string;
  dishId?: string;
  customCategoryId?: string;
  name: string;
  qty: number;
  extras?: string[];
  removed?: string[];
  picks?: Record<string, string[]>;
};

const BUCKET_DEFS: { key: ReorderKey; label: string; group: ReorderGroup }[] = [
  { key: 'burger', label: 'Panini Burger', group: 'pani' },
  { key: 'piadine', label: 'Piadine', group: 'pani' },
  { key: 'schiacciate', label: 'Schiacciate', group: 'pani' },
  { key: 'toast', label: 'Toast', group: 'pani' },
  { key: 'hot_dog', label: 'Pani Hot Dog', group: 'pani' },
  { key: 'pan_porchetta', label: 'Pan Porchetta', group: 'pani' },
  { key: 'senza_glutine', label: 'Senza Glutine', group: 'pani' },
  { key: 'hamburger_manzo', label: 'Hamburger di manzo', group: 'carni' },
  { key: 'cotolette_pollo', label: 'Cotolette di pollo', group: 'carni' },
  { key: 'wurstel', label: 'Wurstel', group: 'carni' },
  { key: 'pancake', label: 'Pancake', group: 'dolci' },
  { key: 'dolci', label: 'Dolci', group: 'dolci' },
];

const norm = (value: string) =>
  value
    .toLocaleLowerCase('it')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

const hasAny = (text: string, needles: string[]) => needles.some(n => text.includes(n));

const isRemoved = (removed: string[], needles: string[]) =>
  removed.some(r => hasAny(norm(r), needles));

function categoryToBaseKey(catNorm: string, nameNorm: string): ReorderKey | null {
  if (catNorm.includes('senza glutine') || nameNorm.includes('senza glutine')) return 'senza_glutine';
  if (catNorm === 'burger' || catNorm === 'hamburger') return 'burger';
  if (catNorm.includes('piadin')) return 'piadine';
  if (catNorm.includes('schiacciat')) return 'schiacciate';
  if (catNorm.includes('toast')) return 'toast';
  if (catNorm.includes('hot dog') || catNorm.includes('hotdog')) return 'hot_dog';
  if (catNorm.includes('porchetta')) return 'pan_porchetta';
  if (catNorm.includes('pancake')) return 'pancake';
  if (catNorm === 'dolci') return 'dolci';
  return null;
}

function menuHamburgerMultiplier(nameNorm: string): number {
  if (!nameNorm.includes('menu') || !nameNorm.includes('hamburger')) return 0;
  if (/\b2\b|due/.test(nameNorm)) return 2;
  return 1;
}

export function computeReorderReport(
  lines: SoldLineInput[],
  products: ReorderCatalogProduct[],
  categories: ReorderCatalogCategory[],
  salesCount: number,
): ReorderReport {
  const byId = new Map(products.map(p => [p.id, p]));
  const byName = new Map(products.map(p => [norm(p.name), p]));
  const byComboName = new Map(
    products.filter(p => p.comboName?.trim()).map(p => [norm(p.comboName!), p]),
  );
  const catById = new Map(categories.map(c => [c.id, c.name]));

  const counts = new Map<ReorderKey, number>(BUCKET_DEFS.map(d => [d.key, 0]));
  const details = new Map<ReorderKey, Map<string, number>>(BUCKET_DEFS.map(d => [d.key, new Map()]));

  const add = (key: ReorderKey, qty: number, label: string) => {
    if (qty <= 0) return;
    counts.set(key, (counts.get(key) ?? 0) + qty);
    const map = details.get(key)!;
    map.set(label, (map.get(label) ?? 0) + qty);
  };

  let itemsCount = 0;

  for (const line of lines) {
    const qty = Number.isInteger(line.qty) && line.qty > 0 ? line.qty : 1;
    itemsCount += qty;

    const extras = Array.isArray(line.extras) ? line.extras.map(String) : [];
    const removed = Array.isArray(line.removed) ? line.removed.map(String) : [];
    const lineName = String(line.name || 'Prodotto').trim();
    const lineNorm = norm(lineName);

    // 1. Resolve catalog product or custom category
    const product =
      (line.dishId ? byId.get(line.dishId) : undefined) ??
      (line.productId ? byId.get(line.productId) : undefined) ??
      byName.get(lineNorm) ??
      byComboName.get(lineNorm);

    const customCatName = line.customCategoryId ? (catById.get(line.customCategoryId) ?? '') : '';
    const catName = product?.categoryName ?? customCatName;
    const catNorm = norm(catName);
    const descNorm = norm(product?.description ?? '');
    const ingNorm = norm((product?.ingredients ?? []).join(' '));
    const fullText = `${lineNorm} ${descNorm} ${ingNorm}`;

    // 2. Base / bread / dessert classification
    const comboMult = menuHamburgerMultiplier(lineNorm);
    if (comboMult > 0) {
      add('burger', qty * comboMult, lineName);
      add('hamburger_manzo', qty * comboMult, lineName);
    } else {
      let baseKey = categoryToBaseKey(catNorm, lineNorm);
      if (!baseKey) {
        if (hasAny(lineNorm, ['hamburger', 'burger'])) baseKey = 'burger';
        else if (lineNorm.includes('piadin')) baseKey = 'piadine';
        else if (lineNorm.includes('schiacciat')) baseKey = 'schiacciate';
        else if (lineNorm.includes('toast')) baseKey = 'toast';
        else if (hasAny(lineNorm, ['hot dog', 'hotdog'])) baseKey = 'hot_dog';
        else if (lineNorm.includes('porchetta')) baseKey = 'pan_porchetta';
        else if (lineNorm.includes('pancake')) baseKey = 'pancake';
      }
      if (baseKey) add(baseKey, qty, lineName);

      // 3. Proteins from base product (unless removed)
      if (hasAny(fullText, ['hamburger di manzo', 'svizzera di manzo']) && !isRemoved(removed, ['hamburger', 'manzo'])) {
        add('hamburger_manzo', qty, lineName);
      }
      if (hasAny(fullText, ['cotoletta di petto di pollo', 'cotoletta di pollo', 'cotoletta']) && !isRemoved(removed, ['cotoletta', 'pollo'])) {
        add('cotolette_pollo', qty, lineName);
      }
      if ((baseKey === 'hot_dog' || fullText.includes('wurstel')) && !isRemoved(removed, ['wurstel'])) {
        add('wurstel', qty, lineName);
      }
    }

    // 4. Extras (e.g. extra hamburger di manzo, extra cotoletta, extra wurstel, pane senza glutine)
    for (const extra of extras) {
      const eNorm = norm(extra);
      if (hasAny(eNorm, ['hamburger di manzo', 'hamburger', 'svizzera'])) {
        add('hamburger_manzo', qty, `Extra: ${extra}`);
      } else if (hasAny(eNorm, ['cotoletta di petto di pollo', 'cotoletta di pollo', 'cotoletta'])) {
        add('cotolette_pollo', qty, `Extra: ${extra}`);
      } else if (eNorm.includes('wurstel')) {
        add('wurstel', qty, `Extra: ${extra}`);
      } else if (eNorm.includes('senza glutine')) {
        add('senza_glutine', qty, `Extra: ${extra}`);
      }
    }
  }

  return {
    salesCount,
    itemsCount,
    buckets: BUCKET_DEFS.map(def => ({
      ...def,
      count: counts.get(def.key) ?? 0,
      breakdown: [...(details.get(def.key)?.entries() ?? [])]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'it')),
    })),
  };
}

export function extractOrderSoldLines(items: unknown): SoldLineInput[] {
  if (!Array.isArray(items)) return [];
  return items.map(raw => {
    const row = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    return {
      productId: typeof row['productId'] === 'string' ? row['productId'] : typeof row['id'] === 'string' ? row['id'] : '',
      dishId: typeof row['dishId'] === 'string' ? row['dishId'] : '',
      customCategoryId: typeof row['customCategoryId'] === 'string' ? row['customCategoryId'] : '',
      name: String(row['name'] ?? 'Prodotto'),
      qty: Number.isInteger(row['qty']) && Number(row['qty']) > 0 ? Number(row['qty']) : 1,
      extras: Array.isArray(row['extras']) ? (row['extras'] as unknown[]).map(String) : [],
      removed: Array.isArray(row['removed']) ? (row['removed'] as unknown[]).map(String) : [],
      picks: row['picks'] && typeof row['picks'] === 'object' ? (row['picks'] as Record<string, string[]>) : {},
    };
  });
}

export function extractPaidCashLines(items: unknown): SoldLineInput[] {
  if (!Array.isArray(items)) return [];
  return (items as CashLine[]).filter(l => Boolean(l?.paid)).map(l => ({
    productId: l.productId,
    dishId: l.dishId ?? '',
    customCategoryId: l.customCategoryId ?? '',
    name: l.name,
    qty: l.qty,
    extras: l.extras ?? [],
    removed: l.removed ?? [],
    picks: l.picks ?? {},
  }));
}

export function localDayIsoRange(fromYmd: string, toYmd: string): { fromIso: string; toIso: string } {
  const [fy = 2026, fm = 1, fd = 1] = fromYmd.split('-').map(Number);
  const [ty = fy, tm = fm, td = fd] = toYmd.split('-').map(Number);
  const start = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
  const end = new Date(ty, tm - 1, td, 23, 59, 59, 999);
  return { fromIso: start.toISOString(), toIso: end.toISOString() };
}

export function ymdOf(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const OPEN_TOTEM_WINDOW_MS = 12 * 3600 * 1000;