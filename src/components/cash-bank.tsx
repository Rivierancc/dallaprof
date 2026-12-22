import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { cashInvoiceSeed, INVOICE_SEED_KEY } from '@/lib/invoices';
import { browserSlug } from '@/lib/venue';
import { Link, useBlocker, useNavigate } from '@tanstack/react-router';
import { Archive, AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Settings, Plus, Minus, Trash2, Split, X, Search, Maximize, ReceiptText, FileText, FolderOpen, ShoppingBag, Store, Utensils, Wallet, Printer, Monitor, ChefHat, Building2, Lock, Calculator, Banknote, Merge } from 'lucide-react';
import { CashKeypadField } from '@/components/cash-keypad';
import { CashTextField } from '@/components/cash-text-field';
import { Button } from '@/components/ui/button';
import { archiveCashTab, cashData, deleteCashTab, mergeCashTabs, openTotemOrder, payCashTab, saveCashTab, saveOpenCashArticle, sendCashTabToKitchen, setCashPaymentFiscal } from '@/lib/cash-bank.functions';
import { customizeCashLine, ADJUST_NAME, canDeleteCashTab, cashAwaitingCount, cashDirectDeliveryPayload, cashHasPending, cashIsTotemTab, cashKitchenButtonLabel, cashLeaveAction, cashLineGroups, cashLineNotes, cashPendingQty, cashSentQty, cashMethodLabel, cashPayButtonLabel, cashReference, cashTotal, defaultCategoryColor, OFFERS_CATEGORY, pageProducts, splitCashLine, type CashLine, type CashTab } from '@/lib/cash-bank';
import { formatOrderNumber } from '@/lib/order-number';
import { tabPaidAmount, tabRemainingAmount } from '@/lib/cash-payment';
import { canAddProductToChannel, computeCashTotals, deliveryCatalog, deliveryDineOption, JUSTEAT_DEFAULT_FEE, productChannel, tabChannel, type CashChannel, type CashDiscountType } from '@/lib/deliveroo';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import { CashProductDetail } from '@/components/cash-product-detail';
import { CashComposeDetail } from '@/components/cash-compose-detail';
import { CashOpenAmount } from '@/components/cash-open-amount';
import { cashVatKey, DEFAULT_CASH_VAT, fiscalLineItems, OPEN_ITEM_NAME, readLastCashVat, type CashVatRate } from '@/lib/cash-open-item';
import { CashOpenTabs } from '@/components/cash-open-tabs';
import { CashTotemBell } from '@/components/cash-totem-bell';
import { cancelCashSolo, cashSoloReady, pollCashSolo, startCashSolo } from '@/lib/sumup-cash.functions';
import { SOLO_POLL_MS, soloStep, type SoloPoll } from '@/lib/sumup-reader';
import type { CashSoloTx } from '@/components/cash-payment-screen';
import { CashCloseModal } from '@/components/cash-close-modal';
import { CashPaymentScreen, type CashPaySubmit } from '@/components/cash-payment-screen';
import { customIngredients, sellingMenuQueryOptions, menuQueryOptions, euro, type CartItem, type Category, type Product } from '@/lib/menu';
import { customTitleFor } from '@/lib/customer';
import { isCombo, menuName } from '@/lib/options';
import { cashQueryOptions } from '@/lib/cash-bank-query';
import { cashGridSize } from '@/lib/cash-grid';
import { loadPrinter, printCashReceipt, printTicket, resolvePrinters, type CashReceipt } from '@/lib/epson';
import { FISCAL_CONFIG_EVENT, drawerOpensFor, fiscalConfigKey, fiscalMethodFor, isFiscalModeActive, readFiscalConfig, sendFiscalDrawer, type FiscalMethod, type FiscalOrderInput } from '@/lib/epson-fiscal';
import { fiscalDocumentLabel } from '@/lib/cash-fiscal-status';
import { emitFiscalReceiptSafe, verifyAndRetryFiscalReceipt, type PendingFiscalReceipt } from '@/lib/fiscal-retry';
import { FiscalRetryBanner } from '@/components/fiscal-retry-banner';
import {
  buildSumupAirLaunchUrl,
  clearPendingSumupAirTx,
  DEFAULT_SUMUP_AIR_CONFIG,
  isSumupAirReady,
  loadPendingSumupAirTx,
  loadSumupAirConfig,
  parseSumupAirCallback,
  savePendingSumupAirTx,
  type PendingSumupAirTx,
  type SumupAirConfig,
} from '@/lib/sumup-air';
import { getRestaurant } from '@/lib/restaurant.functions';
import { closeTab as closeSalaTabFn, salaState, type OpenTab } from '@/lib/sala.functions';
import { companyQuery } from '@/components/company-identity';
import { bannerQueryOptions } from '@/components/display-banner';
import { CashDeleteSlide } from '@/components/cash-delete-slide';
import { CashReservationAlert } from '@/components/cash-reservation-alert';
import { CashReservationsModal } from '@/components/cash-reservations-modal';
import { CashReceiptScroll } from '@/components/cash-receipt-scroll';
import type { ReservationRecord } from '@/lib/reservations';

/** Scelte rapide del riferimento: «Tavolo » aspetta il numero, le altre confermano subito. */
const REFERENCE_SHORTCUTS = ['Tavolo ', 'Asporto', 'Banco', 'Cliente '] as const;
export function CashBank({ name }: { name: string }) {
 const navigate = useNavigate();
 const { data: baseMenu } = useSuspenseQuery(sellingMenuQueryOptions);
 const { data } = useSuspenseQuery(cashQueryOptions);
 const [channel, setChannel] = useState<CashChannel>('shop');
 const deliverooMenu = deliveryCatalog(data.delivery, baseMenu.products, 'deliveroo');
 const justeatMenu = deliveryCatalog(data.delivery, baseMenu.products, 'justeat');
 const deliverooIds = deliverooMenu.products.map(p => p.id);
 const justeatIds = justeatMenu.products.map(p => p.id);
 const isDeliveryView = channel !== 'shop';
 const activeDeliveryMenu = channel === 'deliveroo' ? deliverooMenu : channel === 'justeat' ? justeatMenu : null;
 const menu = { ...baseMenu, ...(activeDeliveryMenu ?? {}) };
 const allProducts = [...baseMenu.products, ...deliverooMenu.products, ...justeatMenu.products];
 const qc = useQueryClient();
 const saveTab = useServerFn(saveCashTab); const refresh = useServerFn(cashData);
 const markFiscal = useServerFn(setCashPaymentFiscal);
 const saveArticle = useServerFn(saveOpenCashArticle);
 const archive = useServerFn(archiveCashTab); const [archiveConfirm, setArchiveConfirm] = useState(false);
 const removeTab = useServerFn(deleteCashTab); const [deleteConfirm, setDeleteConfirm] = useState(false);
 const payTab = useServerFn(payCashTab); const openTotem = useServerFn(openTotemOrder); const sendKitchen = useServerFn(sendCashTabToKitchen); const mergeTabs = useServerFn(mergeCashTabs); const [mergeOpen, setMergeOpen] = useState(false); const [mergeTarget, setMergeTarget] = useState<CashTab | null>(null); const [mergeError, setMergeError] = useState('');
 const restaurantInfo = useServerFn(getRestaurant); const readSala = useServerFn(salaState); const closeSala = useServerFn(closeSalaTabFn);
 const { data: banner } = useQuery(bannerQueryOptions); const { data: company } = useQuery(companyQuery);
 const { data: restaurant } = useQuery({ queryKey: ['restaurant'], queryFn: () => restaurantInfo() });
 const salaEnabled = Boolean(restaurant && restaurant.mode !== 'fast_food');
 const { data: salaTabs = [] } = useQuery({ queryKey: ['sala'], queryFn: () => readSala(), refetchInterval: 5000, enabled: salaEnabled });
 const [salaNotice, setSalaNotice] = useState('');
 const [receipt, setReceipt] = useState<CashReceipt | null>(null); const [sentToKitchen, setSentToKitchen] = useState(false); const [alreadyInKitchen, setAlreadyInKitchen] = useState(false); const [receiptOrderNumber, setReceiptOrderNumber] = useState<number | null>(null); const [printing, setPrinting] = useState(false);
 const [fiscalEmitted, setFiscalEmitted] = useState(false);
const [pendingFiscal, setPendingFiscal] = useState<PendingFiscalReceipt | null>(null);
const [retryingFiscal, setRetryingFiscal] = useState(false);
 const [category, setCategory] = useState(menu.categories[0]?.id ?? '');
 const [search, setSearch] = useState(''); const [page, setPage] = useState(0);
 const [capacity, setCapacity] = useState(12); const [columns, setColumns] = useState(3);
 const [lines, setLines] = useState<CashLine[]>([]); const [id, setId] = useState(''); const [revision, setRevision] = useState(0);
 const [label, setLabel] = useState(''); const [dineOption, setDineOption] = useState('qui');
 const [people,setPeople] = useState<number | null>(1); const [customerNumber,setCustomerNumber] = useState<number | null>(null);
 const [invoiceClientId, setInvoiceClientId] = useState<string | null>(null);
 const [isTotemTab, setIsTotemTab] = useState(false);
 const [kitchenSentAt, setKitchenSentAt] = useState<string | null>(null);
 const [kitchenOrderNumber, setKitchenOrderNumber] = useState<number | null>(null);
 const [discountType, setDiscountType] = useState<CashDiscountType>('none');
 const [discountValue, setDiscountValue] = useState(0);
 const [fee, setFee] = useState(0);
 const [adjustMinus, setAdjustMinus] = useState(true);
 const [paidPartial, setPaidPartial] = useState(0);
 const [detail,setDetail] = useState<{product:Product;line:CashLine | null;asMenu?:boolean} | null>(null);
 const [compose,setCompose] = useState<{category:Category;line:CashLine | null} | null>(null);
 const [openAmount,setOpenAmount] = useState<{line:CashLine | null;vat:CashVatRate} | null>(null);
 const [dirty, setDirty] = useState(false); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
 const [settings, setSettings] = useState(false); const [openTabs, setOpenTabs] = useState(false); const [payScreen, setPayScreen] = useState(false);
 const [demoMode, setDemoMode] = useState<boolean | null>(null);
 const [closeModal, setCloseModal] = useState(false);
 const [reservationsModal, setReservationsModal] = useState<{ open: boolean; date?: string }>({ open: false });
 const [sumupCfg, setSumupCfg] = useState<SumupAirConfig>(DEFAULT_SUMUP_AIR_CONFIG);
 const [pendingPosTx, setPendingPosTx] = useState<PendingSumupAirTx | null>(null);
 const soloReadyFn = useServerFn(cashSoloReady); const startSolo = useServerFn(startCashSolo); const pollSolo = useServerFn(pollCashSolo); const cancelSolo = useServerFn(cancelCashSolo);
 const [soloReady, setSoloReady] = useState(false);
 const [soloTx, setSoloTx] = useState<CashSoloTx | null>(null);
 const [soloCancelTick, setSoloCancelTick] = useState(0);
 const soloRun = useRef<{ cancelled: boolean; clientTxId: string } | null>(null);
 const [posError, setPosError] = useState('');
 const callbackHandledRef = useRef(false);
 const viewport = useRef<HTMLDivElement>(null); const startX = useRef<number | null>(null); const swiped = useRef(false);
 useEffect(() => {
   if (typeof window === 'undefined') return;
   const sync = () => {
     const cfg = readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)));
     setDemoMode(!isFiscalModeActive(cfg));
   };
   sync();
   window.addEventListener(FISCAL_CONFIG_EVENT, sync);
   window.addEventListener('storage', sync);
   return () => {
     window.removeEventListener(FISCAL_CONFIG_EVENT, sync);
     window.removeEventListener('storage', sync);
   };
 }, []);
 const draftRef = useRef({ id, revision, label, people, invoiceClientId, dineOption, lines, dirty, discountType, discountValue, fee });
 draftRef.current = { id, revision, label, people, invoiceClientId, dineOption, lines, dirty, discountType, discountValue, fee };
 const savingRef = useRef<Promise<boolean> | null>(null);
 useEffect(() => {
   const element = viewport.current;
   if (!element) return;
   const measure = () => {
     if (document.hidden || document.activeElement?.matches('input, textarea, [contenteditable="true"]')) return;
     const rect = element.getBoundingClientRect();
     const style = getComputedStyle(element);
     const tileWidth = parseFloat(style.getPropertyValue('--cash-tile-min-width')) || 144;
     const tileHeight = parseFloat(style.getPropertyValue('--cash-tile-height')) || 142;
     const gap = parseFloat(style.getPropertyValue('--cash-tile-gap')) || 8;
     const grid = cashGridSize(rect.width, rect.height, tileWidth, tileHeight, gap);
     if (!grid) return;
     setColumns(grid.columns); setCapacity(grid.capacity);
   };
   let frame = 0;
   const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
   const observer = new ResizeObserver(schedule);
   observer.observe(element);
   window.addEventListener('resize', schedule);
   document.addEventListener('visibilitychange', schedule);
   document.addEventListener('focusout', schedule);
   schedule();
   return () => {
     observer.disconnect(); cancelAnimationFrame(frame);
     window.removeEventListener('resize', schedule);
     document.removeEventListener('visibilitychange', schedule);
     document.removeEventListener('focusout', schedule);
   };
 }, [openTabs, channel, Boolean(openAmount), payScreen]);
 const offerProducts = isDeliveryView ? [] : menu.products.filter(p => isCombo(p) || p.combo_offer).sort((a, b) => Number(b.combo_offer) - Number(a.combo_offer));
 const isOffers = category === OFFERS_CATEGORY;
 const activeCat = isOffers ? undefined : menu.categories.find(c => c.id === category);
 const hasCompose = Boolean(activeCat && !search.trim() && customIngredients(activeCat.custom_kind, menu.ingredients, activeCat.custom_excluded).length > 0);
 const q = search.toLocaleLowerCase('it');
 const products = isOffers
   ? offerProducts.filter(p => !q || p.name.toLocaleLowerCase('it').includes(q) || menuName(p.name, p.combo_name).toLocaleLowerCase('it').includes(q))
   : menu.products.filter(p => p.category_id === category && p.name.toLocaleLowerCase('it').includes(q));
 type CatalogTile = { kind: 'compose'; category: Category } | { kind: 'product'; product: Product };
 const tiles: CatalogTile[] = [...(hasCompose && activeCat ? [{ kind: 'compose' as const, category: activeCat }] : []), ...products.map(product => ({ kind: 'product' as const, product }))];
 const pages = pageProducts(tiles, capacity); const activePage = Math.min(page, Math.max(0, pages.length - 1));
 const subtotal = cashTotal(lines); const paid = tabPaidAmount(lines, paidPartial); const unpaid = tabRemainingAmount(lines, paidPartial);
 const currentTabChannel = tabChannel(lines, deliverooIds, justeatIds);
 const effectiveChannel: CashChannel = currentTabChannel !== 'shop' ? currentTabChannel : channel;
 const effectiveDelivery = effectiveChannel !== 'shop';
 const isJustEatTab = effectiveChannel === 'justeat';
