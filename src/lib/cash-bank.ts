export const CASH_MODES = { off: 'Spenta', alongside: 'Cassa + modalità del locale', standalone: 'Solo Cassa' } as const;
export type CashMode = keyof typeof CASH_MODES;
export const cleanCashMode = (value: unknown): CashMode => value === 'alongside' || value === 'standalone' ? value : 'off';
import { basePrice, canAddExtra, groupsValid, isCombo, menuName, removableOf, type ChoiceGroup } from './options';
import { formatOrderNumber } from './order-number';
import { cleanCashVat, openCashLine } from './cash-open-item';
import { fillingAllowed } from './custom-fillings';
export type CashLine = { id: string; productId: string; dishId?: string; asMenu?: boolean; customCategoryId?: string; open?: boolean; vat?: number; grams?: number; perKg?: number; name: string; price: number; qty: number; note: string; extras?: string[]; removed?: string[]; picks?: Record<string,string[]>; paid?: boolean; free?: boolean; totemFixed?: boolean; totemOriginId?: string; sent?: number; kb?: number; from?: string; custom?: number; adjust?: boolean };
export type CashInvoiceClient = { id: string; name: string; city: string };
export type CashTab = { id: string; label: string; dine_option: string; items: CashLine[]; total: number; revision: number; updated_at: string; people: number | null; customer_number: number; discount_type?: 'none' | 'ten_for_one' | 'percent' | 'amount'; discount_value?: number; fee?: number; paid_partial?: number; source?: 'banco' | 'totem'; order_id?: string | null; kitchen_sent_at?: string | null; kitchen_order_number?: number | null; invoice_client_id?: string | null };
export type CashProduct = { id: string; category_id?: string; name: string; price: number; sold_out: boolean; ingredients?: string[]; description?: string; food_tags?: string[]; extras?: {name:string;price:number}[]; max_extras?: number; choice_groups?: ChoiceGroup[]; combo_items?: string[]; combo_price?: number | null; combo_name?: string; combo_alts?: string[]; combo_groups?: ChoiceGroup[]; combo_extras?: {name:string;price:number;to?: 'dish'|'side'|'drink'|undefined}[]; vat_rate?: number | null };
export type CashIngredient = { id?: string; name: string; price: number; available: boolean; kind?: 'dolce' | 'salato'; group?: string; stock_only?: boolean };
export type CashCustomCategory = { id: string; name: string; custom_kind: 'none' | 'dolce' | 'salato' | 'entrambi'; custom_price: number; custom_title: string; custom_excluded: string[] };
export const cashReference = (label: string, number: number) => label.trim().slice(0,80) || `Cliente ${number}`;
export const cashLineNotes = (line: CashLine) => [...(line.removed ?? []).map(n => `Senza ${n}`), ...(line.extras ?? []).map(n => `+ ${n}`), ...Object.values(line.picks ?? {}).flat()];
export function customizeCashLine(item: CashLine, product: CashProduct, unavailable: string[] = [], allProducts: CashProduct[] = [], library: CashIngredient[] = []): CashLine {
  const extras = [...new Set(item.extras ?? [])]; const removed = [...new Set(item.removed ?? [])];
  const hasCombo = isCombo({ combo_items: product.combo_items ?? [], combo_groups: product.combo_groups ?? [] });
  const hasMenuPrice = hasCombo && product.combo_price !== null && product.combo_price !== undefined;
  const menuOn = hasCombo && (!hasMenuPrice || Boolean(item.asMenu));
  const altDish = menuOn && item.dishId && (product.combo_alts ?? []).includes(item.dishId)
    ? allProducts.find(p => p.id === item.dishId && !p.sold_out) : undefined;
  const dish = altDish ?? product;
  const dishExtras = dish.extras ?? [];
  const comboExtras = menuOn ? (product.combo_extras ?? []).filter(e => !dishExtras.some(x => x.name === e.name)) : [];
  const libExtras = library.filter(i => i.available && !dishExtras.some(x => x.name === i.name) && !comboExtras.some(x => x.name === i.name)).map(i => ({ name: i.name, price: i.price }));
  const options = [...dishExtras, ...comboExtras, ...libExtras];
  const ingredients = removableOf({ ...dish, ingredients: dish.ingredients ?? [] });
  if (extras.some(n => !options.some(o => o.name === n) || unavailable.includes(n.toLowerCase())) || !canAddExtra(dish.max_extras ?? 0, Math.max(0,extras.length-1))) throw new Error('Extra non disponibili o limite superato.');
  if (removed.some(n => !ingredients.includes(n))) throw new Error('Ingrediente da togliere non valido.');
  const dishGroups = dish.choice_groups ?? [];
  const menuGroups = menuOn ? (product.combo_groups ?? []) : [];
  const picks = item.picks ?? {};
  const subGroups = (g: ChoiceGroup) => (picks[g.name] ?? []).flatMap(o => {
    const x = allProducts.find(y => y.name === o);
    return x ? (x.choice_groups ?? []).map(sg => ({ ...sg, name: `${g.name} › ${sg.name}` })) : [];
  });
  const groups = [...dishGroups, ...menuGroups.flatMap(g => [g, ...subGroups(g)])];
  if (!groupsValid(groups,picks) || Object.keys(picks).some(n => !groups.some(g => g.name === n))) throw new Error('Completa le scelte del piatto.');
  let cents = Math.round(basePrice(Number(product.price), product.combo_price ?? null, hasMenuPrice && menuOn) * 100);
  for (const n of extras) { const option = options.find(o => o.name === n); if (option) cents += Math.round(option.price*100); }
  const savedPicks: Record<string,string[]> = {};
  for (const group of groups) {
    const selected = picks[group.name] ?? [];
    if (new Set(selected).size !== selected.length) throw new Error('Scelta duplicata.');
    for (const n of selected) { const option = group.options.find(o => o.name === n); if (!option || unavailable.includes(n.toLowerCase())) throw new Error('Scelta non disponibile.'); cents += Math.round(option.price*100); }
    savedPicks[group.name] = selected;
  }
  const name = menuOn ? menuName(dish.name, product.combo_name ?? '') : product.name;
  const custom = cashPriceEditable(product) ? cashCustomPrice(item.custom) : null;
  const out: CashLine = { ...item, name, price: custom ?? cents / 100, extras, removed, picks: savedPicks, ...(menuOn ? { asMenu: true } : {}) };
  if (custom !== null) out.custom = custom; else delete out.custom;
  delete out.adjust;
  if (menuOn && dish.id !== product.id) out.dishId = dish.id;
  else delete out.dishId;
  if (!menuOn) delete out.asMenu;
  const vat = cleanCashVat(product.vat_rate);
  delete out.open;
  if (vat !== null) out.vat = vat; else delete out.vat;
  return out;
}
export function customizeCustomCashLine(item: CashLine, category: CashCustomCategory, library: CashIngredient[]): CashLine {
  if (category.custom_kind === 'none') throw new Error('Composizione non attiva per questa categoria.');
  const allowed = library.filter(g => g.available && fillingAllowed(g) && !(category.custom_excluded ?? []).includes(g.id ?? '') && (category.custom_kind === 'entrambi' || g.kind === category.custom_kind));
  const extras = [...new Set(item.extras ?? [])];
  if (!extras.length) throw new Error('Scegli almeno un ingrediente.');
  let cents = Math.round(Number(category.custom_price) * 100);
  for (const n of extras) {
    const found = allowed.find(g => g.name === n);
    if (!found) throw new Error('Ingrediente non disponibile.');
    cents += Math.round(Number(found.price) * 100);
  }
  return { ...item, productId: '', customCategoryId: category.id, name: category.custom_title.trim() || 'Piatto personalizzato', price: cents / 100, extras, removed: [], picks: {} };
}
export const cashTotal = (items: CashLine[]) => items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0) / 100;
export const cashPaidTotal = (items: CashLine[]) => cashTotal(items.filter(item => item.paid));
export const cashUnpaidTotal = (items: CashLine[]) => cashTotal(items.filter(item => !item.paid));
export const unpaidLineIds = (items: CashLine[]) => items.filter(item => !item.paid).map(item => item.id);
/* Conti Deliveroo e Just Eat: prezzo battuto a mano sul singolo piatto (`custom`) e riga «Aggiustamento» (`adjust`), in più o in meno. */
export const ADJUST_NAME = 'Aggiustamento';
const CASH_TYPED_MAX_CENTS = 999999;
const typedCents = (value: unknown) => { const cents = Math.round(Number(value) * 100); return Number.isFinite(cents) ? cents : 0; };
/** Solo i prodotti dei listini delivery accettano un prezzo battuto a mano. */
export const cashPriceEditable = (product: Pick<CashProduct, 'category_id'>) => /^(deliveroo|justeat):/.test(product.category_id ?? '');
export function cashCustomPrice(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  const cents = typedCents(value);
  if (cents < 1 || cents > CASH_TYPED_MAX_CENTS) throw new Error('Prezzo non valido: scrivi una cifra tra 0,01 € e 9.999,99 €.');
  return cents / 100;
}
export function adjustCashLine(item: CashLine): CashLine {
  const cents = typedCents(item.price);
  if (cents === 0 || Math.abs(cents) > CASH_TYPED_MAX_CENTS) throw new Error('Aggiustamento non valido: scrivi un importo diverso da zero, fino a 9.999,99 €.');
  return { id: item.id, productId: '', adjust: true, name: ADJUST_NAME, price: cents / 100, qty: 1, note: '', ...(item.paid ? { paid: true } : {}) };
}
/** L'aggiustamento esiste solo sui conti delivery, una volta sola, e non può azzerare il conto. */
export function assertCashAdjust(items: readonly CashLine[], delivery: boolean): void {
  const adjusts = items.filter(line => line.adjust);
  if (!adjusts.length) return;
  if (!delivery || !items.some(line => !line.adjust)) throw new Error('La voce «Aggiustamento» si usa solo nei conti Deliveroo e Just Eat, insieme ad almeno un prodotto.');
  if (adjusts.filter(line => !line.paid).length > 1) throw new Error('Il conto può avere un solo aggiustamento.');
  const unpaid = items.filter(line => !line.paid);
  if (unpaid.length && cashTotal(unpaid) <= 0) throw new Error('L’aggiustamento non può azzerare il conto: riduci l’importo.');
}
export const cashMethodLabel = (method: string) => method === 'deliveroo' ? 'Deliveroo' : method === 'justeat' ? 'Just Eat' : method === 'mypos' ? 'myPOS BCC' : method === 'carta' || method === 'card' ? 'Carta' : 'Contanti';
export const cashIsTotemTab = (tab: { source?: string; order_id?: string | null }) => tab.source === 'totem';
export const cashIsInKitchen = (tab: { kitchen_sent_at?: string | null }) => Boolean(tab.kitchen_sent_at);
/** Conto che aspetta una decisione del banco: non ancora mandato in cucina (Paga dopo) né incassato. */
export const cashAwaitsDecision = (tab: { kitchen_sent_at?: string | null }) => !cashIsInKitchen(tab);
export const cashAwaitingCount = (tabs: { id: string; kitchen_sent_at?: string | null }[], currentId = '') => tabs.filter(tab => tab.id !== currentId && cashAwaitsDecision(tab)).length;
export const canDeleteCashTab = (paidAmount: number) => paidAmount <= 0;
export function cashKitchenButtonLabel(state: { kitchenSentAt: string | null; dirty: boolean; pending?: boolean }): string {
  if (!state.kitchenSentAt) return 'Invia in cucina (Paga dopo)';
  if (state.pending) return 'Invia aggiunta in cucina';
  return state.dirty ? 'Aggiorna comanda cucina' : 'Già in cucina · Da saldare';
}
export function cashPayButtonLabel(channel: 'shop' | 'deliveroo' | 'justeat'): string {
  if (channel === 'deliveroo') return 'Emetti scontrino Deliveroo';
  if (channel === 'justeat') return 'Emetti scontrino Just Eat';
  return 'Paga conto';
}
export function cashDirectDeliveryPayload(
  channel: 'deliveroo' | 'justeat',
  pricing: { discountType: 'none' | 'ten_for_one' | 'percent' | 'amount'; discountValue: number; fee: number },
  lines: readonly CashLine[],
) {
  const selections = lines
    .filter(line => !line.paid && line.qty > 0)
    .map(line => ({ id: line.id, qty: line.qty, free: false }));
  return {
    method: channel,
    splitMode: 'full' as const,
    selections,
    romanaPeople: 1,
    romanaShares: 1,
    discountType: channel === 'justeat' ? pricing.discountType : ('none' as const),
    discountValue: channel === 'justeat' ? pricing.discountValue : 0,
    fee: channel === 'justeat' ? pricing.fee : 0,
    note: '',
  };
}
export type TotemOrderRow = { id: string; order_number: number; dine_option: string; total: number | string; discount?: number | string | null; created_at: string; items: unknown };
export function inferTotemDiscount(subtotal: number, discount: number): { discount_type: 'none' | 'ten_for_one' | 'amount'; discount_value: number } {
  const subCents = Math.max(0, Math.round(subtotal * 100));
  const discCents = Math.min(subCents, Math.max(0, Math.round(discount * 100)));
  if (discCents <= 0) return { discount_type: 'none', discount_value: 0 };
  if (Math.floor(subCents / 1000) * 100 === discCents) return { discount_type: 'ten_for_one', discount_value: 0 };
  return { discount_type: 'amount', discount_value: discCents / 100 };
}
export function cashTotemTab(order: TotemOrderRow, customCategories: { id: string; name?: string; custom_title?: string }[] = []): CashTab {
  const rows = Array.isArray(order.items) ? order.items as Record<string, unknown>[] : [];
  const items: CashLine[] = rows.map(row => {
    const edit = row['edit'] && typeof row['edit'] === 'object' ? row['edit'] as Record<string, unknown> : null;
    const productId = String(row['productId'] ?? '');
    const name = String(row['name'] ?? 'Prodotto');
    const matchedCustom = !productId
      ? customCategories.find(c => (c.custom_title?.trim() && c.custom_title.trim().toLowerCase() === name.trim().toLowerCase()))
      : undefined;
    const rawExtras = edit && Array.isArray(edit['extras']) ? edit['extras'] : (Array.isArray(row['extras']) ? row['extras'] : undefined);
    const rawRemoved = edit && Array.isArray(edit['removed']) ? edit['removed'] : (Array.isArray(row['removed']) ? row['removed'] : undefined);
    const rawPicks = edit && edit['picks'] && typeof edit['picks'] === 'object' ? edit['picks'] : (row['picks'] && typeof row['picks'] === 'object' ? row['picks'] : undefined);
    const dishId = String((edit && edit['dishId']) || row['dishId'] || '');
    const asMenu = Boolean(edit && edit['asMenu']);
    const isSpecialTotem = Boolean(row['gift'] || row['offer']) || (!productId && !matchedCustom);
    return {
      id: String(row['id'] ?? crypto.randomUUID()),
      productId,
      ...(dishId && dishId !== productId ? { dishId } : {}),
      ...(asMenu ? { asMenu: true } : {}),
      ...(matchedCustom ? { customCategoryId: matchedCustom.id } : {}),
      ...(isSpecialTotem ? { totemFixed: true } : {}),
      name,
      price: Number(row['price'] ?? 0),
      qty: Number.isInteger(row['qty']) && Number(row['qty']) > 0 ? Number(row['qty']) : 1,
      note: String(row['note'] ?? ''),
      ...(rawExtras ? { extras: (rawExtras as unknown[]).map(String) } : {}),
      ...(rawRemoved ? { removed: (rawRemoved as unknown[]).map(String) } : {}),
      ...(rawPicks ? { picks: rawPicks as Record<string, string[]> } : {}),
    };
  });
  const subtotal = cashTotal(items);
  const rawDiscount = order.discount != null ? Number(order.discount) : Math.max(0, Math.round((subtotal - Number(order.total)) * 100) / 100);
  const inferred = inferTotemDiscount(subtotal, Number.isFinite(rawDiscount) ? rawDiscount : 0);
  return { id: order.id, order_id: order.id, label: `Totem ${formatOrderNumber(order.order_number)}`, dine_option: order.dine_option, items, total: Number(order.total), discount_type: inferred.discount_type, discount_value: inferred.discount_value, revision: 0, updated_at: order.created_at, people: null, customer_number: order.order_number, source: 'totem' };
}
export function cashLinesToOrderItems(lines: CashLine[]) {
  return lines.filter(line => !line.adjust).map(line => {
    const pickValues = Object.values(line.picks ?? {}).flat();
    const noteList = line.note.trim() ? [`Nota: ${line.note.trim()}`] : [];
    const extras = [...new Set([...(line.extras ?? []), ...pickValues, ...noteList])];
    const removed = [...new Set(line.removed ?? [])];
    return {
      id: line.id,
      ...(line.productId ? { productId: line.productId } : {}),
      ...(line.dishId ? { dishId: line.dishId } : {}),
      name: line.name,
      price: line.free ? 0 : line.price,
      qty: line.qty,
      extras,
      removed,
      ...(line.productId ? {
        edit: {
          asMenu: Boolean(line.asMenu),
          dishId: line.dishId ?? line.productId,
          picks: line.picks ?? {},
          extras: line.extras ?? [],
          removed,
        },
      } : {}),
    };
  });
}
export function splitCashLine(items: CashLine[], id: string, makeId: () => string = () => crypto.randomUUID()): CashLine[] {
  return items.flatMap(item => {
    if (item.id !== id || item.qty <= 1) return [item];
    const sent = cashSentQty(item);
    return Array.from({ length: item.qty }, (_, i) => {
      const row: CashLine = { ...item, id: makeId(), qty: 1, ...(item.totemFixed ? { totemOriginId: item.totemOriginId ?? item.id } : {}) };
      // I pezzi già partiti in cucina restano segnati uno a uno: gli altri tornano da inviare.
      if (i < sent) row.sent = 1; else delete row.sent;
      return row;
    });
  });
}
/* Segni di cucina su una riga del conto: `sent` = pezzi già partiti, `kb` = comanda del conto (1 la prima, 2+ le aggiunte), `from` = conto unito da cui arriva. */
type KitchenMarked = Pick<CashLine, 'qty' | 'sent' | 'kb'>;
const cashBatch = (line: Pick<CashLine, 'kb'>) => { const n = Math.floor(Number(line.kb) || 0); return n >= 1 ? n : 0; };
export const cashSentQty = (line: KitchenMarked) => Math.min(line.qty, Math.max(0, Math.floor(Number(line.sent) || 0)));
export const cashPendingQty = (line: KitchenMarked) => line.qty - cashSentQty(line);
export const cashHasPending = (lines: readonly CashLine[]) => lines.some(line => cashPendingQty(line) > 0);
/** Righe che appartengono alla prima comanda del conto: le altre sono già su un'altra comanda di cucina. */
export const cashMainLines = (lines: readonly CashLine[]) => lines.filter(line => cashBatch(line) <= 1);
export const cashHasOtherTickets = (lines: readonly CashLine[]) => lines.some(line => cashBatch(line) > 1);
export const cashMarkMainSent = (lines: readonly CashLine[]): CashLine[] => lines.map(line => cashBatch(line) <= 1 ? { ...line, sent: line.qty, kb: 1 } : line);
export function withKitchenMarks(out: CashLine, src: CashLine): CashLine {
  const next: CashLine = { ...out };
  delete next.sent; delete next.kb; delete next.from;
  const sent = Math.floor(Number(src.sent) || 0);
  const kb = cashBatch(src);
  const from = String(src.from ?? '').trim().slice(0, 40);
  if (sent > 0) next.sent = Math.min(sent, 99);
  if (kb > 0) next.kb = Math.min(kb, 999);
  if (from) next.from = from;
  return next;
}
/** Mini-comanda: prende solo i pezzi non ancora partiti; una riga partita in parte viene divisa, così il totale del conto non cambia. */
export function cashKitchenAddition(lines: readonly CashLine[], makeId: () => string = () => crypto.randomUUID(), forcedBatch?: number): { lines: CashLine[]; added: CashLine[]; batch: number } {
  const batch = forcedBatch ?? Math.max(1, ...lines.map(cashBatch)) + 1;
  const added: CashLine[] = [];
  const next = lines.flatMap(line => {
    const sent = cashSentQty(line);
    const pending = line.qty - sent;
    if (pending <= 0) return [line];
    if (sent === 0) { const row: CashLine = { ...line, sent: line.qty, kb: batch }; added.push(row); return [row]; }
    const extra: CashLine = { ...line, id: makeId(), qty: pending, sent: pending, kb: batch, ...(line.totemFixed ? { totemOriginId: line.totemOriginId ?? line.id } : {}) };
    added.push(extra);
    return [{ ...line, qty: sent, sent }, extra];
  });
  return { lines: next, added, batch };
}
export const cashAdditionDineOption = (orderNumber: number | null, reference: string, dineOption: string) =>
  `Aggiunta ${orderNumber != null ? `#${formatOrderNumber(orderNumber)}` : reference.replace(/·/g, ' ').trim().slice(0, 30)} · ${dineOption === 'asporto' ? 'asporto' : 'qui'}`;
