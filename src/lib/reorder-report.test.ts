import { describe, expect, it } from 'vitest';
import { computeReorderReport, extractPaidCashLines, OPEN_TOTEM_WINDOW_MS, type ReorderCatalogCategory, type ReorderCatalogProduct } from '@/lib/reorder-report';

const CATEGORIES: ReorderCatalogCategory[] = [
  { id: 'cat-burger', name: 'Burger' },
  { id: 'cat-piadine', name: 'Piadine' },
  { id: 'cat-schiacciate', name: 'Schiacciate' },
  { id: 'cat-toast', name: 'Toast' },
  { id: 'cat-hotdog', name: 'Hot dog' },
  { id: 'cat-porchetta', name: 'Pan Porchetta' },
  { id: 'cat-sg', name: 'Senza glutine' },
  { id: 'cat-secondi', name: 'Secondi piatti' },
  { id: 'cat-pancake', name: 'Pancake' },
  { id: 'cat-dolci', name: 'Dolci' },
];

const PRODUCTS: ReorderCatalogProduct[] = [
  { id: 'p-picasso', name: 'Picasso', categoryName: 'Burger', description: 'pane con semi di sesamo, hamburger di manzo*', ingredients: ['Hamburger di manzo', 'Formaggio cheddar'], comboName: 'Scientifico' },
  { id: 'p-leonardo', name: 'Leonardo', categoryName: 'Burger', description: 'Pane con semi di sesamo, cotoletta di petto di pollo*', ingredients: ['Cotoletta di petto di pollo', 'Insalata'] },
  { id: 'p-beatles', name: 'Beatles', categoryName: 'Piadine', description: 'Piadina, Philadelphia, prosciutto cotto', ingredients: ['Philadelphia'] },
  { id: 'p-dire', name: 'Dire Straits', categoryName: 'Piadine', description: 'Piadina, Cotoletta di petto di pollo* a pezzi', ingredients: ['Cotoletta di petto di pollo'] },
  { id: 'p-dante', name: 'Dante', categoryName: 'Schiacciate', description: 'Pane schiacciata, prosciutto cotto', ingredients: ['Prosciutto cotto'] },
  { id: 'p-pitagora', name: 'Pitagora', categoryName: 'Toast', description: 'Pan carrè, stracchino', ingredients: ['Stracchino'] },
  { id: 'p-marconi', name: 'Marconi', categoryName: 'Hot dog', description: 'Pane per hot dog, wurstel di suino', ingredients: ['Wurstel'] },
  { id: 'p-battisti', name: 'Battisti', categoryName: 'Pan Porchetta', description: 'Pane grigliato, porchetta', ingredients: ['Porchetta'] },
  { id: 'p-sg-toast', name: 'Toast America', categoryName: 'Senza glutine', description: 'Pane senza glutine, stracchino', ingredients: ['Stracchino'] },
  { id: 'p-cesare', name: 'Cesare', categoryName: 'Secondi piatti', description: 'hamburger di manzo*, patatine fritte', ingredients: [] },
  { id: 'p-cicerone', name: 'Cicerone', categoryName: 'Secondi piatti', description: 'Cotoletta di petto di pollo*, patatine fritte', ingredients: [] },
  { id: 'p-marte', name: 'Marte', categoryName: 'Pancake', description: 'Pancake con marmellata', ingredients: [] },
  { id: 'p-cheese', name: 'Cheesecake', categoryName: 'Dolci', description: 'Tortina cheesecake', ingredients: [] },
  { id: 'd-menu2', name: 'Menu hamburger per 2 persone', categoryName: 'Menù', description: 'Composizione scelta su Deliveroo', ingredients: [] },
];

const countOf = (report: ReturnType<typeof computeReorderReport>, key: string) =>
  report.buckets.find(b => b.key === key)?.count ?? -1;

describe('Report riordino materie prime', () => {
  it('limita gli ordini aperti del Totem alle ultime 12 ore', () => {
    expect(OPEN_TOTEM_WINDOW_MS).toBe(12 * 3600 * 1000);
  });

  it('conteggia pani, basi, carni, senza glutine e dolci da tutti i canali', () => {
    const report = computeReorderReport(
      [
        { productId: 'p-picasso', name: 'Picasso', qty: 2, extras: ['Hamburger di manzo'] },
        { productId: 'p-leonardo', name: 'Leonardo', qty: 1 },
        { productId: 'p-beatles', name: 'Beatles', qty: 3 },
        { productId: 'p-dire', name: 'Dire Straits', qty: 1 },
        { productId: 'p-dante', name: 'Dante', qty: 2 },
        { productId: 'p-pitagora', name: 'Pitagora', qty: 1 },
        { productId: 'p-marconi', name: 'Marconi', qty: 2 },
        { productId: 'p-battisti', name: 'Battisti', qty: 1 },
        { productId: 'p-sg-toast', name: 'Toast America', qty: 2 },
        { productId: 'p-cesare', name: 'Cesare', qty: 1 },
        { productId: 'p-cicerone', name: 'Cicerone', qty: 1 },
        { productId: 'p-marte', name: 'Marte', qty: 3 },
        { productId: 'p-cheese', name: 'Cheesecake', qty: 2 },
        { productId: 'd-menu2', name: 'Menu hamburger per 2 persone', qty: 1 },
      ],
      PRODUCTS,
      CATEGORIES,
      5,
    );

    expect(countOf(report, 'burger')).toBe(5);
    expect(countOf(report, 'piadine')).toBe(4);
    expect(countOf(report, 'schiacciate')).toBe(2);
    expect(countOf(report, 'toast')).toBe(1);
    expect(countOf(report, 'hot_dog')).toBe(2);
    expect(countOf(report, 'pan_porchetta')).toBe(1);
    expect(countOf(report, 'senza_glutine')).toBe(2);
    expect(countOf(report, 'hamburger_manzo')).toBe(7);
    expect(countOf(report, 'cotolette_pollo')).toBe(3);
    expect(countOf(report, 'wurstel')).toBe(2);
    expect(countOf(report, 'pancake')).toBe(3);
    expect(countOf(report, 'dolci')).toBe(2);
  });

  it('rispetta le composizioni libere e gli ingredienti rimossi', () => {
    const report = computeReorderReport(
      [
        { customCategoryId: 'cat-piadine', name: 'Crea la tua piadina', qty: 2, extras: ['Wurstel'] },
        { productId: 'p-picasso', name: 'Picasso', qty: 1, removed: ['Hamburger di manzo'] },
      ],
      PRODUCTS,
      CATEGORIES,
      2,
    );
    expect(countOf(report, 'piadine')).toBe(2);
    expect(countOf(report, 'wurstel')).toBe(2);
    expect(countOf(report, 'burger')).toBe(1);
    expect(countOf(report, 'hamburger_manzo')).toBe(0);
  });

  it('estrae dai conti banco solo le righe effettivamente pagate', () => {
    const paid = extractPaidCashLines([
      { id: '1', productId: 'p-picasso', name: 'Picasso', price: 8, qty: 1, note: '', paid: true },
      { id: '2', productId: 'p-dante', name: 'Dante', price: 6, qty: 2, note: '', paid: false },
    ]);
    expect(paid).toHaveLength(1);
    expect(paid[0]?.name).toBe('Picasso');
  });
});