const hasTabDiscount = isJustEatTab || (isTotemTab && discountType !== 'none');
const pricing = hasTabDiscount ? computeCashTotals(subtotal, discountType, discountValue, isJustEatTab ? fee : 0) : { subtotal, discount: 0, fee: 0, total: subtotal };
const unpaidPricing = hasTabDiscount ? computeCashTotals(unpaid, discountType, discountValue, isJustEatTab ? fee : 0) : { subtotal: unpaid, discount: 0, fee: 0, total: unpaid };
 const total = pricing.total;
const payButtonAmount = hasTabDiscount ? unpaidPricing.total : unpaid;
 const update = (next: CashLine[]) => { setLines(next.some(l => !l.adjust) ? next : []); setDirty(true); setMessage(''); };
 /* Conti delivery: prezzo battuto sul singolo piatto e voce «Aggiustamento» in più o in meno. */
 const isDeliveryLine = (l: CashLine) => deliverooIds.includes(l.productId) || justeatIds.includes(l.productId);
 const setLinePrice = (l: CashLine, price: number) => update(lines.map(row => row.id === l.id ? { ...row, custom: price, price } : row));
 const resetLinePrice = (l: CashLine) => {
   const product = allProducts.find(p => p.id === l.productId);
   if (!product) return;
   const rest = { ...l }; delete rest.custom;
   try { const priced = customizeCashLine(rest, product, [], allProducts, menu.ingredients); update(lines.map(row => row.id === l.id ? priced : row)); }
   catch { setMessage('Prezzo di listino non disponibile per questa voce.'); }
 };
 const adjustLine = lines.find(l => l.adjust && !l.paid);
 const adjustSign = adjustLine ? (adjustLine.price < 0 ? -1 : 1) : adjustMinus ? -1 : 1;
 const adjustAmount = adjustLine ? Math.abs(adjustLine.price) : 0;
 const setAdjust = (sign: number, amount: number) => {
   setAdjustMinus(sign < 0);
   if (!adjustLine && !(amount > 0)) return;
   const rest = lines.filter(l => !(l.adjust && !l.paid));
   if (sign < 0 && amount > 0 && amount >= cashTotal(rest.filter(l => !l.paid))) { setMessage('L’aggiustamento non può azzerare il conto: scrivi un importo più basso.'); return; }
   update(amount > 0 ? [...rest, { id: adjustLine?.id ?? crypto.randomUUID(), productId: '', adjust: true, name: ADJUST_NAME, price: Math.round(sign * amount * 100) / 100, qty: 1, note: '' }] : rest);
 };
 const signedEuro = (n: number) => `${n < 0 ? '−' : '+'} ${euro(Math.abs(n))}`;
 const kitchenPending = Boolean(kitchenSentAt) && cashHasPending(lines);
 const lineGroups = cashLineGroups(lines, Boolean(kitchenSentAt));
 const mergeChoices = data.tabs.filter(t => t.id !== id && t.revision > 0 && (t.discount_type ?? 'none') === 'none' && tabChannel(t.items, deliverooIds, justeatIds) === 'shop');
 const tileColorFor = (p: Product) => channel === 'deliveroo' ? 'var(--delivery-brand)' : channel === 'justeat' ? 'var(--justeat-brand)' : data.colors[p.id] || p.cash_color || defaultCategoryColor(isOffers ? OFFERS_CATEGORY : p.category_id, menu.categories);
 const addProduct = (p: Product) => {
   if (swiped.current) { swiped.current = false; return; }
   if (p.sold_out) return;
   if (isTotemTab && (deliverooIds.includes(p.id) || justeatIds.includes(p.id))) {
     setMessage('Non puoi aggiungere prodotti Deliveroo o Just Eat in un ordine del Totem.');
     return;
   }
   const check = canAddProductToChannel(p.id, lines.filter(l => !l.adjust).map(l => l.productId), deliverooIds, justeatIds);
   if (!check.ok) { setMessage(check.reason); return; }
   setDetail({ product: p, line: null, asMenu: isOffers });
 };
 const defaultJustEatFee = data.channels?.justeatFee ?? JUSTEAT_DEFAULT_FEE;
 const firstCategoryFor = (ch: CashChannel) => ch === 'deliveroo' ? deliverooMenu.categories[0]?.id ?? '' : ch === 'justeat' ? justeatMenu.categories[0]?.id ?? '' : baseMenu.categories[0]?.id ?? '';
 const loadTab = (tab: CashTab | 'new', nextMessage = '', nextChannel: CashChannel = channel) => {
  setOpenAmount(null);
   if (tab === 'new') {
     setId(''); setRevision(0); setLabel(''); setPeople(1); setCustomerNumber(null); setInvoiceClientId(null); setIsTotemTab(false); setKitchenSentAt(null); setKitchenOrderNumber(null); setLines([]);
     setDineOption(deliveryDineOption(nextChannel !== 'shop', 'qui'));
     setDiscountType('none'); setDiscountValue(0); setFee(nextChannel === 'justeat' ? defaultJustEatFee : 0); setPaidPartial(0);
   } else {
     const tabCh = tabChannel(tab.items, deliverooIds, justeatIds);
     setId(tab.id); setRevision(tab.revision); setLabel(tab.label); setPeople(tab.people); setCustomerNumber(tab.customer_number); setInvoiceClientId(tab.invoice_client_id ?? null); setIsTotemTab(cashIsTotemTab(tab)); setKitchenSentAt(tab.kitchen_sent_at ?? null); setKitchenOrderNumber(tab.kitchen_order_number ?? null); setLines(tab.items);
     setDineOption(deliveryDineOption(tabCh !== 'shop', tab.dine_option));
     setDiscountType(tab.discount_type ?? 'none'); setDiscountValue(Number(tab.discount_value ?? 0));
     setFee(tabCh === 'justeat' ? Number(tab.fee ?? defaultJustEatFee) : 0);
     setPaidPartial(Number(tab.paid_partial ?? 0));
     setChannel(tabCh); setCategory(firstCategoryFor(tabCh));
   }
   setDirty(false); setOpenTabs(false); setPayScreen(false); setMessage(nextMessage);
 };
 const save = async (savedText = 'Conto salvato'): Promise<boolean> => {
   if (savingRef.current) return savingRef.current;
   const current = draftRef.current;
   if (!current.lines.length) return false;
   const newId = current.id || crypto.randomUUID();
   draftRef.current = { ...current, id: newId };
   setId(newId); setBusy(true); setMessage('');
   const run = (async () => {
     try {
       const result = await saveTab({ data: { id: newId, revision: current.revision, label: current.label, people: current.people, invoiceClientId: current.invoiceClientId, dineOption: current.dineOption, items: current.lines, discountType: current.discountType, discountValue: current.discountValue, fee: current.fee } });
       draftRef.current = { ...draftRef.current, revision: result.revision, label: result.label, dirty: false };
       setRevision(result.revision); setLabel(result.label); setCustomerNumber(result.customerNumber); setDirty(false); setMessage(savedText);
       qc.setQueryData(cashQueryOptions.queryKey, await refresh());
       return true;
     } catch (error) {
       setMessage(error instanceof Error ? error.message : 'Conto non salvato');
       return false;
     } finally { savingRef.current = null; setBusy(false); }
   })();
   savingRef.current = run;
   return run;
 };
 const ensureSavedBeforeLeave = async (): Promise<'saved' | 'skipped' | 'failed'> => {
   const action = cashLeaveAction({ dirty: draftRef.current.dirty, revision: draftRef.current.revision, linesCount: draftRef.current.lines.length });
   if (action === 'skip') return 'skipped';
   if (action === 'block_empty') { setMessage('Conto svuotato: aggiungi un prodotto oppure archivia il conto.'); return 'failed'; }
   return (await save('Conto salvato automaticamente')) ? 'saved' : 'failed';
 };
 const requestTab = async (tab: CashTab | 'new') => {
   const res = await ensureSavedBeforeLeave();
   if (res === 'failed') return;
   loadTab(tab, res === 'saved' ? 'Conto salvato automaticamente' : '');
 };
 const selectOpenTab = async (tab: CashTab) => {
   if (cashIsTotemTab(tab) && tab.revision === 0) {
     const res = await ensureSavedBeforeLeave();
     if (res === 'failed') return;
     setBusy(true); setMessage('');
     try {
       const opened = await openTotem({ data: { orderId: tab.id } });
       qc.setQueryData(cashQueryOptions.queryKey, await refresh());
       loadTab(opened, `Ordine Totem ${formatOrderNumber(opened.customer_number)} aperto`);
     } catch (error) {
       setOpenTabs(false);
       setMessage(error instanceof Error ? error.message : 'Impossibile aprire l’ordine del Totem.');
     } finally {
       setBusy(false);
     }
     return;
   }
   setOpenTabs(false);
   void requestTab(tab);
 };
 const awaitingCount = cashAwaitingCount(data.tabs, id);
 const openTabsList = async () => {
   const res = await ensureSavedBeforeLeave();
   if (res === 'failed') return;
   setOpenTabs(true);
 };
 const autoSaveRef = useRef(() => {});
 autoSaveRef.current = () => {
   if (cashLeaveAction({ dirty: draftRef.current.dirty, revision: draftRef.current.revision, linesCount: draftRef.current.lines.length }) === 'save') {
     void save('Conto salvato automaticamente');
   }
 };
 useEffect(() => {
   const onVisibility = () => { if (document.visibilityState === 'hidden') autoSaveRef.current(); };
   const onPageHide = () => autoSaveRef.current();
   document.addEventListener('visibilitychange', onVisibility);
   window.addEventListener('pagehide', onPageHide);
   return () => { document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('pagehide', onPageHide); };
 }, []);
 useBlocker({ shouldBlockFn: async () => (await ensureSavedBeforeLeave()) === 'failed', enableBeforeUnload: false });
 const openPayScreen = async () => {
   if (busy || !lines.length) return;
   if (dirty || revision === 0) {
     const ok = await save('');
     if (!ok) return;
   }
   setMessage('');
   setPayScreen(true);
 };
 const returnToShopMainMenu = (nextMessage = '') => {
   setChannel('shop');
   setCategory(firstCategoryFor('shop'));
   setSearch('');
   setPage(0);
   loadTab('new', nextMessage, 'shop');
 };
 const payDeliveryDirect = async () => {
   if (busy || !lines.length || (effectiveChannel !== 'deliveroo' && effectiveChannel !== 'justeat')) return;
   if (dirty || revision === 0) {
     const ok = await save('');
     if (!ok) return;
   }
   await submitPayment(cashDirectDeliveryPayload(effectiveChannel, { discountType, discountValue, fee }, draftRef.current.lines));
 };
 const printKitchenOrder = async (ticket: { id: string; order_number: number; dine_option: string; total: number; created_at: string; items: unknown[] }) => {
   const kitchenPrinter = resolvePrinters(banner as Record<string, unknown> | undefined, loadPrinter()).kitchen;
   if (!kitchenPrinter.auto || !kitchenPrinter.ip) return;
   try {
     await printTicket(kitchenPrinter, { ...ticket, status: 'preparing', items: ticket.items as unknown as CartItem[] }, baseMenu);
   } catch {
     /* La comanda è già arrivata sullo schermo Cucina; un errore di stampa non annulla l'invio. */
   }
 };
 const sendToKitchenNow = async () => {
   if (busy || !lines.length) return;
   if (dirty || revision === 0) {
     const ok = await save('');
     if (!ok) return;
   }
   setBusy(true); setMessage('');
   try {
     const res = await sendKitchen({ data: { id: draftRef.current.id, revision: draftRef.current.revision } });
     draftRef.current = { ...draftRef.current, revision: res.revision, dirty: false };
     setRevision(res.revision);
     setLines(res.lines);
     setKitchenSentAt(res.kitchenSentAt);
     if (!res.addition) setKitchenOrderNumber(res.orderNumber);
     setDirty(false);
     const num = formatOrderNumber(res.orderNumber);
     setMessage(res.addition ? `Aggiunta #${num} inviata in Cucina: resta su questo conto` : res.updated ? `Comanda #${num} aggiornata in Cucina` : `Comanda #${num} inviata in Cucina (Paga dopo)`);
     qc.setQueryData(cashQueryOptions.queryKey, await refresh());
     void printKitchenOrder({ id: res.orderId, order_number: res.orderNumber, dine_option: res.dineOption, total: res.total, created_at: res.createdAt, items: res.items });
   } catch (error) {
     setMessage(error instanceof Error ? error.message : 'Invio in Cucina non riuscito.');
   } finally {
     setBusy(false);
   }
 };
 const mergeInto = async (target: CashTab) => {
   if (busy) return;
   setBusy(true); setMergeError('');
   try {
     const res = await mergeTabs({ data: { sourceId: draftRef.current.id, sourceRevision: draftRef.current.revision, targetId: target.id, targetRevision: target.revision } });
     qc.setQueryData(cashQueryOptions.queryKey, await refresh());
     setMergeOpen(false); setMergeTarget(null);
     loadTab(res.tab, `${res.moved === 1 ? '1 voce' : `${res.moved} voci`} di «${res.from}» ${res.moved === 1 ? 'unita' : 'unite'} a questo conto`);
   } catch (error) {
     setMergeError(error instanceof Error ? error.message : 'Unione dei conti non riuscita.');
   } finally {
     setBusy(false);
   }
 };
 const submitPayment = async (payload: CashPaySubmit) => {
   await executePayment(draftRef.current.id, draftRef.current.revision, payload, lines, total, draftRef.current.label, customerNumber);
 };