/** Testo della comanda stampata: le aggiunte dicono a quale ordine si agganciano. */
export function kitchenDineLabel(dineOption: string): string {
  const addition = /^(Aggiunta[^·]*)·\s*(qui|asporto)$/.exec(dineOption);
  const place = (addition ? addition[2] : dineOption) === 'qui' ? 'MANGIA QUI' : 'ASPORTO';
  return addition ? `${(addition[1] ?? '').trim().toUpperCase()} - ${place}` : place;
}
export type CashLineGroup = { key: string; kind: 'main' | 'addition' | 'merged' | 'pending'; title: string; lines: CashLine[] };
/** Raggruppa le voci del conto: prima comanda, aggiunte già in cucina, voci arrivate da un conto unito e aggiunte ancora da inviare. */
export function cashLineGroups(lines: readonly CashLine[], inKitchen: boolean): CashLineGroup[] {
  const groups = new Map<string, CashLineGroup & { rank: number }>();
  for (const line of lines) {
    const kb = cashBatch(line);
    const sent = cashSentQty(line) > 0;
    const meta: Omit<CashLineGroup, 'lines'> & { rank: number } = line.from
      ? { key: `from:${line.from}:${sent ? kb : 0}`, kind: 'merged', title: `Da ${line.from}${sent ? ' · già in cucina' : inKitchen ? ' · da inviare' : ''}`, rank: sent ? Math.max(2, kb) : 9000 }
      : kb > 1
        ? { key: `kb:${kb}`, kind: 'addition', title: `Aggiunta ${kb - 1} · in cucina`, rank: kb }
        : inKitchen && !sent
          ? { key: 'pending', kind: 'pending', title: 'Aggiunta da inviare in cucina', rank: 9999 }
          : { key: 'main', kind: 'main', title: inKitchen ? 'Comanda · in cucina' : 'Comanda', rank: 0 };
    const group = groups.get(meta.key) ?? { ...meta, lines: [] };
    group.lines.push(line);
    groups.set(meta.key, group);
  }
  const sorted = [...groups.values()].sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...group }) => group);
  const only = sorted[0];
  return sorted.length === 1 && only && only.kind === 'main' ? [{ ...only, title: '' }] : sorted;
}
export function pageProducts<T>(items: T[], capacity: number): T[][] {
  const size = Math.max(1, Math.floor(capacity));
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
export const CASH_PALETTE = ['#dc3636','#bd244a','#ef6a25','#c57937','#e4bd17','#b29619','#218b62','#62a43c','#71b8a4','#42a8d3','#3063c9','#147e89','#8051b1','#c846a2','#89604c','#48535d','#f2a2a7','#ffbe85','#f2dd76','#b6d895','#97d2c3','#a4d9ed','#acb9ed','#c6a9df','#eeb3d6','#c5cbd0','#b33429','#436338','#234e86','#693859','#8e7954','#252b30'];
export const CASH_CATEGORY_COLORS = ['#89604c','#218b62','#3063c9','#bd244a','#8051b1','#147e89','#c57937','#62a43c','#c846a2','#dc3636','#42a8d3','#b29619','#252b30','#48535d'];
export const OFFERS_CATEGORY = '__offers__';
export function defaultCategoryColor(categoryId: string, categories: { id: string; cash_color?: string }[]): string {
  if (categoryId === OFFERS_CATEGORY) return '#e4bd17';
  const idx = categories.findIndex(c => c.id === categoryId);
  const custom = idx >= 0 ? (categories[idx]?.cash_color ?? '').trim() : '';
  if (custom && validCashColor(custom)) return custom;
  return CASH_CATEGORY_COLORS[(idx >= 0 ? idx : 0) % CASH_CATEGORY_COLORS.length] ?? '#218b62';
}
export const validCashColor = (value: string) => value === '' || /^#[0-9a-f]{6}$/i.test(value);
export function cashLeaveAction(draft: { dirty: boolean; revision: number; linesCount: number }): 'save' | 'block_empty' | 'skip' {
  if (!draft.dirty) return 'skip';
  if (draft.linesCount > 0) return 'save';
  return draft.revision > 0 ? 'block_empty' : 'skip';
}
export function priceCashLines(items: CashLine[], products: CashProduct[], unavailable: string[] = [], library: CashIngredient[] = [], customCategories: CashCustomCategory[] = [], preservedFixed: CashLine[] = []): CashLine[] {
  if (!items.length || items.length > 200) throw new Error('Aggiungi almeno un prodotto (massimo 200 righe).');
  const ids = new Set<string>();
  return items.map(item => withKitchenMarks(((): CashLine => {
    if (!item.id || ids.has(item.id) || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) throw new Error('Quantità o riga non valida.');
    ids.add(item.id);
    const clean = { ...item, id: item.id.slice(0, 80), note: String(item.note ?? '').trim().slice(0, 300) };
    if (clean.totemFixed) {
      const origin = preservedFixed.find(p => p.id === (clean.totemOriginId ?? clean.id) || (p.totemOriginId && p.totemOriginId === clean.totemOriginId));
      if (origin) {
        return { ...origin, id: clean.id, qty: clean.qty, note: clean.note, ...(clean.paid ? { paid: true } : {}), ...(clean.free ? { free: true } : {}), totemFixed: true, ...(clean.totemOriginId ? { totemOriginId: clean.totemOriginId } : {}) };
      }
    }
    if (clean.adjust) return adjustCashLine(clean);
    if (clean.open) return openCashLine(clean);
    if (item.customCategoryId) {
      const cat = customCategories.find(c => c.id === item.customCategoryId);
      if (!cat) throw new Error('Categoria personalizzata non disponibile.');
      return customizeCustomCashLine(clean, cat, library);
    }
    const product = products.find(p => p.id === item.productId);
    if (!product || product.sold_out) throw new Error('Un prodotto non è più disponibile.');
    return customizeCashLine(clean, product, unavailable, products, library);
  })(), item));
}