/* Emissione fiscale dopo un incasso già registrato: un errore della stampante non annulla mai il pagamento, resta da riprovare. */
const emitAfterSettlement = async (order: FiscalOrderInput, method: FiscalMethod, reference: string, paymentId?: string, paymentKind: 'payment' | 'table' = 'payment'): Promise<{ attempted: boolean; ok: boolean; error: string }> => {
  if (typeof window === 'undefined' || !(order.total > 0)) return { attempted: false, ok: false, error: '' };
  const fiscalCfg = readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)));
  if (!fiscalCfg.auto || !fiscalCfg.ip) return { attempted: false, ok: false, error: '' };
  const attempt = await emitFiscalReceiptSafe(fiscalCfg, order, method, window.location.protocol === 'https:', reference);
  if (paymentId) {
    void markFiscal({ data: { paymentId, kind: paymentKind, status: attempt.ok ? 'emitted' : 'failed', ...(attempt.ok ? { document: fiscalDocumentLabel(attempt.reply) } : {}) } }).catch(() => undefined);
  }
  if (attempt.ok) {
    setPendingFiscal(null);
    // Il cassetto si apre solo con lo scontrino in contanti; se non scatta l'incasso e lo scontrino restano validi.
    if (drawerOpensFor(method, fiscalCfg)) void sendFiscalDrawer(fiscalCfg, window.location.protocol === 'https:').catch(() => undefined);
    return { attempted: true, ok: true, error: '' };
  }
  setPendingFiscal(paymentId ? { ...attempt.pending, paymentId, paymentKind } : attempt.pending);
  return { attempted: true, ok: false, error: attempt.pending.error };
};
 const executePayment = async (
   targetId: string,
   targetRevision: number,
   payload: CashPaySubmit,
   targetLines: CashLine[],
   targetTotal: number,
   targetLabel: string,
   targetCustomerNumber: number | null,
   extraPrefix = '',
   sumupPos?: { txCode?: string; foreignTxId?: string; expectedAmount?: number },
 ): Promise<boolean> => {
   if (busy || !targetRevision || !targetLines.length) return false;
   setBusy(true); setMessage('');
   try {
     const result = await payTab({
       data: {
         id: targetId,
         revision: targetRevision,
         method: payload.method,
         ...(payload.myposConfirmed ? { myposConfirmed: true } : {}),
         splitMode: payload.splitMode,
         selections: payload.selections,
         romanaPeople: payload.romanaPeople,
         romanaShares: payload.romanaShares,
         discountType: payload.discountType,
         discountValue: payload.discountValue,
         fee: payload.fee,
         note: payload.note,
         ...(sumupPos ? { sumupPos } : {}),
       },
     });
     setRevision(result.revision);
     setLines(result.items.length ? result.items : targetLines);
     setPaidPartial(result.paidPartial);
     setSentToKitchen(Boolean(result.sentToKitchen));
     setAlreadyInKitchen(Boolean(result.alreadyInKitchen));
     setReceiptOrderNumber(result.kitchenOrderNumber ?? kitchenOrderNumber);
     draftRef.current = { ...draftRef.current, revision: result.revision, dirty: false };
     if (result.kitchenOrderNumber != null) setKitchenOrderNumber(result.kitchenOrderNumber);
     const statusParts: string[] = [];
     if (extraPrefix) statusParts.push(extraPrefix);
     if (result.sentToKitchen) {
       setKitchenSentAt(result.createdAt);
       statusParts.push(result.kitchenOrderNumber != null ? `Ordine #${formatOrderNumber(result.kitchenOrderNumber)} pagato e inviato in Cucina` : 'Ordine pagato e inviato in Cucina');
       if (result.kitchenTicket) void printKitchenOrder(result.kitchenTicket);
     } else if (result.alreadyInKitchen) {
       statusParts.push('Conto saldato (comanda già in Cucina)');
     }
     const baseRef = cashReference(targetLabel, targetCustomerNumber ?? data.nextNumber);
     const fiscal = await emitAfterSettlement(
       { items: fiscalLineItems(result.lines), total: result.amount },
       fiscalMethodFor(result.method),
       baseRef,
       result.paymentId,
     );
     const emittedFiscal = fiscal.ok;
     if (fiscal.ok) statusParts.push('Scontrino fiscale emesso');
     else if (fiscal.attempted) statusParts.push(`⚠ Scontrino fiscale non emesso: ${fiscal.error} (pagamento registrato: puoi emetterlo dopo da Back Office → Ordini chiusi)`);
     setFiscalEmitted(emittedFiscal);
     const nextStatus = statusParts.join(' · ');
     // La conferma RT basta: niente finestra da chiudere dopo l'emissione automatica.
     // Conserva la ricevuta manuale quando il fiscale è spento o non è riuscito.
     setReceipt(emittedFiscal ? null : {
       reference: result.note ? `${baseRef} · ${result.note}` : baseRef,
       method: result.method,
       amount: result.amount,
       subtotal: result.subtotal,
       discount: result.discount,
       fee: result.fee,
       remaining: result.remaining,
       total: targetTotal,
       created_at: result.createdAt,
       lines: result.lines.map(row => ({
         name: row.free ? `${row.name} (OMAGGIO)` : row.name,
         qty: row.qty,
         price: row.price,
         notes: cashLineNotes(row),
       })),
     });
     if (result.remaining <= 0) {
       try {
         await archive({ data: { id: targetId, revision: result.revision } });
       } catch {
         /* Il pagamento è già registrato; se la chiusura automatica fallisce resta chiudibile dagli Ordini aperti. */
       }
       returnToShopMainMenu(nextStatus);
     } else if (nextStatus) {
       setMessage(nextStatus);
     }
     qc.setQueryData(cashQueryOptions.queryKey, await refresh());
     return true;
   } catch (error) { setMessage(error instanceof Error ? error.message : 'Pagamento non registrato'); return false; }
   finally { setBusy(false); }
 };
 const launchSumupAir = (payload: CashPaySubmit, amount: number) => {
   if (!isSumupAirReady(sumupCfg) || !draftRef.current.id || !draftRef.current.revision) return;
   const foreignTxId = crypto.randomUUID();
   const refText = cashReference(draftRef.current.label, customerNumber ?? data.nextNumber);
   const pending: PendingSumupAirTx = {
     foreignTxId,
     tabId: draftRef.current.id,
     revision: draftRef.current.revision,
     reference: refText,
     amount,
     splitMode: payload.splitMode,
     selections: payload.selections,
     romanaPeople: payload.romanaPeople,
     romanaShares: payload.romanaShares,
     discountType: payload.discountType,
     discountValue: payload.discountValue,
     fee: payload.fee,
     note: payload.note,
     startedAt: Date.now(),
   };
   savePendingSumupAirTx(pending);
   setPendingPosTx(pending);
   setPosError('');
   const launchUrl = buildSumupAirLaunchUrl({
     amount,
     title: `${name || 'Cassa'} · ${refText}`,
     foreignTxId,
     affiliateKey: sumupCfg.affiliateKey,
     appId: sumupCfg.appId,
     returnUrlBase: window.location.href,
   });
   window.location.href = launchUrl;
 };
 /* Pagamento sul Solo: l'incasso si registra solo quando SumUp conferma la transazione; fino ad allora si può annullare. */
 const cancelSoloPayment = () => {
   const run = soloRun.current;
   if (!run || run.cancelled) return;
   run.cancelled = true;
   setSoloTx(tx => tx && tx.phase !== 'recording' ? { ...tx, phase: 'cancelling' } : tx);
   if (run.clientTxId) void cancelSolo().catch(() => undefined);
 };
 const launchSolo = async (payload: CashPaySubmit, amount: number) => {
   const tabId = draftRef.current.id; const tabRevision = draftRef.current.revision;
   if (soloRun.current || !tabId || !tabRevision) return;
   const refText = cashReference(draftRef.current.label, customerNumber ?? data.nextNumber);
   const run = { cancelled: false, clientTxId: '' };
   soloRun.current = run;
   setPosError(''); setMessage('');
   setSoloTx({ phase: 'starting', amount, reference: refText });
   try {
     const started = await startSolo({ data: { amount, description: `${name || 'Cassa'} · ${refText}` } });
     if (!started.ok) { setPosError(started.error); return; }
     run.clientTxId = started.clientTxId;
     const pending: PendingSumupAirTx = {
       foreignTxId: started.clientTxId, tabId, revision: tabRevision, reference: refText, amount,
       splitMode: payload.splitMode, selections: payload.selections, romanaPeople: payload.romanaPeople, romanaShares: payload.romanaShares,
       discountType: payload.discountType, discountValue: payload.discountValue, fee: payload.fee, note: payload.note, startedAt: Date.now(), solo: true,
     };
     savePendingSumupAirTx(pending);
     if (run.cancelled) void cancelSolo().catch(() => undefined);
     else setSoloTx(tx => tx && { ...tx, phase: 'waiting' });
     let idleSeen = 0;
     for (;;) {
       await new Promise(resolve => window.setTimeout(resolve, SOLO_POLL_MS));
       let poll: SoloPoll;
       try { poll = await pollSolo({ data: { clientTxId: run.clientTxId } }); } catch { poll = { tx: 'unknown', txCode: null, amount: null, readerIdle: null }; }
       const step = soloStep({ cancelled: run.cancelled, idleSeen, elapsedMs: Date.now() - pending.startedAt }, poll);
       idleSeen = step.idleSeen;
       if (step.outcome === 'wait') continue;
       if (step.outcome === 'paid') {
         setSoloTx(tx => tx && { ...tx, phase: 'recording' });
         const txCode = poll.txCode;
         const withCode: PendingSumupAirTx = { ...pending, ...(txCode ? { txCode } : {}) };
         savePendingSumupAirTx(withCode);
         const ok = await executePayment(
           tabId, tabRevision,
           { ...payload, method: 'carta', note: [payload.note, txCode ? `SumUp ${txCode}` : 'SumUp Solo'].filter(Boolean).join(' · ') },
           lines, total, draftRef.current.label, customerNumber,
           run.cancelled ? 'Annullo arrivato tardi: la carta era già stata addebitata, incasso registrato con Carta' : txCode ? `Pagamento SumUp approvato (cod. ${txCode})` : 'Pagamento SumUp approvato',
           { ...(txCode ? { txCode } : {}), expectedAmount: amount },
         );
         if (ok) clearPendingSumupAirTx(); else setPendingPosTx(withCode);
       } else if (step.outcome === 'cancelled') {
         clearPendingSumupAirTx();
         setSoloCancelTick(t => t + 1);
         setMessage('Pagamento con carta annullato: nessun addebito e nessuno scontrino. Ora puoi incassare in contanti.');
       } else if (step.outcome === 'failed') {
         clearPendingSumupAirTx();
         setPosError('Pagamento con carta non riuscito o annullato sul POS.');
       } else {
         setPendingPosTx(pending);
         setPosError('Il POS non ha dato un esito entro 5 minuti. Guarda sul Solo: se il pagamento è riuscito usa «Segna già incassato» in Cassa.');
       }
       return;
     }
   } catch {
     setPosError('POS non raggiungibile in questo momento. Guarda sul Solo se il pagamento è partito prima di riprovare.');
   } finally {
     soloRun.current = null;
     setSoloTx(null);
   }
 };
 const completePendingPosTx = async (pending: PendingSumupAirTx, txCodeArg: string | null) => {
   let txCode = txCodeArg ?? pending.txCode ?? null;
   if (pending.solo && !txCode) {
     // Solo: l'esito si rilegge da SumUp, mai sulla parola.
     const poll = await pollSolo({ data: { clientTxId: pending.foreignTxId } }).catch(() => null);
     if (poll?.tx !== 'paid' || !poll.txCode) { setMessage('Su SumUp questo pagamento non risulta riuscito: incassa di nuovo oppure premi «Annulla attesa».'); return; }
     txCode = poll.txCode;
   }
   const tab = data.tabs.find(t => t.id === pending.tabId);
   if (!tab) {
     clearPendingSumupAirTx();
     setPendingPosTx(null);
     setMessage('Pagamento SumUp approvato, ma il conto risulta già chiuso o non trovato.');
     return;
   }
   loadTab(tab, '');
   const noteParts = [pending.note, txCode ? `SumUp ${txCode}` : pending.solo ? 'SumUp Solo' : 'SumUp Air'].filter(Boolean);
   const targetTotal = cashTotal(tab.items);
   const ok = await executePayment(
     tab.id,
     tab.revision,
     {
       method: 'carta',
       splitMode: pending.splitMode,
       selections: pending.selections,
       romanaPeople: pending.romanaPeople,
       romanaShares: pending.romanaShares,
       discountType: pending.discountType,
       discountValue: pending.discountValue,
       fee: pending.fee,
       note: noteParts.join(' · '),
     },
     tab.items,
     targetTotal,
     tab.label,
     tab.customer_number,
     txCode ? `Pagamento SumUp approvato (cod. ${txCode})` : 'Pagamento SumUp approvato',
     {
       ...(txCode ? { txCode } : {}),
       ...(pending.solo ? {} : { foreignTxId: pending.foreignTxId }),
       expectedAmount: pending.amount,
     },
   );
   if (ok) {
     clearPendingSumupAirTx();
     setPendingPosTx(null);
   }
 };
 useEffect(() => {
   setSumupCfg(loadSumupAirConfig());
   void soloReadyFn().then(r => setSoloReady(r.ready)).catch(() => undefined);
   const pending = loadPendingSumupAirTx();
   const cb = parseSumupAirCallback(window.location.search);
   if (cb && !callbackHandledRef.current) {
     callbackHandledRef.current = true;
     window.history.replaceState({}, '', window.location.pathname);
     if (pending && (!cb.foreignTxId || cb.foreignTxId === pending.foreignTxId)) {
       if (cb.status === 'success') {
         void completePendingPosTx(pending, cb.txCode);
       } else {
         clearPendingSumupAirTx();
         setPendingPosTx(null);
         const tab = data.tabs.find(t => t.id === pending.tabId);
         if (tab) {
           loadTab(tab, '');
           setPayScreen(true);
         }
         setPosError(`Pagamento con carta non riuscito: ${cb.message}`);
       }
       return;
     }
     if (cb.status === 'failed') {
       setPosError(`Pagamento con carta non riuscito: ${cb.message}`);
     }
   } else if (pending) {
     setPendingPosTx(pending);
   }
 }, []);
 const print = async () => {
   if (!receipt) return;
   setPrinting(true); setMessage('');
   try {
     const shared = resolvePrinters(banner as Record<string, unknown> | undefined, loadPrinter()).totem;
     await printCashReceipt(shared.ip ? shared : loadPrinter(), receipt, { title: name, logoUrl: company?.logo });
     if (receipt.remaining <= 0) setReceipt(null);
     setMessage('Scontrino stampato');
   } catch { setMessage('Stampante non raggiungibile: controlla l’indirizzo in Back Office → Stampanti & Fiscale.'); }
   finally { setPrinting(false); }
 };
 const closeSalaTabHandler = async (tab: OpenTab, method: 'cash' | 'card') => {
   if (busy) return;
   setBusy(true);
   setSalaNotice('');
   try {
     await closeSala({ data: { tabId: tab.id, method } });
     await qc.invalidateQueries({ queryKey: ['sala'] });
     const tableLabel = /^\d+$/.test(tab.label) ? `Tavolo ${tab.label}` : tab.label;
     const notes = [`${tableLabel} incassato (${method === 'cash' ? 'Contanti' : 'Carta'})`];
     const fiscal = await emitAfterSettlement(
       {
         items: [
           ...tab.orders.flatMap(o => o.items).map(i => ({ name: i.name, price: i.price, qty: i.qty })),
           ...(tab.covers > 0 && tab.cover_price > 0 ? [{ name: 'Coperto', price: tab.cover_price, qty: tab.covers }] : []),
         ],
         total: tab.total,
       },
       method,
       tableLabel,
       tab.id,
       'table',
     );
     if (fiscal.ok) notes.push('Scontrino fiscale emesso');
     else if (fiscal.attempted) notes.push(`⚠ Scontrino fiscale non emesso: ${fiscal.error} (tavolo comunque chiuso: puoi emetterlo dopo da Back Office → Ordini chiusi)`);
     setSalaNotice(notes.join(' · '));
   } catch (err) {
     setSalaNotice(err instanceof Error ? err.message : 'Chiusura tavolo non riuscita.');
   } finally {
     setBusy(false);
   }
 };
const openDrawerNow = async () => {
  if (typeof window === 'undefined') return;
  const fiscalCfg = readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)));
  setSettings(false);
  if (!fiscalCfg.ip.trim()) { setMessage('Cassetto non collegato: imposta l’indirizzo del registratore in Back Office → Stampanti & Fiscale.'); return; }
  try {
    await sendFiscalDrawer({ ...fiscalCfg, ip: fiscalCfg.ip.trim() }, window.location.protocol === 'https:');
    setMessage('Cassetto aperto');
  } catch (e) {
    setMessage(`Cassetto non aperto: ${e instanceof Error ? e.message : 'il registratore non ha risposto.'}`);
  }
};
const handleRetryFiscal = async (confirmedNotPrinted = false) => {
  if (!pendingFiscal || retryingFiscal || typeof window === 'undefined') return;
  const fiscalCfg = readFiscalConfig(localStorage.getItem(fiscalConfigKey(window.location.pathname)));
  if (!fiscalCfg.auto || !fiscalCfg.ip) {
    setMessage('Stampa fiscale non attiva nelle impostazioni del dispositivo.');
    return;
  }
  setRetryingFiscal(true);
  try {
    const res = await verifyAndRetryFiscalReceipt(fiscalCfg, pendingFiscal, window.location.protocol === 'https:', { confirmedNotPrinted });
    if (res.outcome === 'emitted' || res.outcome === 'already_emitted') {
      if (pendingFiscal.paymentId) void markFiscal({ data: { paymentId: pendingFiscal.paymentId, kind: pendingFiscal.paymentKind ?? 'payment', status: 'emitted', ...(res.outcome === 'emitted' ? { document: fiscalDocumentLabel(res.reply) } : { document: `doc. ${res.receiptNumber}` }) } }).catch(() => undefined);
      setPendingFiscal(null);
      setFiscalEmitted(true);
      setMessage(res.message);
      if (openTabs) setSalaNotice(res.message);
    } else if (res.outcome === 'manual_check_required') {
      setPendingFiscal({ ...pendingFiscal, needsManualConfirm: true, error: res.message });
    } else if (res.outcome === 'still_busy') {
      setPendingFiscal({ ...pendingFiscal, error: res.message });
    } else {
      setPendingFiscal(res.pending);
    }
  } finally {
    setRetryingFiscal(false);
  }
};
const fiscalBanner = pendingFiscal ? (
  <FiscalRetryBanner
    pending={pendingFiscal}
    busy={retryingFiscal}
    onVerifyRetry={() => void handleRetryFiscal(false)}
    onConfirmAlreadyPrinted={() => {
      if (pendingFiscal.paymentId) void markFiscal({ data: { paymentId: pendingFiscal.paymentId, kind: pendingFiscal.paymentKind ?? 'payment', status: 'emitted' } }).catch(() => undefined);
      setPendingFiscal(null);
      setFiscalEmitted(true);
      setMessage('Scontrino fiscale confermato come già emesso (nessun duplicato inviato).');
      if (openTabs) setSalaNotice('Scontrino fiscale confermato come già emesso.');
    }}
    onForceEmit={() => void handleRetryFiscal(true)}
    onDismiss={() => setPendingFiscal(null)}
  />
) : null;
 const reprintReceipt = async (item: CashReceipt) => {
   try {
     const shared = resolvePrinters(banner as Record<string, unknown> | undefined, loadPrinter()).totem;
     await printCashReceipt(shared.ip ? shared : loadPrinter(), item, { title: name, logoUrl: company?.logo });
     setMessage('Scontrino ristampato');
   } catch { setMessage('Stampante non raggiungibile: controlla l’indirizzo in Back Office → Stampanti & Fiscale.'); }
 };
 if (openTabs) {
  return <CashOpenTabs tabs={data.tabs} products={allProducts} salaTabs={salaTabs} onCloseSalaTab={closeSalaTabHandler} salaNotice={salaNotice} fiscalBanner={fiscalBanner} busy={busy} onClose={() => { setSalaNotice(''); setOpenTabs(false); }} onSelect={tab => void selectOpenTab(tab)}/>;
 }
 const receiptModal = receipt && <div className="cash-modal-backdrop"><section role="dialog" aria-modal="true" aria-label="Scontrino di banco" className="cash-modal bg-card">
   <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Scontrino di banco</h2><Button variant="ghost" size="icon" aria-label="Chiudi scontrino" onClick={() => setReceipt(null)}><X/></Button></div>
   <p className="mt-2 text-muted-foreground">{receipt.reference} · {new Date(receipt.created_at).toLocaleString('it-IT', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' })}</p>
   <div className="cash-receipt-lines">{receipt.lines.map((l,i) => <div key={i} className="cash-receipt-line"><span>{l.qty} × {l.name}</span><strong>{euro(l.price*l.qty)}</strong></div>)}</div>
   {(Number(receipt.discount ?? 0) > 0 || Number(receipt.fee ?? 0) > 0) && <div className="cash-justeat-breakdown mb-3">
     {Number(receipt.discount ?? 0) > 0 && <div><span>Sconto</span><span>−{euro(Number(receipt.discount))}</span></div>}
     {Number(receipt.fee ?? 0) > 0 && <div><span>Commissione Just Eat</span><span>+{euro(Number(receipt.fee))}</span></div>}
   </div>}
   <div className="cash-receipt-total"><span>Pagato con {cashMethodLabel(receipt.method)}</span><strong>{euro(receipt.amount)}</strong></div>
   {receipt.remaining > 0 ? <p className="text-sm font-semibold text-primary">Residuo da pagare: {euro(receipt.remaining)}</p> : <p className="text-sm font-semibold text-primary">{sentToKitchen ? `Conto saldato · Comanda${receiptOrderNumber != null ? ` #${formatOrderNumber(receiptOrderNumber)}` : ''} inviata in Cucina` : alreadyInKitchen ? 'Conto saldato · Comanda già in Cucina' : 'Conto completamente saldato'}</p>}
   <p className="mt-2 text-xs text-muted-foreground">{fiscalEmitted ? 'Scontrino fiscale emesso sul registratore RT.' : 'Documento non fiscale.'}</p>
  {fiscalBanner}
   {printing && <p className="text-sm">Stampa in corso…</p>}
   {message && <p role="status" className="mt-2 text-sm">{message}</p>}
   <div className="mt-4 flex flex-wrap gap-3">
     <Button variant="outline" disabled={printing} onClick={() => setReceipt(null)}>{receipt.remaining > 0 ? 'Prossimo commensale' : 'Torna al locale'}</Button>
     <Button disabled={printing} onClick={() => void print()}><Printer size={18}/>Stampa scontrino</Button>
   </div>
 </section></div>;
 if (payScreen) {
   return <>
     <CashPaymentScreen
       reference={cashReference(label, customerNumber ?? data.nextNumber)}
       channel={effectiveChannel}
       people={people}
       lines={lines}
       paidPartial={paidPartial}
      initialDiscountType={hasTabDiscount ? discountType : 'none'}
      initialDiscountValue={hasTabDiscount ? discountValue : 0}
       initialFee={isJustEatTab ? fee : 0}
       busy={busy}
       message={message}
       sumupAirReady={isSumupAirReady(sumupCfg)}
       posError={posError}
       onClearPosError={() => setPosError('')}
       onLaunchSumupAir={launchSumupAir}
       soloReady={soloReady}
       soloTx={soloTx}
       soloCancelTick={soloCancelTick}
       onLaunchSolo={(payload, amount) => void launchSolo(payload, amount)}
       onCancelSolo={cancelSoloPayment}
       onBack={() => setPayScreen(false)}
       onSubmit={submitPayment}
     />
     {receiptModal}
   </>;
 }
 const switchChannel = async (next: CashChannel) => {
   const res = await ensureSavedBeforeLeave();
   if (res === 'failed') return;
  loadTab('new', '', next); setChannel(next); setCategory(firstCategoryFor(next)); setSearch(''); setPage(0);
 };
 const invoiceAction = data.channels.invoicesEnabled && !effectiveDelivery && lines.length > 0 && <Button variant="outline" className="cash-invoice-main" disabled={busy} onClick={async () => {
   if ((dirty || revision === 0) && !(await save())) return;
   sessionStorage.setItem(INVOICE_SEED_KEY, JSON.stringify({ ...cashInvoiceSeed(lines, total, cashReference(label, customerNumber ?? data.nextNumber)), invoiceClientId, venue: browserSlug() }));
   await navigate({ to: '/fatture' });
 }}><FileText size={22}/><span>Fattura</span><span className="cash-kitchen-sub">Prepara bozza</span></Button>;
 return <div className={`cash-bank bg-background text-foreground${channel === 'deliveroo' ? ' cash-deliveroo' : channel === 'justeat' ? ' cash-justeat' : ''}`}>
  <header className="cash-header border-b bg-card">
    <div className="flex min-w-0 items-center gap-3"><Button variant="outline" size="icon" aria-label="Back Office e impostazioni" title="Back Office e impostazioni" className="cash-icon" onClick={() => setSettings(!settings)}><Settings size={20}/></Button><span className="cash-brand-icon">{channel === 'deliveroo' ? <DeliverooIcon size={24}/> : channel === 'justeat' ? <JustEatIcon size={24}/> : <Store size={24}/>}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h1 className="cash-brand-name">{name || 'Cassa'}</h1>{demoMode === false && <span role="status" className="inline-flex items-center gap-1.5 text-xs font-normal text-muted-foreground" title="Emissione automatica degli scontrini fiscali abilitata su questo dispositivo; non è una verifica in tempo reale della stampante."><span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-success"/>Modalità fiscale attiva</span>}</div><p className="text-sm text-muted-foreground">{channel === 'deliveroo' ? 'Deliveroo' : channel === 'justeat' ? 'Just Eat' : 'Cassa'} <span className="ml-2 text-xs">· Incassi e scontrini</span></p></div></div>
    <div className="flex items-center gap-2">
      <Button variant="outline" disabled={busy} onClick={() => void requestTab('new')} className="cash-command cash-command-new"><Plus size={22}/><span>Nuovo cliente</span></Button>
      <Button variant="outline" disabled={busy} onClick={() => void openTabsList()} className="cash-command cash-command-orders"><FolderOpen size={22}/><span>Ordini aperti</span><span className={`cash-count${awaitingCount > 0 ? ' cash-count-alert' : ''}`} {...(awaitingCount > 0 ? { title: `${awaitingCount} in attesa di una decisione` } : {})}>{data.tabs.length + salaTabs.length}</span></Button>
      <CashTotemBell tabs={data.tabs} />
      {([['qui', 'Qui'], ['asporto', 'Asporto']] as const).map(([value, text]) => {
        const selected = effectiveDelivery ? value === 'asporto' : dineOption === value;
        const isAsporto = value === 'asporto';
        return <Button key={value} aria-pressed={selected} disabled={effectiveDelivery} title={effectiveDelivery ? `Solo asporto · ${effectiveChannel === 'justeat' ? 'Just Eat' : 'Deliveroo'}` : text} variant={isAsporto ? 'outline' : selected ? 'default' : 'outline'} className={`cash-command${isAsporto ? ` cash-dine-asporto${selected ? ' cash-dine-asporto-active' : ''}` : ''}`} onClick={() => { setDineOption(value); setDirty(true); }}>{isAsporto ? <ShoppingBag size={22}/> : <Utensils size={22}/>}<span>{text}</span></Button>;
      })}
    </div>
  </header>
  {settings && <div className="cash-settings border-b bg-card">
    <Button asChild><Link to="/back-office"><Building2 size={18}/>Back Office</Link></Button>
    <Button variant="outline" onClick={() => { setSettings(false); setReservationsModal({ open: true }); }}><CalendarDays size={18}/>Prenotazioni</Button>
    <Button variant="outline" onClick={() => void openDrawerNow()}><Banknote size={18}/>Apri cassetto</Button>
    <Button variant="outline" onClick={async () => { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen().catch(() => setMessage('Schermo intero non disponibile')); }}><Maximize size={18}/>Schermo intero</Button>
    <Button variant="destructive" className="cash-settings-close" disabled={busy} onClick={async () => { const res = await ensureSavedBeforeLeave(); if (res !== 'failed') { setSettings(false); setCloseModal(true); } }}><Lock size={18}/>Chiudi cassa</Button>
  </div>}
  {closeModal && <CashCloseModal onClose={() => setCloseModal(false)} />}
  <CashReservationAlert onOpenCalendar={(dateIso) => setReservationsModal({ open: true, ...(dateIso ? { date: dateIso } : {}) })} />
  {demoMode && (
    <div role="status" className="cash-demo-banner">
      <span className="flex items-center gap-2">
        <AlertTriangle size={16} className="shrink-0 text-destructive" />
        Modalità Demo (non fiscale): gli incassi non emettono scontrino fiscale.
      </span>
    </div>
  )}
  {fiscalBanner && <div className="border-b px-4">{fiscalBanner}</div>}
  {pendingPosTx && (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-b bg-primary/10 px-4 py-2.5 text-sm">
      <p className="font-semibold">
        POS SumUp in attesa per <strong>{pendingPosTx.reference}</strong> ({euro(pendingPosTx.amount)}). Se il pagamento è già andato a buon fine sul POS, confermalo qui.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={busy} onClick={() => void completePendingPosTx(pendingPosTx, null)}>Segna già incassato</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => {
          const tab = data.tabs.find(t => t.id === pendingPosTx.tabId);
          if (tab) { loadTab(tab, ''); setPayScreen(true); }
        }}>Riapri incasso</Button>
        <Button size="sm" variant="ghost" onClick={() => { clearPendingSumupAirTx(); setPendingPosTx(null); }}>Annulla attesa</Button>
      </div>
    </div>
  )}
  <div className="cash-workarea">
    <nav aria-label="Categorie" className="cash-categories border-r bg-card">
     <div className={`cash-categories-header ${isDeliveryView ? 'cash-categories-header-delivery' : ''}`}>
     <p className="cash-section-label">{channel === 'deliveroo' ? 'DELIVEROO' : channel === 'justeat' ? 'JUST EAT' : 'CATEGORIE'}</p>
     {isDeliveryView && (
        <Button variant="outline" disabled={busy} className={`cash-category cash-return-shop ${channel === 'justeat' ? 'cash-justeat-entry' : 'cash-delivery-entry'}`} onClick={() => void switchChannel('shop')}>
         <ChevronLeft size={22}/><span>Torna al banco</span>
       </Button>
     )}
     </div>
     <div className="cash-categories-scroll">
    {!isDeliveryView && <Button variant="ghost" aria-pressed={Boolean(openAmount)} className="cash-category cash-open-entry" style={{ '--cat-color': 'var(--foreground)' } as CSSProperties} onClick={() => {
      if (openAmount) { setOpenAmount(null); return; }
      if (currentTabChannel !== 'shop') { setMessage(`Non puoi aggiungere un importo libero in un conto ${currentTabChannel === 'justeat' ? 'Just Eat' : 'Deliveroo'}.`); return; }
      setOpenAmount({ line: null, vat: readLastCashVat(localStorage.getItem(cashVatKey(window.location.pathname))) });
    }}>
      <Calculator size={22}/><span>Importo libero</span>
    </Button>}
    {offerProducts.length > 0 && <Button variant="ghost" aria-pressed={isOffers && !openAmount} className="cash-category" style={{ '--cat-color': defaultCategoryColor(OFFERS_CATEGORY, menu.categories) } as CSSProperties} onClick={() => { setOpenAmount(null); setCategory(OFFERS_CATEGORY); setPage(0); setSearch(''); }}>
      <span aria-hidden="true" className="text-xl leading-none">🍱</span>
      <span>{menu.offersTitle || 'Menu in offerta'}</span><span className="cash-category-count">{offerProducts.length}</span>
    </Button>}
    {menu.categories.map(c => <Button variant="ghost" key={c.id} aria-pressed={category === c.id && !openAmount} className="cash-category" style={{ '--cat-color': channel === 'deliveroo' ? 'var(--delivery-brand)' : channel === 'justeat' ? 'var(--justeat-brand)' : defaultCategoryColor(c.id, menu.categories) } as CSSProperties} onClick={() => { setOpenAmount(null); setCategory(c.id); setPage(0); setSearch(''); }}>
       {c.image ? <img src={c.image} alt="" className="cash-category-image"/> : <Utensils size={22}/>}
       <span>{c.name}</span><span className="cash-category-count">{menu.products.filter(p => p.category_id === c.id).length}</span>
     </Button>)}
    {!isDeliveryView && <>
      {data.channels.deliverooEnabled && <Button variant="outline" disabled={busy} className="cash-category cash-delivery-entry" onClick={() => void switchChannel('deliveroo')}>
        <DeliverooIcon size={24} className="shrink-0"/><span className="cash-delivery-entry-title">Deliveroo</span>
      </Button>}
      {data.channels.justeatEnabled && <Button variant="outline" disabled={busy} className="cash-category cash-justeat-entry" onClick={() => void switchChannel('justeat')}>
        <JustEatIcon size={24} className="shrink-0"/><span className="cash-delivery-entry-title">Just Eat</span>
      </Button>}
    </>}
    </div>
    </nav>
    <main className="cash-catalog">
    {openAmount ? <CashOpenAmount key={openAmount.line?.id ?? 'new'} line={openAmount.line} categories={baseMenu.categories} initialVat={openAmount.vat} onClose={() => setOpenAmount(null)} onConfirm={async (draft, saveAs) => {
   const editing = openAmount.line;
   if (!editing && currentTabChannel !== 'shop') throw new Error('Non puoi aggiungere un importo libero in un conto Deliveroo o Just Eat.');
   localStorage.setItem(cashVatKey(window.location.pathname), String(draft.vat));
   let next: CashLine = { id: editing?.id ?? crypto.randomUUID(), productId: '', open: true, vat: draft.vat, name: draft.name || OPEN_ITEM_NAME, price: draft.price, qty: editing?.qty ?? 1, note: editing?.note ?? '', ...(draft.grams && draft.perKg ? { grams: draft.grams, perKg: draft.perKg } : {}) };
   if (saveAs) {
     const saved = await saveArticle({ data: { name: draft.name, price: draft.price, vat: draft.vat, ...saveAs } });
     await qc.invalidateQueries({ queryKey: menuQueryOptions.queryKey });
     next = { id: next.id, productId: saved.id, vat: draft.vat, name: draft.name, price: draft.price, qty: next.qty, note: next.note };
     setCategory(saved.categoryId); setPage(0); setSearch('');
   }
   update(editing ? lines.map(l => l.id === next.id ? next : l) : [...lines, next]);
   setOpenAmount(null);
   if (saveAs) setMessage(`Articolo «${draft.name}» salvato nel menu`);
 }}/> : <>
    <div className="cash-catalog-heading"><div><p className="cash-section-label">{channel === 'deliveroo' ? 'LISTINO DELIVEROO' : channel === 'justeat' ? 'LISTINO JUST EAT' : 'MENU DEL LOCALE'}</p><h2 className="text-xl font-bold">{isOffers ? (menu.offersTitle || 'Menu in offerta') : activeCat?.name || 'Prodotti'}</h2></div>
      <label className="cash-search"><Search size={18}/><input aria-label="Cerca prodotto" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} placeholder="Cerca prodotto…"/></label>
     </div>
     <div ref={viewport} className="cash-product-viewport" onPointerDown={e => { startX.current = e.clientX; swiped.current = false; }} onPointerUp={e => { const start = startX.current; startX.current = null; if (start !== null && Math.abs(e.clientX - start) > 55) { swiped.current = true; setPage(Math.max(0, Math.min(pages.length - 1, activePage + (e.clientX < start ? 1 : -1)))); } }} onPointerCancel={() => { startX.current = null; }}>
      <div className="cash-product-grid" style={{ '--cash-columns': columns } as CSSProperties} key={`${category}-${activePage}`}>
      {(pages[activePage] ?? []).map(tile => {
       if (tile.kind === 'compose') {
        return <Button variant="outline" key={`compose-${tile.category.id}`} onClick={() => { if (swiped.current) { swiped.current = false; return; } if (currentTabChannel !== 'shop') { setMessage(`Non puoi aggiungere prodotti del locale in un conto ${currentTabChannel === 'justeat' ? 'Just Eat' : 'Deliveroo'}.`); return; } setCompose({ category: tile.category, line: null }); }} className="cash-product cash-product-compose" style={{ '--tile-color': defaultCategoryColor(tile.category.id, menu.categories) } as CSSProperties}>
           <span aria-hidden="true" className="text-2xl leading-none">✨</span>
           <span className="cash-product-name">{customTitleFor(tile.category, 'IT')}</span>
           <span className="cash-product-ingredients">Scegli gli ingredienti dall’archivio</span>
           <span className="cash-product-price">{euro(tile.category.custom_price)}</span>
         </Button>;
       }
       const p = tile.product;
       const displayName = isOffers ? menuName(p.name, p.combo_name) : p.name;
       const includedNames = isOffers ? p.combo_items.map(cid => menu.products.find(x => x.id === cid)?.name).filter(Boolean).join(', ') : '';
       const displayPrice = isOffers ? (p.combo_price ?? p.price) : p.price;
       const pCh = productChannel(p.category_id);
       return <Button variant="outline" key={p.id} disabled={p.sold_out} onClick={() => addProduct(p)} className="cash-product" style={{ '--tile-color': tileColorFor(p) } as CSSProperties}>
        {pCh === 'deliveroo' && <span className="cash-product-deliveroo-mark" aria-hidden="true" title="Deliveroo"><DeliverooIcon size={18}/></span>}
        {pCh === 'justeat' && <span className="cash-product-justeat-mark" aria-hidden="true" title="Just Eat"><JustEatIcon size={18}/></span>}
         {p.image && <img src={p.image} alt="" className="cash-product-image" loading="lazy"/>}
         <span className="cash-product-name">{isOffers ? `🍱 ${displayName}` : displayName}</span>
         <span className="cash-product-ingredients">{isOffers ? ([p.name, includedNames].filter(Boolean).join(' · ') || p.description) : (p.ingredients.join(', ') || p.description)}</span>
         <span className="cash-product-price">{p.sold_out ? (isDeliveryView ? 'Da configurare' : 'Esaurito') : euro(displayPrice)}</span>
       </Button>;
      })}
      </div>
     {!tiles.length && <p className="py-16 text-center text-muted-foreground">Nessun prodotto</p>}
     </div>
     <footer className="cash-pagination">
       <Button variant="outline" size="icon" className="cash-icon" aria-label="Pagina precedente" disabled={activePage === 0} onClick={() => setPage(activePage - 1)}><ChevronLeft size={22}/></Button>
       <div className="flex flex-wrap justify-center gap-2">{pages.map((_, i) => <Button key={i} variant="ghost" aria-label={`Pagina ${i + 1}`} aria-current={activePage === i ? 'page' : undefined} className="cash-dot-target" onClick={() => setPage(i)}><span className={i === activePage ? 'cash-dot active' : 'cash-dot'}/></Button>)}</div>
      <span className="text-sm text-muted-foreground">{tiles.length ? `${activePage + 1} / ${pages.length}` : '0 / 0'}</span>
       <Button variant="outline" size="icon" className="cash-icon" aria-label="Pagina successiva" disabled={activePage >= pages.length - 1} onClick={() => setPage(activePage + 1)}><ChevronRight size={22}/></Button>
     </footer>
    </>}
    </main>
    <aside className="cash-receipt border-l bg-card" aria-label="Conto">
      <div className="cash-receipt-heading"><ReceiptText size={20}/><strong>{revision ? 'Conto aperto' : 'Nuovo conto'}</strong>{isTotemTab && <span className="cash-totem-tag"><Monitor size={14}/>Totem {formatOrderNumber(customerNumber)}</span>}{kitchenSentAt && <span className="cash-kitchen-tag cash-kitchen-sent"><ChefHat size={13}/>In cucina{kitchenOrderNumber != null ? ` #${formatOrderNumber(kitchenOrderNumber)}` : ''}</span>}<span className="cash-receipt-count text-sm text-muted-foreground">{lines.length} prodotti · {lines.reduce((n,l) => n+l.qty,0)} pezzi</span></div>
      <div className="cash-reference-fields"><label><span>Riferimento</span><CashTextField label="Nome del conto" title="Riferimento del conto" className="cash-label-input text-left" shortcuts={REFERENCE_SHORTCUTS} placeholder={cashReference('',customerNumber ?? data.nextNumber)} value={label} maxLength={80} onChange={v => { setLabel(v); setDirty(true); }}/></label><label><span>Persone</span><CashKeypadField label="Numero di persone" className="cash-label-input text-left" decimals={false} min={1} max={999} value={people} onChange={n=>{setPeople(n);setDirty(true);}} onClear={()=>{setPeople(null);setDirty(true);}}/></label></div>
      <CashReceiptScroll accountId={id}>
       {!lines.length && <div className="cash-empty"><ReceiptText size={42}/><p>Conto vuoto</p></div>}
       {lineGroups.map(g => <Fragment key={g.key}>
       {g.title && <div className={`cash-line-group cash-line-group-${g.kind}`}><span aria-hidden="true">{g.kind === 'main' ? '●' : '➕'}</span><strong>{g.title}</strong><span>{euro(cashTotal(g.lines))}</span></div>}
       {g.lines.map(l => <div key={l.id} className={`cash-line border-b${l.paid ? ' cash-line-paid' : ''}${g.kind !== 'main' && g.title ? ' cash-line-appendix' : ''}`}>{l.paid ? <div className="cash-paid-row"><strong className="min-w-0 flex-1">{l.qty} × {l.name}</strong><span className="cash-paid-tag">{l.free ? 'OMAGGIO' : 'PAGATO'}</span><strong className="whitespace-nowrap">{euro(l.price * l.qty)}</strong></div> : l.adjust ? <div className="cash-adjust-line"><strong className="min-w-0 flex-1">{l.name}</strong><strong className="whitespace-nowrap">{signedEuro(l.price)}</strong><Button size="icon" variant="ghost" title="Togli aggiustamento" aria-label="Togli aggiustamento" onClick={() => update(lines.filter(row => row.id !== l.id))}><Trash2 size={16}/></Button></div> : <>
        <Button variant="ghost" className="cash-line-edit" aria-label={`Modifica ${l.name}`} onClick={()=>{
          if (l.open) { setOpenAmount({ line: l, vat: DEFAULT_CASH_VAT }); return; }
          if (l.customCategoryId) {
            const cat = menu.categories.find(c => c.id === l.customCategoryId);
            if (cat) setCompose({ category: cat, line: l });
            else setMessage('Categoria non più presente nel menu.');
            return;
          }
          if (l.totemFixed && !l.productId) {
            setMessage('Voce personalizzata dal Totem: puoi cambiarne la quantità, dissociarla o rimuoverla.');
            return;
          }
          const product=allProducts.find(p=>p.id===l.productId);
          if(product)setDetail({product,line:l,asMenu:Boolean(l.asMenu)});
          else setMessage('Prodotto non più presente nel menu.');
        }}><strong className="min-w-0 flex-1">{l.name}</strong><strong className="whitespace-nowrap">{euro(l.price*l.qty)}</strong></Button>
        {cashLineNotes(l).length>0 && <p className="mt-2 text-sm text-muted-foreground">{cashLineNotes(l).join(' · ')}</p>}
        {kitchenSentAt && cashSentQty(l) > 0 && cashPendingQty(l) > 0 && <p className="cash-line-pending">➕ {cashPendingQty(l)} da inviare in cucina</p>}
        <div className="cash-line-controls">{isDeliveryLine(l) ? <span className="cash-line-price"><span className="text-sm text-muted-foreground">€</span><CashKeypadField label={`Prezzo ${l.name}`} className="cash-keyfield-inline" unit="€" min={0.01} max={9999.99} value={l.price} onChange={v => setLinePrice(l, v)}/>{l.custom !== undefined && <Button variant="ghost" className="cash-price-reset" title="Torna al prezzo di listino" aria-label={`Prezzo di listino ${l.name}`} onClick={() => resetLinePrice(l)}>Listino</Button>}</span> : <span className="text-sm text-muted-foreground">{euro(l.price)}{l.open && l.vat !== undefined ? ` · IVA ${l.vat}%` : ''}</span>}
          <Button size="icon" variant="outline" aria-label={`Riduci ${l.name}`} onClick={() => update(lines.flatMap(row => row.id === l.id ? row.qty > 1 ? [{ ...row, qty: row.qty-1 }] : [] : [row]))}><Minus size={15}/></Button><span className="cash-qty">{l.qty}</span>
          <Button size="icon" variant="outline" disabled={l.qty >= 99} aria-label={`Aumenta ${l.name}`} onClick={() => update(lines.map(row => row.id === l.id ? { ...row, qty: row.qty+1 } : row))}><Plus size={15}/></Button>
          <Button size="icon" variant="ghost" title="Dissocia quantità" aria-label={`Dissocia ${l.name}`} disabled={l.qty < 2} onClick={() => update(splitCashLine(lines,l.id))}><Split size={16}/></Button>
          <Button size="icon" variant="ghost" title="Elimina riga" aria-label={`Elimina ${l.name}`} onClick={() => update(lines.filter(row => row.id !== l.id))}><Trash2 size={16}/></Button>
        </div>
        <CashTextField className="cash-note" label={`Nota ${l.name}`} title={`Nota · ${l.name}`} value={l.note ?? ''} placeholder="Nota…" maxLength={300} onChange={v => update(lines.map(row => row.id === l.id ? { ...row, note: v } : row))}/>
       </>}</div>)}
       </Fragment>)}
      </CashReceiptScroll>
      <footer className="cash-total border-t">
       {effectiveDelivery && lines.some(l => !l.adjust && !l.paid) && <div className="cash-adjust-box">
         <span className="font-bold">Aggiustamento</span>
         <div className="cash-adjust-sign" role="group" aria-label="Segno dell’aggiustamento">
           <Button size="sm" variant={adjustSign < 0 ? 'default' : 'outline'} aria-pressed={adjustSign < 0} onClick={() => setAdjust(-1, adjustAmount)}>− Togli</Button>
           <Button size="sm" variant={adjustSign > 0 ? 'default' : 'outline'} aria-pressed={adjustSign > 0} onClick={() => setAdjust(1, adjustAmount)}>+ Aggiungi</Button>
         </div>
         <CashKeypadField label="Importo aggiustamento" className="cash-keyfield-inline" unit="€" max={9999.99} placeholder="0,00" value={adjustAmount > 0 ? adjustAmount : null} onChange={v => setAdjust(adjustSign, v)} onClear={() => setAdjust(adjustSign, 0)}/>
         <span className="text-sm text-muted-foreground">€</span>
       </div>}
       {isJustEatTab && <div className="cash-justeat-pricing">
         <div className="cash-justeat-row">
           <label htmlFor="je-discount-type" className="font-bold">Sconto</label>
           <select id="je-discount-type" aria-label="Tipo sconto Just Eat" value={discountType} onChange={e => { const next = e.target.value as CashDiscountType; setDiscountType(next); if (next === 'none') setDiscountValue(0); setDirty(true); }}>
             <option value="none">Nessuno</option>
             <option value="percent">Percentuale %</option>
             <option value="amount">Importo €</option>
           </select>
           {discountType !== 'none' && <CashKeypadField label="Valore sconto Just Eat" className="cash-keyfield-inline" decimals={discountType !== 'percent'} unit={discountType === 'percent' ? '%' : '€'} max={discountType === 'percent' ? 100 : 9999} value={discountValue} onChange={v => { setDiscountValue(v); setDirty(true); }}/>}
         </div>
         <div className="cash-justeat-row">
           <label htmlFor="je-fee" className="font-bold">Commissione €</label>
           <CashKeypadField id="je-fee" label="Commissione Just Eat" className="cash-keyfield-inline" unit="€" max={999} value={fee} onChange={v => { setFee(v); setDirty(true); }}/>
           <span className="text-xs text-muted-foreground">al netto dello sconto</span>
         </div>
       </div>}
       {hasTabDiscount && (pricing.discount > 0 || pricing.fee > 0) && <div className="cash-justeat-breakdown">
         <div><span>Prodotti</span><span>{euro(pricing.subtotal)}</span></div>
         {pricing.discount > 0 && <div><span>{discountType === 'ten_for_one' ? 'Sconto 1 € ogni 10 € (Totem)' : discountType === 'percent' ? `Sconto (${discountValue}%)` : isTotemTab ? 'Sconto Totem' : 'Sconto'}</span><span>−{euro(pricing.discount)}</span></div>}
         {pricing.fee > 0 && <div><span>Commissione Just Eat</span><span>+{euro(pricing.fee)}</span></div>}
       </div>}
       <div className="flex items-end justify-between"><span className="font-bold">Totale</span><strong className="cash-total-value">{euro(total)}</strong></div>
       {paid > 0 && <div className="cash-paid-summary"><span>Incassato {euro(paid)}</span><span className="cash-remaining">Da pagare {euro(unpaid)}</span></div>}
       {message && <p role="status" className="text-sm">{message}</p>}
       {lines.length > 0 && unpaid > 0 && (
       effectiveDelivery ? (
         <Button
           disabled={busy}
           onClick={() => void payDeliveryDirect()}
           className={`cash-pay-main${effectiveChannel === 'deliveroo' ? ' cash-delivery-payment' : ' cash-justeat-payment'}`}
         >
           {effectiveChannel === 'deliveroo' ? <DeliverooIcon size={20}/> : <JustEatIcon size={20}/>}
           <span>{cashPayButtonLabel(effectiveChannel)}</span>
           <span className="cash-pay-amount">{euro(payButtonAmount)}</span>
         </Button>
       ) : (
        <div className={`cash-primary-actions${invoiceAction ? ' cash-primary-actions-invoice' : ''}`}>
         <Button
           variant="outline"
           disabled={busy || (Boolean(kitchenSentAt) && !dirty && !kitchenPending)}
           onClick={() => void sendToKitchenNow()}
           aria-label={cashKitchenButtonLabel({ kitchenSentAt, dirty, pending: kitchenPending })}
           title={cashKitchenButtonLabel({ kitchenSentAt, dirty, pending: kitchenPending })}
           className={`cash-kitchen-btn${kitchenPending ? ' cash-kitchen-btn-pending' : ''}`}
         >
           <ChefHat size={22}/>
           <span>{!kitchenSentAt ? 'Paga dopo' : kitchenPending ? 'Invia aggiunta' : dirty ? 'Aggiorna cucina' : 'In cucina'}</span>
         </Button>
         <Button
           disabled={busy}
           onClick={() => void openPayScreen()}
           className="cash-pay-main"
         >
           <Wallet size={22}/>
           <span>{cashPayButtonLabel(effectiveChannel)}</span>
           <span className="cash-pay-amount">{euro(payButtonAmount)}</span>
         </Button>
         <Button
           variant="outline"
           disabled={busy}
           onClick={async () => {
             if ((dirty || revision === 0) && !(await save())) return;
             setArchiveConfirm(true);
           }}
           className="cash-archive-main"
         >
           <Archive size={22}/>
           <span>Archivia</span>
         </Button>
         {invoiceAction}
        </div>
       )
       )}
       {unpaid <= 0 && invoiceAction && <div className="cash-primary-actions">{invoiceAction}</div>}
       {revision > 0 && <div className="cash-secondary-actions">
         {(effectiveDelivery || unpaid <= 0 || !lines.length) && <Button variant="outline" disabled={busy || dirty} onClick={() => setArchiveConfirm(true)} className="cash-archive-main flex-1"><Archive size={18}/>{unpaid > 0 ? 'Archivia' : 'Chiudi saldato'}</Button>}
        {unpaid > 0 && !effectiveDelivery && !hasTabDiscount && <Button variant="ghost" disabled={busy} onClick={async () => { if (dirty && !(await save(''))) return; setMergeError(''); setMergeTarget(null); setMergeOpen(true); }} className="cash-merge-btn"><Merge size={15}/>Unisci a…</Button>}
        {canDeleteCashTab(paid) && <Button variant="ghost" disabled={busy} onClick={() => setDeleteConfirm(true)} className="cash-delete-btn"><Trash2 size={15}/>Elimina</Button>}
       </div>}
      </footer>
    </aside>
  </div>
  {archiveConfirm && <div className="cash-modal-backdrop"><section role="dialog" aria-modal="true" aria-label="Archivia conto" className="cash-modal bg-card"><h2 className="text-xl font-bold">{unpaid > 0 ? (isTotemTab ? 'Annullare questo ordine del Totem?' : kitchenSentAt ? 'Annullare questo conto inviato in Cucina?' : 'Archiviare senza incassare?') : 'Chiudere il conto saldato?'}</h2><p className="my-5">{unpaid > 0 ? (isTotemTab || kitchenSentAt ? 'L’ordine sarà annullato anche in Cucina e rimosso dagli ordini aperti. Nessun pagamento verrà registrato.' : 'Il conto sarà rimosso dagli ordini aperti. Nessun pagamento o scontrino verrà registrato.') : 'Il conto è saldato: verrà tolto dagli ordini aperti. Gli scontrini già emessi restano registrati.'}</p><div className="flex gap-3"><Button variant="outline" disabled={busy} onClick={() => setArchiveConfirm(false)}>Indietro</Button><Button disabled={busy} onClick={async () => { setBusy(true); try { await archive({ data: { id, revision } }); await qc.invalidateQueries({ queryKey: cashQueryOptions.queryKey }); setArchiveConfirm(false); loadTab('new'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Archiviazione non riuscita'); setArchiveConfirm(false); } finally { setBusy(false); } }}>{unpaid > 0 && (isTotemTab || kitchenSentAt) ? 'Conferma annullamento' : 'Conferma archiviazione'}</Button></div></section></div>}
 {deleteConfirm && <div className="cash-modal-backdrop cash-close-backdrop"><section role="dialog" aria-modal="true" aria-label="Elimina conto" className="cash-modal cash-close-panel bg-card"><h2 className="text-xl font-bold">Eliminare definitivamente questo conto?</h2><p className="my-5">Il conto e l’eventuale comanda collegata saranno cancellati definitivamente dal sistema, senza lasciare traccia in Cassa, Cucina o Back Office. L’operazione non può essere annullata.</p><div className="cash-delete-actions"><Button variant="outline" className="cash-delete-back" disabled={busy} onClick={() => setDeleteConfirm(false)}><ChevronLeft size={22}/>Indietro</Button><CashDeleteSlide disabled={busy} onConfirm={() => { void (async () => { setBusy(true); try { await removeTab({ data: { id, revision } }); await qc.invalidateQueries({ queryKey: cashQueryOptions.queryKey }); setDeleteConfirm(false); loadTab('new'); setMessage('Conto eliminato dal sistema.'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Eliminazione non riuscita'); setDeleteConfirm(false); } finally { setBusy(false); } })(); }} /></div></section></div>}
  {mergeOpen && <div className="cash-modal-backdrop"><section role="dialog" aria-modal="true" aria-label="Unisci conto" className="cash-modal cash-merge-modal bg-card">
    <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{mergeTarget ? 'Confermi l’unione?' : 'Unisci questo conto a…'}</h2><Button variant="ghost" size="icon" aria-label="Chiudi unione conti" disabled={busy} onClick={() => { setMergeOpen(false); setMergeTarget(null); }}><X/></Button></div>
    {mergeTarget ? <>
      <p className="my-4">Le voci ancora da pagare di <strong>{cashReference(label, customerNumber ?? data.nextNumber)}</strong> ({euro(unpaid)}) passano sul conto <strong>{cashReference(mergeTarget.label, mergeTarget.customer_number)}</strong>, che diventa un conto unico. {paid > 0 ? 'Gli incassi già fatti restano registrati su questo conto, che viene chiuso.' : 'Questo conto viene chiuso.'}</p>
      {mergeError && <p role="alert" className="mb-3 text-sm font-semibold text-destructive">{mergeError}</p>}
      <div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy} onClick={() => { setMergeTarget(null); setMergeError(''); }}><ChevronLeft size={18}/>Indietro</Button><Button className="flex-1" disabled={busy} onClick={() => void mergeInto(mergeTarget)}><Merge size={18}/>Unisci i conti</Button></div>
    </> : <>
      <p className="my-3 text-sm text-muted-foreground">Scegli il conto su cui spostare le voci ancora da pagare ({euro(unpaid)}).</p>
      {!mergeChoices.length && <p className="py-6 text-center text-muted-foreground">Non ci sono altri conti aperti del locale.</p>}
      <ul className="cash-merge-list">{mergeChoices.map(t => <li key={t.id}><Button variant="outline" className="cash-merge-choice" onClick={() => setMergeTarget(t)}>
        <span className="min-w-0 flex-1 text-left"><strong className="block truncate">{cashReference(t.label, t.customer_number)}{t.kitchen_order_number != null ? ` · comanda #${formatOrderNumber(t.kitchen_order_number)}` : ''}</strong><span className="block truncate text-xs text-muted-foreground">{t.items.slice(0, 3).map(i => `${i.qty}× ${i.name}`).join(', ')}{t.items.length > 3 ? '…' : ''}</span></span>
        <strong className="whitespace-nowrap">{euro(tabRemainingAmount(t.items, Number(t.paid_partial ?? 0)))}</strong>
      </Button></li>)}</ul>
    </>}
  </section></div>}
 {detail && <CashProductDetail key={detail.line?.id ?? `${detail.product.id}-${detail.asMenu ? 'm' : 's'}`} product={detail.product} allProducts={allProducts} line={detail.line} ingredients={menu.ingredients} initialAsMenu={Boolean(detail.asMenu)} onClose={()=>setDetail(null)} onConfirm={line=>{if (!detail.line) { const check = canAddProductToChannel(line.productId, lines.filter(l => !l.adjust).map(l => l.productId), deliverooIds, justeatIds); if (!check.ok) { setMessage(check.reason); setDetail(null); return; } } if (deliverooIds.includes(line.productId) || justeatIds.includes(line.productId)) setDineOption('asporto'); update(detail.line ? lines.map(l=>l.id===line.id?line:l) : [...lines,line]);setDetail(null);}}/>}
 {compose && <CashComposeDetail key={compose.line?.id ?? compose.category.id} category={compose.category} line={compose.line} ingredients={menu.ingredients} onClose={()=>setCompose(null)} onConfirm={line=>{if (!compose.line && currentTabChannel !== 'shop') { setMessage(`Non puoi aggiungere prodotti del locale in un conto ${currentTabChannel === 'justeat' ? 'Just Eat' : 'Deliveroo'}.`); setCompose(null); return; } update(compose.line ? lines.map(l=>l.id===line.id?line:l) : [...lines,line]);setCompose(null);}}/>}
  {reservationsModal.open && (
    <CashReservationsModal
      {...(reservationsModal.date ? { initialDate: reservationsModal.date } : {})}
      menuProducts={baseMenu.products.map((p) => ({ id: p.id, name: p.name, price: p.price }))}
      onClose={() => setReservationsModal({ open: false })}
      onOpenInCash={async (res: ReservationRecord) => {
        const leave = await ensureSavedBeforeLeave();
        if (leave === 'failed') return;
        loadTab('new', '', 'shop');
        setChannel('shop');
        setCategory(firstCategoryFor('shop'));
        setLabel(`${res.customer_name} (${res.reservation_time})`);
        setDineOption('asporto');
        const matched: CashLine[] = [];
        const customOnly: string[] = [];
        for (const it of res.items) {
          const prod = baseMenu.products.find((p) => p.name.toLocaleLowerCase('it') === it.name.toLocaleLowerCase('it'));
          if (prod) {
            matched.push({ id: crypto.randomUUID(), productId: prod.id, name: prod.name, price: prod.price, qty: it.qty, note: res.notes });
          } else {
            customOnly.push(`${it.qty}× ${it.name}`);
          }
        }
        if (matched.length > 0) {
          setLines(matched);
          setDirty(true);
        }
        setReservationsModal({ open: false });
        if (customOnly.length > 0) {
          setMessage(`Prenotazione ${res.customer_name} aperta. Voci fuori menu da inserire: ${customOnly.join(', ')}.`);
        } else {
          setMessage(`Prenotazione di ${res.customer_name} caricata in Cassa.`);
        }
      }}
    />
  )}
  {receiptModal}
 </div>;
}
