import { assertMyposConfirmed } from '@/lib/cash-payment-method';
import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { assertCashAdjust, cashHasOtherTickets, cashLinesToOrderItems, cashMainLines, cashMarkMainSent, cashReference, cashTotal, cleanCashMode, cashTotemTab, priceCashLines, validCashColor, type CashCustomCategory, type CashIngredient, type CashLine, type CashTab, type TotemOrderRow } from '@/lib/cash-bank';
import { computeCashTotals, deliveryCatalog, type CashDiscountType, type DeliveryProduct } from '@/lib/deliveroo';
import type { PaymentDiscountType, PaymentLineSelection, PaymentSplitMode } from '@/lib/cash-payment';
import { cleanComboPrice, cleanExtras, cleanGroups, cleanMaxExtras } from '@/lib/options';
import { hasVenueTotem } from '@/lib/license';
import { canOpenCashBySlide } from '@/lib/access';
import { formatOrderNumber, RESET_ORDER_NUMBER } from '@/lib/order-number';
import { computeReorderReport, extractOrderSoldLines, extractPaidCashLines, OPEN_TOTEM_WINDOW_MS, type ReorderCatalogCategory, type ReorderCatalogProduct, type ReorderReport } from '@/lib/reorder-report';
import { receiptVoidFromRow, type ReceiptVoid } from '@/lib/cash-receipt-void';
import { cleanCashFiscalStatus, cleanCashFiscalTarget, nextCashFiscalStatus, type CashFiscalStatus, type CashFiscalTarget } from '@/lib/cash-fiscal-status';
import { cleanCashVat, cleanOpenName, validOpenAmount } from '@/lib/cash-open-item';
import { changeableCashMethods, cleanCashMethod, cleanCashMethodTarget, orderPaymentMethod, type CashMethod, type CashMethodTarget } from '@/lib/cash-payment-method';

const cleanTabDiscountType = (v: unknown): CashDiscountType =>
  v === 'ten_for_one' || v === 'percent' || v === 'amount' ? v : 'none';

const cashDb = createServerOnlyFn(async () => {
  const { requireStaff } = await import('@/lib/staff.server');
  await requireStaff();
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off') throw new Error('Cassa non abilitata per questo locale.');
  if (data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) throw new Error('Licenza del locale scaduta.');
  return db;
});
const backOfficeCashDb = createServerOnlyFn(async () => {
  const { requireManager } = await import('@/lib/staff.server');
  await requireManager();
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off') throw new Error('Cassa non abilitata per questo locale.');
  if (data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) throw new Error('Licenza del locale scaduta.');
  return db;
});
const isCashLicenseEnabled = (data: { cash_mode?: string | null; status?: string | null; expires_at?: string | null } | null) =>
  cleanCashMode(data?.cash_mode) !== 'off' && data?.status !== 'expired' && (!data?.expires_at || data.expires_at >= new Date().toISOString().slice(0, 10));

export const cashStatus = createServerFn({ method: 'GET' }).handler(async () => {
  const { cashAccessStatus, trustedCashDeviceVersion } = await import('@/lib/staff.server');
  const access = await cashAccessStatus();
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data } = await db.from('license').select('cash_mode,business_name,status,expires_at,cash_slide_unlock,invoice_mode').single();
  const enabled = isCashLicenseEnabled(data);
  const deviceRemembered = (await trustedCashDeviceVersion()) !== null;
  const slideUnlock = canOpenCashBySlide(enabled && Boolean(data?.cash_slide_unlock), deviceRemembered);
  const invoicesEnabled = (data?.invoice_mode ?? 'off') !== 'off';
  let logoUrl = '';
  if (access.unlocked || slideUnlock) {
    const { data: banner } = await db.from('kiosk_banner').select('company_logo_path').maybeSingle();
    const path = banner?.company_logo_path ?? '';
    if (path) {
      const { data: signed } = await db.storage.from('menu-photos').createSignedUrl(path, 3600);
      logoUrl = signed?.signedUrl ?? '';
    }
  }
  return {
    unlocked: access.unlocked,
    fullStaff: access.fullStaff,
    manager: access.manager,
    enabled,
    name: access.unlocked || slideUnlock ? (data?.business_name ?? '') : '',
    slideUnlock,
    deviceRemembered,
    invoicesEnabled,
    logoUrl,
  };
});

export const unlockCashSlide = createServerFn({ method: 'POST' })
  .inputValidator((d: { secure?: boolean; partitioned?: boolean }) => ({
    secure: !!d?.secure,
    partitioned: !!d?.partitioned,
  }))
  .handler(async ({ data }) => {
    const db = await (await import('@/lib/venue.server')).venueAdmin();
    const { data: lic } = await db.from('license').select('cash_mode,status,expires_at,cash_slide_unlock').single();
    if (!isCashLicenseEnabled(lic) || !lic?.cash_slide_unlock) {
      return { ok: false as const, error: 'Apertura con scorrimento non attiva per questo locale.' };
    }
    const { trustedCashDeviceVersion, staffSessionConfig } = await import('@/lib/staff.server');
    const version = await trustedCashDeviceVersion();
    if (version === null) {
      return { ok: false as const, error: 'Su questo dispositivo serve il PIN del personale: ricarica la pagina e inseriscilo una volta.' };
    }
    const { useSession } = await import('@tanstack/react-start/server');
    const s = await useSession<{ unlocked?: boolean; cashOnly?: boolean; version?: string }>(staffSessionConfig(data));
    await s.update({ unlocked: true, cashOnly: false, version });
    await db.from('license').update({ cash_is_open: true });
    return { ok: true as const };
  });

/** Dopo un accesso con PIN ricorda il dispositivo, così l'apertura con scorrimento non lo richiede più. */
export const rememberCashDevice = createServerFn({ method: 'POST' })
  .inputValidator((d: { secure?: boolean; partitioned?: boolean }) => ({
    secure: !!d?.secure,
    partitioned: !!d?.partitioned,
  }))
  .handler(async ({ data }) => {
    const { rememberCashDevice: remember } = await import('@/lib/staff.server');
    return { ok: await remember(data) };
  });
export const cashData = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await cashDb();
  const totemSince = new Date(Date.now() - OPEN_TOTEM_WINDOW_MS).toISOString();
  const [tabs, products, latest, delivery, totemOrders, customCats, licRes, invClientsRes] = await Promise.all([
    db.from('cash_tabs').select('id,order_id,source,kitchen_sent_at,kitchen_order_number,label,dine_option,items,total,revision,updated_at,people,customer_number,discount_type,discount_value,fee,paid_partial,invoice_client_id').is('closed_at', null).order('updated_at', { ascending: false }).limit(200),
    db.from('menu_products').select('id,cash_color').order('position').limit(1000),
    (async () => { const { supabaseAdmin } = await import('@/integrations/supabase/client.server'); const vid = await (await import('@/lib/venue.server')).currentVenueId(); return supabaseAdmin.rpc('cash_next_customer_number_v', { v: vid }); })(),
    db.from('cash_delivery_products').select('id,platform,category,name,description,price,position,active,choice_groups').order('position').limit(1000),
    db.from('orders').select('id,order_number,dine_option,total,discount,created_at,items').eq('status', 'awaiting_payment').gte('created_at', totemSince).order('created_at', { ascending: false }).limit(100),
    db.from('menu_categories').select('id,name,custom_title').neq('custom_kind', 'none').limit(200),
    db.from('license').select('cash_deliveroo_enabled,cash_justeat_enabled,cash_justeat_fee,invoice_mode').single(),
    db.from('invoice_clients').select('id,profile').order('updated_at', { ascending: false }).limit(200),
  ]);
  if (tabs.error || products.error || latest.error || delivery.error || totemOrders.error || customCats.error || licRes.error || invClientsRes.error) throw new Error('Impossibile leggere i conti aperti.');
  const invoicesEnabled = licRes.data?.invoice_mode === 'enabled';
  const openCashTabs: CashTab[] = (tabs.data ?? []).map(t => ({
    ...t,
    order_id: t.order_id ?? null,
    invoice_client_id: t.invoice_client_id ?? null,
    source: t.source === 'totem' ? 'totem' : 'banco',
    kitchen_sent_at: t.kitchen_sent_at ?? null,
    kitchen_order_number: t.kitchen_order_number != null ? Number(t.kitchen_order_number) : null,
    customer_number: Number(t.customer_number),
    total: Number(t.total),
    discount_type: cleanTabDiscountType(t.discount_type),
    discount_value: Number(t.discount_value ?? 0),
    fee: Number(t.fee ?? 0),
    paid_partial: Number(t.paid_partial ?? 0),
    items: t.items as unknown as CashLine[],
  }));
  const linkedOrderIds = new Set(openCashTabs.map(t => t.order_id).filter((x): x is string => Boolean(x)));
  const totemTabs = (totemOrders.data ?? [])
    .filter(r => !linkedOrderIds.has(r.id))
    .map(r => cashTotemTab({ ...r, items: Array.isArray(r.items) ? r.items : [] } satisfies TotemOrderRow, customCats.data ?? []));
  return {
    delivery: (delivery.data ?? []).map(r => ({ ...r, platform: r.platform === 'justeat' ? 'justeat' : 'deliveroo', price: r.price === null ? null : Number(r.price) })) satisfies DeliveryProduct[],
    channels: {
      invoicesEnabled,
      deliverooEnabled: Boolean(licRes.data?.cash_deliveroo_enabled),
      justeatEnabled: Boolean(licRes.data?.cash_justeat_enabled),
      justeatFee: Number(licRes.data?.cash_justeat_fee ?? 0.3),
    },
    invoiceClients: invoicesEnabled
      ? (invClientsRes.data ?? [])
          .map(c => {
            const p = (c.profile && typeof c.profile === 'object' ? c.profile : {}) as { name?: unknown; city?: unknown };
            return { id: c.id, name: String(p.name ?? '').trim(), city: String(p.city ?? '').trim() };
          })
          .filter(c => c.name.length > 0)
      : [],
    nextNumber: Number(latest.data ?? 1) || 1,
    tabs: [...openCashTabs, ...totemTabs].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()),
    colors: Object.fromEntries((products.data ?? []).map(p => [p.id, p.cash_color])) as Record<string, string>,
  };
});

export const openTotemOrder = createServerFn({ method: 'POST' })
  .inputValidator((d: { orderId: string }) => {
    if (!/^[a-f0-9-]{36}$/i.test(d?.orderId ?? '')) throw new Error('Ordine del Totem non valido.');
    return { orderId: d.orderId };
  })
  .handler(async ({ data }): Promise<CashTab> => {
    const db = await cashDb();
    const existingRes = await db
      .from('cash_tabs')
      .select('id,order_id,source,kitchen_sent_at,kitchen_order_number,label,dine_option,items,total,revision,updated_at,people,customer_number,discount_type,discount_value,fee,paid_partial')
      .eq('order_id', data.orderId)
      .is('closed_at', null)
      .maybeSingle();
    if (existingRes.error) throw new Error('Impossibile aprire l’ordine del Totem.');
    if (existingRes.data) {
      const t = existingRes.data;
      return {
        ...t,
        order_id: t.order_id ?? null,
        source: 'totem',
        kitchen_sent_at: t.kitchen_sent_at ?? null,
        kitchen_order_number: t.kitchen_order_number != null ? Number(t.kitchen_order_number) : Number(t.customer_number),
        customer_number: Number(t.customer_number),
        total: Number(t.total),
        discount_type: cleanTabDiscountType(t.discount_type),
        discount_value: Number(t.discount_value ?? 0),
        fee: Number(t.fee ?? 0),
        paid_partial: Number(t.paid_partial ?? 0),
        items: t.items as unknown as CashLine[],
      };
    }

    const [orderRes, customCatsRes] = await Promise.all([
      db.from('orders').select('id,order_number,dine_option,total,discount,created_at,items,status').eq('id', data.orderId).maybeSingle(),
      db.from('menu_categories').select('id,name,custom_title').neq('custom_kind', 'none').limit(200),
    ]);
    if (orderRes.error || !orderRes.data) throw new Error('Ordine del Totem non trovato.');
    if (orderRes.data.status !== 'awaiting_payment') throw new Error('Questo ordine del Totem è già stato pagato o annullato.');

    const mapped = cashTotemTab({ ...orderRes.data, items: Array.isArray(orderRes.data.items) ? orderRes.data.items : [] } satisfies TotemOrderRow, customCatsRes.data ?? []);
    const { currentVenueId } = await import('@/lib/venue.server');
    const now = new Date().toISOString();
    const inserted = await db
      .from('cash_tabs')
      .insert({
        id: crypto.randomUUID(),
        venue_id: await currentVenueId(),
        order_id: orderRes.data.id,
        source: 'totem',
        kitchen_order_number: orderRes.data.order_number,
        label: mapped.label,
        dine_option: mapped.dine_option === 'asporto' ? 'asporto' : 'qui',
        items: mapped.items,
        total: mapped.total,
        discount_type: mapped.discount_type ?? 'none',
        discount_value: mapped.discount_value ?? 0,
        revision: 1,
        updated_at: now,
        customer_number: orderRes.data.order_number,
      })
      .select('id,order_id,source,kitchen_sent_at,kitchen_order_number,label,dine_option,items,total,revision,updated_at,people,customer_number,discount_type,discount_value,fee,paid_partial')
      .single();

    if (inserted.error || !inserted.data) {
      const retry = await db
        .from('cash_tabs')
        .select('id,order_id,source,kitchen_sent_at,kitchen_order_number,label,dine_option,items,total,revision,updated_at,people,customer_number,discount_type,discount_value,fee,paid_partial')
        .eq('order_id', data.orderId)
        .is('closed_at', null)
        .maybeSingle();
      if (retry.data) {
        const t = retry.data;
        return { ...t, order_id: t.order_id ?? null, source: 'totem', kitchen_sent_at: t.kitchen_sent_at ?? null, kitchen_order_number: t.kitchen_order_number != null ? Number(t.kitchen_order_number) : Number(t.customer_number), customer_number: Number(t.customer_number), total: Number(t.total), discount_type: cleanTabDiscountType(t.discount_type), discount_value: Number(t.discount_value ?? 0), fee: 0, paid_partial: Number(t.paid_partial ?? 0), items: t.items as unknown as CashLine[] };
      }
      throw new Error('Impossibile aprire l’ordine del Totem.');
    }
    const t = inserted.data;
    return {
      ...t,
      order_id: t.order_id ?? null,
      source: 'totem',
      kitchen_sent_at: t.kitchen_sent_at ?? null,
      kitchen_order_number: t.kitchen_order_number != null ? Number(t.kitchen_order_number) : Number(t.customer_number),
      customer_number: Number(t.customer_number),
      total: Number(t.total),
      discount_type: cleanTabDiscountType(t.discount_type),
      discount_value: Number(t.discount_value ?? 0),
      fee: 0,
      paid_partial: 0,
      items: t.items as unknown as CashLine[],
    };
});
export const saveCashTab = createServerFn({ method: 'POST' })
 .inputValidator((d: { id: string; revision: number; label: string; dineOption: string; items: CashLine[]; people?: number | null; discountType?: CashDiscountType; discountValue?: number; fee?: number; invoiceClientId?: string | null }) => {
   if (!/^[a-f0-9-]{36}$/i.test(d.id) || !Number.isInteger(d.revision) || d.revision < 0 || !['qui','asporto'].includes(d.dineOption)) throw new Error('Conto non valido.');
   if (d.people != null && (!Number.isInteger(d.people) || d.people < 1)) throw new Error('Numero di persone non valido.');
   if (d.invoiceClientId != null && !/^[a-f0-9-]{36}$/i.test(d.invoiceClientId)) throw new Error('Cliente non valido.');
  const discountType: CashDiscountType = cleanTabDiscountType(d.discountType);
   const discountValue = Number(d.discountValue ?? 0);
   const fee = Number(d.fee ?? 0);
   if (!Number.isFinite(discountValue) || discountValue < 0 || (discountType === 'percent' && discountValue > 100) || discountValue >= 100000) throw new Error('Sconto non valido.');
   if (!Number.isFinite(fee) || fee < 0 || fee >= 10000) throw new Error('Commissione non valida.');
   return { ...d, discountType, discountValue: Math.round(discountValue * 100) / 100, fee: Math.round(fee * 100) / 100 };
 }).handler(async ({ data }) => {
   const db = await cashDb();
   const [productsRes, ingredientsRes, categoriesRes, deliveryRes] = await Promise.all([
     db.from('menu_products').select('id,name,price,sold_out,ingredients,description,food_tags,extras,max_extras,choice_groups,combo_items,combo_price,combo_name,combo_alts,combo_groups,combo_extras,vat_rate').eq('active', true).limit(1000),
     db.from('menu_ingredients').select('id,name,kind,price,available,stock_only').limit(1000),
     data.items.some(i => i.customCategoryId)
       ? db.from('menu_categories').select('id,name,custom_kind,custom_price,custom_title,custom_excluded').limit(200)
       : Promise.resolve({ data: [], error: null }),
     db.from('cash_delivery_products').select('id,platform,category,name,description,price,position,active,choice_groups').order('position').limit(1000),
   ]);
   if (deliveryRes.error) throw new Error('Listini delivery non disponibili.');
   const deliveryRows: DeliveryProduct[] = (deliveryRes.data ?? []).map(r => ({ ...r, platform: r.platform === 'justeat' ? 'justeat' : 'deliveroo', price: r.price === null ? null : Number(r.price) }));
   const deliverooProducts = deliveryCatalog(deliveryRows, [], 'deliveroo').products;
   const justeatProducts = deliveryCatalog(deliveryRows, [], 'justeat').products;
   const productItems = data.items.filter(i => !i.adjust);
   const deliverooCount = productItems.filter(i => deliverooProducts.some(p => p.id === i.productId)).length;
   const justeatCount = productItems.filter(i => justeatProducts.some(p => p.id === i.productId)).length;
   if ((deliverooCount > 0 && deliverooCount !== productItems.length) || (justeatCount > 0 && justeatCount !== productItems.length)) {
     throw new Error('Non è possibile mischiare prodotti di canali diversi (locale, Deliveroo, Just Eat) nello stesso conto.');
   }
   if (deliverooCount > 0 && data.dineOption !== 'asporto') throw new Error('Gli ordini Deliveroo sono esclusivamente da asporto.');
   if (justeatCount > 0 && data.dineOption !== 'asporto') throw new Error('Gli ordini Just Eat sono esclusivamente da asporto.');
   if (productsRes.error) throw new Error('Prodotti non disponibili.');
   if (ingredientsRes.error) throw new Error('Ingredienti non disponibili.');
   if (categoriesRes.error) throw new Error('Categorie non disponibili.');
   let existingTab: { customer_number: number; order_id: string | null; source: string; items: CashLine[] } | null = null;
   if (data.revision > 0) {
     const existing = await db.from('cash_tabs').select('customer_number,order_id,source,items').eq('id', data.id).maybeSingle();
     if (existing.error || !existing.data) throw new Error('Conto non disponibile.');
     existingTab = { customer_number: Number(existing.data.customer_number), order_id: existing.data.order_id ?? null, source: existing.data.source ?? 'banco', items: Array.isArray(existing.data.items) ? (existing.data.items as unknown as CashLine[]) : [] };
     if (existingTab.source === 'totem' && (deliverooCount > 0 || justeatCount > 0)) {
       throw new Error('Non è possibile aggiungere prodotti Deliveroo o Just Eat in un ordine del Totem.');
     }
   }
   const library: CashIngredient[] = (ingredientsRes.data ?? []).filter(i => !i.stock_only).map(i => ({ id: i.id, name: i.name, price: Number(i.price), available: Boolean(i.available), kind: i.kind === 'dolce' ? 'dolce' : 'salato' }));
   const unavailable = library.filter(i => !i.available).map(i => i.name.toLowerCase());
   const customCats: CashCustomCategory[] = (categoriesRes.data ?? []).map(c => ({ id: c.id, name: c.name, custom_kind: (c.custom_kind === 'dolce' || c.custom_kind === 'salato' || c.custom_kind === 'entrambi' ? c.custom_kind : 'none'), custom_price: Number(c.custom_price ?? 0), custom_title: String(c.custom_title ?? ''), custom_excluded: Array.isArray(c.custom_excluded) ? c.custom_excluded.map(String) : [] }));
   const preservedFixed = (existingTab?.items ?? []).filter(i => i.totemFixed);
   const items = priceCashLines(data.items, [...deliverooProducts, ...justeatProducts, ...(productsRes.data ?? []).map(p => ({ ...p, ingredients: Array.isArray(p.ingredients) ? p.ingredients.map(String) : [], food_tags: Array.isArray(p.food_tags) ? p.food_tags.map(String) : [], extras: cleanExtras(p.extras), max_extras: cleanMaxExtras(p.max_extras), choice_groups: cleanGroups(p.choice_groups), combo_items: Array.isArray(p.combo_items) ? p.combo_items.map(String) : [], combo_price: cleanComboPrice(p.combo_price), combo_name: String(p.combo_name ?? ''), combo_alts: Array.isArray(p.combo_alts) ? p.combo_alts.map(String) : [], combo_groups: cleanGroups(p.combo_groups), combo_extras: cleanExtras(p.combo_extras) }))], unavailable, library, customCats, preservedFixed);
   assertCashAdjust(items, deliverooCount > 0 || justeatCount > 0);
   let label = String(data.label).trim().slice(0,80);
   if (data.revision > 0 && !label && existingTab) {
     label = existingTab.order_id ? `Totem ${formatOrderNumber(existingTab.customer_number)}` : cashReference('', existingTab.customer_number);
   }
   const isJustEat = justeatCount > 0;
  const allowTabDiscount = isJustEat || existingTab?.source === 'totem';
  const effectiveDiscountType: CashDiscountType = allowTabDiscount ? data.discountType : 'none';
  const effectiveDiscountValue = allowTabDiscount && (effectiveDiscountType === 'percent' || effectiveDiscountType === 'amount') ? data.discountValue : 0;
   const effectiveFee = isJustEat ? data.fee : 0;
  const computedTotals = computeCashTotals(cashTotal(items), effectiveDiscountType, effectiveDiscountValue, effectiveFee);
  const computedTotal = computedTotals.total;
   if (data.invoiceClientId) {
     const cl = await db.from('invoice_clients').select('id').eq('id', data.invoiceClientId).maybeSingle();
     if (cl.error || !cl.data) throw new Error('Cliente non trovato in archivio.');
   }
   const row = { label, ...(data.people !== undefined ? {people:data.people} : {}), ...(data.invoiceClientId !== undefined ? { invoice_client_id: data.invoiceClientId } : {}), dine_option: (deliverooCount > 0 || isJustEat) ? 'asporto' : data.dineOption, items, discount_type: effectiveDiscountType, discount_value: effectiveDiscountValue, fee: effectiveFee, total: computedTotal, updated_at: new Date().toISOString(), revision: data.revision + 1 };
   const { currentVenueId } = await import('@/lib/venue.server');
  const vid = await currentVenueId();
   const result = data.revision === 0
    ? await db.from('cash_tabs').insert({ ...row, id: data.id, venue_id: vid }).select('id,label,customer_number').single()
     : await db.from('cash_tabs').update(row).eq('id', data.id).eq('revision', data.revision).is('closed_at', null).select('id,label,customer_number').maybeSingle();
   if (result.error || !result.data) throw new Error('Conto modificato altrove o già salvato. Riaprilo dagli ordini aperti prima di riprovare.');
  if (data.revision === 0) {
    const { bumpVenueUsage } = await import('@/lib/usage-metrics.server');
    await bumpVenueUsage(vid, 'cassa_banco', { tabOpens: 1 });
  }
   if (existingTab?.order_id) {
     await db
       .from('orders')
      .update({ items: cashLinesToOrderItems(cashMainLines(items)), dine_option: row.dine_option, total: computedTotal, discount: computedTotals.discount })
       .eq('id', existingTab.order_id)
       .eq('status', 'awaiting_payment');
   }
   return { id: result.data.id, revision: row.revision, label:result.data.label, customerNumber:Number(result.data.customer_number) };
 });
export const saveCashColor = createServerFn({ method: 'POST' })
 .inputValidator((d: { productId: string; color: string }) => {
   if (!validCashColor(d.color)) throw new Error('Colore non valido.');
   return d;
 }).handler(async ({ data }) => {
   const db = await backOfficeCashDb();
   const { data: product, error } = await db.from('menu_products').update({ cash_color: data.color }).eq('id', data.productId).select('id').maybeSingle();
   if (error || !product) throw new Error('Colore non salvato.');
   return { ok: true };
 });

export const saveCashCategoryColor = createServerFn({ method: 'POST' })
 .inputValidator((d: { categoryId: string; color: string }) => {
   if (!validCashColor(d.color)) throw new Error('Colore non valido.');
   return d;
 }).handler(async ({ data }) => {
   const db = await backOfficeCashDb();
   const { data: category, error } = await db.from('menu_categories').update({ cash_color: data.color }).eq('id', data.categoryId).select('id').maybeSingle();
   if (error || !category) throw new Error('Colore categoria non salvato.');
   return { ok: true };
 });

/* Salva un importo libero come articolo del menu, in una categoria esistente o in una nuova. */
export const saveOpenCashArticle = createServerFn({ method: 'POST' })
 .inputValidator((d: { name: string; price: number; vat: number; categoryId?: string; newCategory?: string; showOnTotem?: boolean }) => {
   const name = cleanOpenName(d.name);
   if (!name) throw new Error('Per salvare l’articolo scrivi una descrizione.');
   const vat = cleanCashVat(d.vat);
   if (vat === null) throw new Error('Aliquota IVA non valida.');
   const newCategory = String(d.newCategory ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
   const categoryId = String(d.categoryId ?? '');
   if (!newCategory && !/^[a-f0-9-]{36}$/i.test(categoryId)) throw new Error('Scegli la categoria in cui salvare l’articolo.');
   return { name, price: validOpenAmount(d.price), vat, newCategory, categoryId, cashOnly: d.showOnTotem !== true };
 }).handler(async ({ data }) => {
   const db = await cashDb();
   await (await import('@/lib/license.functions')).assertProductAllowed();
   let categoryId = data.categoryId;
   if (data.newCategory) {
     const cats = await db.from('menu_categories').select('id,name,slug,position').limit(300);
     if (cats.error) throw new Error('Categorie non disponibili.');
     const same = (cats.data ?? []).find(c => c.name.trim().toLocaleLowerCase('it') === data.newCategory.toLocaleLowerCase('it'));
     if (same) categoryId = same.id;
     else {
       const base = data.newCategory.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'categoria';
       const taken = new Set((cats.data ?? []).map(c => c.slug));
       let slug = base; let n = 2;
       while (taken.has(slug)) { slug = `${base}-${n}`; n += 1; }
       const position = Math.max(-1, ...(cats.data ?? []).map(c => Number(c.position) || 0)) + 1;
       const created = await db.from('menu_categories').insert({ name: data.newCategory, slug, image_path: '', position, cash_color: '' }).select('id').single();
       if (created.error || !created.data) throw new Error('Non è stato possibile creare la categoria.');
       categoryId = created.data.id;
     }
   } else {
     const cat = await db.from('menu_categories').select('id').eq('id', categoryId).maybeSingle();
     if (cat.error || !cat.data) throw new Error('Categoria non trovata.');
   }
   const last = await db.from('menu_products').select('position').eq('category_id', categoryId).order('position', { ascending: false }).limit(1);
   const inserted = await db.from('menu_products').insert({ category_id: categoryId, name: data.name, price: data.price, image_path: '', position: (last.data?.[0]?.position ?? -1) + 1, cash_color: '', vat_rate: data.vat, cash_only: data.cashOnly }).select('id').single();
   if (inserted.error || !inserted.data) throw new Error('Non è stato possibile salvare l’articolo.');
   return { id: inserted.data.id, categoryId };
 });
export const archiveCashTab = createServerFn({ method: 'POST' })
 .inputValidator((d: { id: string; revision: number }) => d)
 .handler(async ({ data }) => {
   const db = await cashDb();
   const { data: tab, error } = await db.from('cash_tabs').update({ closed_at: new Date().toISOString() }).eq('id', data.id).eq('revision', data.revision).is('closed_at', null).select('id,order_id').maybeSingle();
   if (error || !tab) throw new Error('Conto modificato altrove. Riaprilo prima di archiviarlo.');
   if (tab.order_id) {
     await db.from('orders').update({ status: 'cancelled' }).eq('id', tab.order_id).is('paid_at', null).in('status', ['awaiting_payment', 'preparing']);
   }
   // Le aggiunte agganciate si annullano solo se il conto non ha incassi: su un conto saldato sono già vendute.
   const paidRows = await db.from('cash_payments').select('id').eq('tab_id', tab.id).limit(1);
   if (!paidRows.error && !(paidRows.data ?? []).length) {
     await db.from('orders').update({ status: 'cancelled' }).eq('cash_tab_id', tab.id).is('paid_at', null).in('status', ['awaiting_payment', 'preparing']);
   }
  const { currentVenueId } = await import('@/lib/venue.server');
  const { bumpVenueUsage } = await import('@/lib/usage-metrics.server');
  await bumpVenueUsage(await currentVenueId(), 'cassa_banco', { tabCloses: 1 });
   return { ok: true };
 });

export const deleteCashTab = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string; revision?: number; kind?: 'tab' | 'order' }) => {
    if (!/^[a-f0-9-]{36}$/i.test(d?.id ?? '')) throw new Error('Conto non valido.');
    if (d.revision !== undefined && (!Number.isInteger(d.revision) || d.revision < 1)) {
      throw new Error('Revisione non valida.');
    }
    return { id: d.id, revision: d.revision, kind: d.kind === 'order' ? 'order' as const : 'tab' as const };
  })
  .handler(async ({ data }) => {
    const db = data.kind === 'order' || data.revision === undefined ? await backOfficeCashDb() : await cashDb();
    if (data.kind === 'order') {
      const { data: ord, error: ordErr } = await db
        .from('orders')
        .select('id,paid_at,status')
        .eq('id', data.id)
        .maybeSingle();
      if (ordErr || !ord) throw new Error('Ordine non trovato.');
      if (ord.paid_at) throw new Error('Questo ordine è già stato pagato e non può essere eliminato.');
      if (ord.status !== 'cancelled') throw new Error('Puoi eliminare definitivamente solo ordini annullati.');
      const { error: delErr } = await db.from('orders').delete().eq('id', ord.id).is('paid_at', null);
      if (delErr) throw new Error('Eliminazione ordine non riuscita.');
      return { ok: true };
    }
    const { data: payments, error: payErr } = await db
      .from('cash_payments')
      .select('id')
      .eq('tab_id', data.id)
      .limit(1);
    if (payErr) throw new Error('Impossibile verificare i pagamenti del conto.');
    if ((payments ?? []).length > 0) {
      throw new Error('Questo conto ha già pagamenti registrati e non può essere eliminato.');
    }
    let query = db.from('cash_tabs').select('id,order_id').eq('id', data.id);
    if (data.revision !== undefined) query = query.eq('revision', data.revision);
    const { data: tab, error: tabErr } = await query.maybeSingle();
    if (tabErr || !tab) throw new Error('Conto modificato altrove o non più presente.');
    if (tab.order_id) {
      const { data: linked } = await db.from('orders').select('id,paid_at').eq('id', tab.order_id).maybeSingle();
      if (linked?.paid_at) throw new Error('Questo conto ha un ordine già pagato e non può essere eliminato.');
    }
    await db.from('orders').delete().eq('cash_tab_id', tab.id).is('paid_at', null);
    const { error: delTabErr } = await db.from('cash_tabs').delete().eq('id', tab.id);
    if (delTabErr) throw new Error('Eliminazione conto non riuscita.');
    if (tab.order_id) {
      await db.from('orders').delete().eq('id', tab.order_id).is('paid_at', null);
    }
    return { ok: true };
  });

export type SendKitchenResult = {
  orderId: string;
  orderNumber: number;
  createdAt: string;
  revision: number;
  kitchenSentAt: string;
  updated: boolean;
  dineOption: string;
  total: number;
  items: ReturnType<typeof cashLinesToOrderItems>;
  /** Righe del conto con i segni di cucina aggiornati. */
  lines: CashLine[];
  /** Vero quando è partita una mini-comanda agganciata e non la comanda intera. */
  addition: boolean;
};

export const sendCashTabToKitchen = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string; revision: number }) => {
    if (!/^[a-f0-9-]{36}$/i.test(d?.id ?? '') || !Number.isInteger(d?.revision) || d.revision < 1) {
      throw new Error('Conto non valido.');
    }
    return { id: d.id, revision: d.revision };
  })
  .handler(async ({ data }): Promise<SendKitchenResult> => {
    const db = await cashDb();
    const { data: tab, error } = await db
      .from('cash_tabs')
      .select('id,order_id,source,kitchen_sent_at,kitchen_order_number,dine_option,items,total,revision,label,customer_number')
      .eq('id', data.id)
      .eq('revision', data.revision)
      .is('closed_at', null)
      .maybeSingle();
    if (error || !tab) throw new Error('Conto modificato altrove. Riaprilo prima di inviare in Cucina.');
    const lines = Array.isArray(tab.items) ? (tab.items as unknown as CashLine[]) : [];
    if (!lines.length) throw new Error('Aggiungi almeno un prodotto prima di inviare in Cucina.');

    const now = new Date().toISOString();
    const nextRev = tab.revision + 1;
    const total = Number(tab.total ?? 0);
    const { currentVenueId } = await import('@/lib/venue.server');
    const { sendPendingToKitchen } = await import('@/lib/cash-kitchen.server');
    const tabRow = {
      id: tab.id,
      order_id: tab.order_id ?? null,
      kitchen_order_number: tab.kitchen_order_number != null ? Number(tab.kitchen_order_number) : null,
      kitchen_sent_at: tab.kitchen_sent_at ?? null,
      dine_option: tab.dine_option,
      label: tab.label,
      customer_number: Number(tab.customer_number),
      total,
      items: lines,
    };
    const sendPart = async (emptyMessage: string): Promise<SendKitchenResult> => {
      const sent = await sendPendingToKitchen(db, await currentVenueId(), tabRow, { revision: tab.revision });
      if (!sent) throw new Error(emptyMessage);
      return {
        orderId: sent.ticket.id,
        orderNumber: sent.ticket.order_number,
        createdAt: sent.ticket.created_at,
        revision: nextRev,
        kitchenSentAt: tab.kitchen_sent_at ?? now,
        updated: false,
        dineOption: sent.ticket.dine_option,
        total: sent.ticket.total,
        items: sent.ticket.items,
        lines: sent.lines,
        addition: sent.addition,
      };
    };

    if (!tab.order_id) return sendPart('Tutte le voci di questo conto sono già in Cucina.');

    const existingOrder = await db
      .from('orders')
      .select('id,order_number,status,created_at')
      .eq('id', tab.order_id)
      .maybeSingle();
    if (existingOrder.error || !existingOrder.data || existingOrder.data.status === 'cancelled') {
      throw new Error('Ordine non disponibile o già annullato.');
    }
    // Comanda già evasa (o conto con altre comande agganciate): partono solo le voci nuove, come mini-comanda.
    const stillCooking = existingOrder.data.status === 'awaiting_payment' || existingOrder.data.status === 'preparing';
    if (!stillCooking || cashHasOtherTickets(lines)) {
      return sendPart('Conto salvato. La comanda è già stata evasa: in Cucina partono solo le voci aggiunte.');
    }

    const kitchenItems = cashLinesToOrderItems(lines);
    const marked = cashMarkMainSent(lines);
    const wasAlreadyInKitchen = existingOrder.data.status !== 'awaiting_payment';
    const orderUpdate = await db
      .from('orders')
      .update({
        items: kitchenItems as never,
        dine_option: tab.dine_option,
        total,
        ...(existingOrder.data.status === 'awaiting_payment' ? { status: 'preparing' } : {}),
      })
      .eq('id', tab.order_id);
    if (orderUpdate.error) throw new Error('Impossibile aggiornare la comanda in Cucina.');

    const kitchenSentAt = tab.kitchen_sent_at ?? now;
    const upd = await db
      .from('cash_tabs')
      .update({
        items: marked as never,
        kitchen_sent_at: kitchenSentAt,
        kitchen_order_number: existingOrder.data.order_number,
        revision: nextRev,
        updated_at: now,
      })
      .eq('id', tab.id)
      .eq('revision', tab.revision)
      .select('id')
      .maybeSingle();
    if (upd.error || !upd.data) throw new Error('Conto modificato altrove.');

    return {
      orderId: existingOrder.data.id,
      orderNumber: Number(existingOrder.data.order_number),
      createdAt: existingOrder.data.created_at,
      revision: nextRev,
      kitchenSentAt,
      updated: wasAlreadyInKitchen,
      dineOption: tab.dine_option,
      total,
      items: kitchenItems,
      lines: marked,
      addition: false,
    };
  });

/** Unisce due conti aperti: le voci non pagate e il residuo passano al conto scelto, gli incassi restano sul conto di partenza. */
export const mergeCashTabs = createServerFn({ method: 'POST' })
  .inputValidator((d: { sourceId: string; sourceRevision: number; targetId: string; targetRevision: number }) => {
    const uuid = /^[a-f0-9-]{36}$/i;
    if (!uuid.test(d?.sourceId ?? '') || !uuid.test(d?.targetId ?? '') || d.sourceId === d.targetId) throw new Error('Scegli un conto diverso da quello aperto.');
    if (!Number.isInteger(d.sourceRevision) || d.sourceRevision < 1 || !Number.isInteger(d.targetRevision) || d.targetRevision < 1) throw new Error('Salva i conti prima di unirli.');
    return { sourceId: d.sourceId, sourceRevision: d.sourceRevision, targetId: d.targetId, targetRevision: d.targetRevision };
  })
  .handler(async ({ data }): Promise<{ tab: CashTab; moved: number; from: string }> => {
    const db = await cashDb();
    const { currentVenueId } = await import('@/lib/venue.server');
    const { data: merged, error } = await db.rpc('merge_cash_tabs', {
      p_venue: await currentVenueId(),
      p_source: data.sourceId,
      p_source_revision: data.sourceRevision,
      p_target: data.targetId,
      p_target_revision: data.targetRevision,
    });
    if (error || !merged) throw new Error(/modificato altrove/i.test(error?.message ?? '') ? 'Uno dei due conti è stato modificato altrove. Riaprili dagli ordini aperti e riprova.' : (error?.message || 'Unione dei conti non riuscita.'));
    const info = merged as Record<string, unknown>;
    const fresh = await db
      .from('cash_tabs')
      .select('id,order_id,source,kitchen_sent_at,kitchen_order_number,label,dine_option,items,total,revision,updated_at,people,customer_number,discount_type,discount_value,fee,paid_partial,invoice_client_id')
      .eq('id', data.targetId)
      .single();
    if (fresh.error || !fresh.data) throw new Error('Conti uniti, ma il conto non si è riaperto: cercalo negli ordini aperti.');
    const t = fresh.data;
    const items = Array.isArray(t.items) ? (t.items as unknown as CashLine[]) : [];
    if (t.order_id) {
      // Ordine del Totem non ancora confermato: la sua comanda deve contenere anche le voci appena arrivate.
      await db.from('orders').update({ items: cashLinesToOrderItems(cashMainLines(items)) as never, total: Number(t.total) }).eq('id', t.order_id).eq('status', 'awaiting_payment');
    }
    return {
      moved: Number(info['moved'] ?? 0),
      from: String(info['from'] ?? ''),
      tab: {
        ...t,
        order_id: t.order_id ?? null,
        invoice_client_id: t.invoice_client_id ?? null,
        source: t.source === 'totem' ? 'totem' : 'banco',
        kitchen_sent_at: t.kitchen_sent_at ?? null,
        kitchen_order_number: t.kitchen_order_number != null ? Number(t.kitchen_order_number) : null,
        customer_number: Number(t.customer_number),
        total: Number(t.total),
        discount_type: cleanTabDiscountType(t.discount_type),
        discount_value: Number(t.discount_value ?? 0),
        fee: Number(t.fee ?? 0),
        paid_partial: Number(t.paid_partial ?? 0),
        items,
      },
    };
  });

export type CashPaymentResult = {
  amount: number;
  subtotal: number;
  discount: number;
  fee: number;
  method: string;
  splitMode: PaymentSplitMode;
  note: string;
  revision: number;
  paymentId: string;
  createdAt: string;
  remaining: number;
  paidPartial: number;
  lines: CashLine[];
  items: CashLine[];
  sentToKitchen: boolean;
  alreadyInKitchen: boolean;
  kitchenOrderNumber: number | null;
  kitchenTicket?: {
    id: string;
    order_number: number;
    dine_option: string;
    total: number;
    created_at: string;
    items: ReturnType<typeof cashLinesToOrderItems>;
  };
};

// Incassa righe selezionate, quote alla romana, omaggi e sconti in un solo passaggio atomico nel database.
export const payCashTab = createServerFn({ method: 'POST' })
 .inputValidator((d: {
   id: string;
   revision: number;
   method: string;
   myposConfirmed?: boolean;
   splitMode?: PaymentSplitMode;
   selections?: PaymentLineSelection[];
   lineIds?: string[];
   romanaPeople?: number;
   romanaShares?: number;
   discountType?: PaymentDiscountType;
   discountValue?: number;
   fee?: number;
   note?: string;
  sumupPos?: { txCode?: string; foreignTxId?: string; expectedAmount?: number };
 }) => {
   if (!/^[a-f0-9-]{36}$/i.test(d.id) || !Number.isInteger(d.revision) || d.revision < 0) throw new Error('Conto non valido.');
   if (!['contanti', 'carta', 'mypos', 'deliveroo', 'justeat'].includes(d.method)) throw new Error('Metodo di pagamento non valido.');
   assertMyposConfirmed(d.method, d.myposConfirmed);
   const splitMode: PaymentSplitMode = d.splitMode === 'genovese' || d.splitMode === 'romana' ? d.splitMode : 'full';
   const discountType: PaymentDiscountType = d.discountType === 'percent' || d.discountType === 'amount' || d.discountType === 'ten_for_one' ? d.discountType : 'none';
   const discountValue = Number(d.discountValue ?? 0);
   if (!Number.isFinite(discountValue) || discountValue < 0 || (discountType === 'percent' && discountValue > 100) || discountValue >= 100000) throw new Error('Sconto non valido.');
   const fee = Number(d.fee ?? 0);
   if (!Number.isFinite(fee) || fee < 0 || fee >= 10000) throw new Error('Commissione non valida.');
   const selections: PaymentLineSelection[] = Array.isArray(d.selections) && d.selections.length > 0
     ? d.selections.slice(0, 200).map(s => ({ id: String(s.id), qty: Math.max(1, Math.min(99, Math.floor(Number(s.qty) || 1))), free: Boolean(s.free) }))
     : (Array.isArray(d.lineIds) ? d.lineIds.slice(0, 200).map(id => ({ id: String(id), qty: 99, free: false })) : []);
   if (splitMode !== 'romana' && selections.length === 0) throw new Error('Seleziona almeno un prodotto da incassare.');
   const romanaPeople = splitMode === 'romana' ? Math.max(1, Math.min(99, Math.floor(Number(d.romanaPeople) || 1))) : 1;
   const romanaShares = splitMode === 'romana' ? Math.max(1, Math.min(romanaPeople, Math.floor(Number(d.romanaShares) || 1))) : 1;
   const rawSumup = d.sumupPos && typeof d.sumupPos === 'object' ? d.sumupPos : undefined;
   const sumupPos = rawSumup
     ? {
         ...(typeof rawSumup.txCode === 'string' && rawSumup.txCode.trim() ? { txCode: rawSumup.txCode.trim().slice(0, 80) } : {}),
         ...(typeof rawSumup.foreignTxId === 'string' && rawSumup.foreignTxId.trim() ? { foreignTxId: rawSumup.foreignTxId.trim().slice(0, 80) } : {}),
         ...(Number.isFinite(Number(rawSumup.expectedAmount)) && Number(rawSumup.expectedAmount) > 0
           ? { expectedAmount: Math.round(Number(rawSumup.expectedAmount) * 100) / 100 }
           : {}),
       }
     : undefined;
   return {
     id: d.id,
     revision: d.revision,
     method: d.method,
     splitMode,
     selections,
     romanaPeople,
     romanaShares,
     discountType,
     discountValue: Math.round(discountValue * 100) / 100,
     fee: Math.round(fee * 100) / 100,
     note: String(d.note ?? '').trim().slice(0, 160),
     ...(sumupPos ? { sumupPos } : {}),
   };
 })
 .handler(async ({ data }) => {
   const db = await cashDb();
   if (data.sumupPos) {
     const { readSumupRow, verifySumupTransaction } = await import('@/lib/sumup.server');
     const row = await readSumupRow();
     if (!row?.api_key) {
       throw new Error('Chiave API SumUp non configurata: impossibile verificare la transazione POS lato server.');
     }
     const check = await verifySumupTransaction(row.api_key, data.sumupPos);
     if (!check.ok) throw new Error(check.error);
   }
   const { currentVenueId } = await import('@/lib/venue.server');
   const { data: result, error } = await db.rpc('record_cash_payment_v2', {
     p_venue: await currentVenueId(),
     p_tab: data.id,
     p_revision: data.revision,
     p_method: data.method,
     p_split_mode: data.splitMode,
     p_selections: data.selections,
     p_romana_people: data.romanaPeople,
     p_romana_shares: data.romanaShares,
     p_discount_type: data.discountType,
     p_discount_value: data.discountValue,
     p_fee: data.fee,
     p_note: data.note,
   });
   if (error || !result) throw new Error(/modificato altrove/i.test(error?.message ?? '') ? 'Conto modificato altrove. Riaprilo dagli ordini aperti prima di riprovare.' : (error?.message || 'Pagamento non registrato.'));
   const r = result as Record<string, unknown>;
   const amount = Number(r['amount'] ?? 0);
   if (!Number.isFinite(amount) || amount < 0) throw new Error('Pagamento non registrato.');
   const remaining = Number(r['remaining'] ?? 0);
   const resultItems = Array.isArray(r['items']) ? r['items'] as CashLine[] : [];
   let sentToKitchen = Boolean(r['sentToKitchen']);
   let alreadyInKitchen = false;
   let kitchenOrderNumber: number | null = null;
   let kitchenTicket: CashPaymentResult['kitchenTicket'];

   if (remaining <= 0) {
    const { bumpVenueUsage } = await import('@/lib/usage-metrics.server');
    await bumpVenueUsage(await currentVenueId(), 'cassa_banco', { tabCloses: 1 });
     const tabCheck = await db
       .from('cash_tabs')
       .select('id,order_id,kitchen_sent_at,kitchen_order_number,dine_option,label,customer_number,total,items')
       .eq('id', data.id)
       .maybeSingle();
     if (tabCheck.data) {
       const row = tabCheck.data;
       const venueId = await currentVenueId();
       const paymentsSum = await db.from('cash_payments').select('amount,discount').eq('tab_id', data.id);
       const paidTotal = Math.round((paymentsSum.data ?? []).reduce((s, p) => s + Number(p.amount ?? 0), 0) * 100) / 100;
       const totalDisc = Math.round((paymentsSum.data ?? []).reduce((s, p) => s + Number(p.discount ?? 0), 0) * 100) / 100;
       let mainOrderId = row.order_id ?? null;
       kitchenOrderNumber = row.kitchen_order_number != null ? Number(row.kitchen_order_number) : null;
       if (sentToKitchen && mainOrderId) {
         // Ordine del Totem appena liberato dal pagamento: la comanda intera parte adesso.
         if (resultItems.length > 0) {
           const ord = await db.from('orders').select('id,order_number,dine_option,total,created_at,items').eq('id', mainOrderId).maybeSingle();
           if (ord.data) {
             kitchenOrderNumber = Number(ord.data.order_number);
             kitchenTicket = {
               id: ord.data.id,
               order_number: kitchenOrderNumber,
               dine_option: ord.data.dine_option,
               total: Number(ord.data.total),
               created_at: ord.data.created_at,
               items: (Array.isArray(ord.data.items) ? ord.data.items : []) as unknown as ReturnType<typeof cashLinesToOrderItems>,
             };
           }
         }
       } else if (resultItems.length > 0) {
         // Tutto ciò che non è ancora partito va in Cucina con il saldo: prima comanda oppure mini-comanda agganciata.
         const { sendPendingToKitchen } = await import('@/lib/cash-kitchen.server');
         const sent = await sendPendingToKitchen(db, venueId, {
           id: row.id,
           order_id: mainOrderId,
           kitchen_order_number: kitchenOrderNumber,
           kitchen_sent_at: row.kitchen_sent_at ?? null,
           dine_option: row.dine_option,
           label: row.label,
           customer_number: Number(row.customer_number),
           total: Number(row.total ?? 0),
           items: Array.isArray(row.items) ? (row.items as unknown as CashLine[]) : resultItems,
         }, mainOrderId ? {} : { paid: { at: String(r['createdAt'] ?? new Date().toISOString()), method: orderPaymentMethod(data.method as CashMethod), total: paidTotal, discount: totalDisc } }).catch(() => null);
         if (sent) {
           sentToKitchen = true;
           kitchenOrderNumber = sent.ticket.order_number;
           kitchenTicket = sent.ticket;
           if (!sent.addition) mainOrderId = sent.ticket.id;
         } else {
           alreadyInKitchen = Boolean(row.kitchen_sent_at);
         }
       }
       if (mainOrderId) {
         // Le comande agganciate tengono il proprio importo: la comanda principale porta solo il resto dell'incasso.
         const extras = await db.from('orders').select('id,total').eq('cash_tab_id', data.id).neq('status', 'cancelled');
         const extraSum = (extras.data ?? []).filter(o => o.id !== mainOrderId).reduce((s, o) => s + Number(o.total ?? 0), 0);
         if (extraSum > 0) await db.from('orders').update({ total: Math.max(0, Math.round((paidTotal - extraSum) * 100) / 100) }).eq('id', mainOrderId);
       }
     }
   }

   return {
     amount,
     subtotal: Number(r['subtotal'] ?? amount),
     discount: Number(r['discount'] ?? 0),
     fee: Number(r['fee'] ?? 0),
     method: String(r['method'] ?? data.method),
     splitMode: (r['splitMode'] === 'genovese' || r['splitMode'] === 'romana' ? r['splitMode'] : 'full') as PaymentSplitMode,
     note: String(r['note'] ?? ''),
     revision: Number(r['revision'] ?? data.revision + 1),
     paymentId: String(r['paymentId'] ?? ''),
     createdAt: String(r['createdAt'] ?? new Date().toISOString()),
     remaining,
     paidPartial: Number(r['paidPartial'] ?? 0),
     lines: Array.isArray(r['lines']) ? r['lines'] as CashLine[] : [],
     items: resultItems,
     sentToKitchen,
     alreadyInKitchen,
     kitchenOrderNumber,
     ...(kitchenTicket ? { kitchenTicket } : {}),
   } satisfies CashPaymentResult;
 });

export const setCashPaymentFiscal = createServerFn({ method: 'POST' })
  .inputValidator((d: { paymentId: string; status: CashFiscalStatus; document?: string; kind?: CashFiscalTarget }) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(d?.paymentId ?? ''))) throw new Error('Incasso non valido.');
    const status = cleanCashFiscalStatus(d.status);
    if (!status) throw new Error('Stato scontrino non valido.');
    return { paymentId: d.paymentId, status, document: String(d.document ?? '').slice(0, 60), kind: cleanCashFiscalTarget(d.kind) };
  })
  .handler(async ({ data }) => {
    const db = await cashDb();
    if (data.kind === 'table') {
      const table = await db.from('restaurant_tabs').select('id,fiscal_status').eq('id', data.paymentId).not('closed_at', 'is', null).maybeSingle();
      if (table.error || !table.data) throw new Error('Tavolo chiuso non trovato.');
      const tableStatus = nextCashFiscalStatus(cleanCashFiscalStatus(table.data.fiscal_status), data.status);
      if (tableStatus !== data.status) return { status: tableStatus };
      const { error: tableError } = await db.from('restaurant_tabs').update({
        fiscal_status: tableStatus,
        ...(tableStatus === 'emitted' ? { fiscal_document: data.document || null, fiscal_at: new Date().toISOString() } : {}),
      }).eq('id', data.paymentId);
      if (tableError) throw new Error('Stato dello scontrino non salvato.');
      return { status: tableStatus };
    }
    const current = await db.from('cash_payments').select('id,fiscal_status').eq('id', data.paymentId).maybeSingle();
    if (current.error || !current.data) throw new Error('Incasso non trovato.');
    const status = nextCashFiscalStatus(cleanCashFiscalStatus(current.data.fiscal_status), data.status);
    if (status !== data.status) return { status };
    const { error } = await db.from('cash_payments').update({
      fiscal_status: status,
      ...(status === 'emitted' ? { fiscal_document: data.document || null, fiscal_at: new Date().toISOString() } : {}),
    }).eq('id', data.paymentId);
    if (error) throw new Error('Stato dello scontrino non salvato.');
    return { status };
  });

/* Corregge il metodo di una vendita già incassata (errore di battitura): cambia solo la voce di conteggio, mai gli importi. */
export const changeCashPaymentMethod = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string; kind?: CashMethodTarget; method: CashMethod }) => {
    if (!/^[0-9a-f-]{36}$/i.test(String(d?.id ?? ''))) throw new Error('Vendita non valida.');
    const method = cleanCashMethod(d?.method);
    if (!method) throw new Error('Metodo di pagamento non valido.');
    return { id: d.id, kind: cleanCashMethodTarget(d?.kind), method };
  })
  .handler(async ({ data }) => {
    const db = await backOfficeCashDb();
    const allowed = (current: string, voided: boolean) =>
      changeableCashMethods({ kind: data.kind, method: current, voided: voided ? true : null }).includes(data.method);
    if (data.kind === 'table') {
      const table = await db.from('restaurant_tabs').select('id,payment_method').eq('id', data.id).not('closed_at', 'is', null).maybeSingle();
      if (table.error || !table.data) throw new Error('Tavolo chiuso non trovato.');
      if (!allowed(table.data.payment_method === 'card' ? 'carta' : 'contanti', false)) throw new Error('Per i tavoli della Sala puoi scegliere solo Contanti o Carta.');
      const next = orderPaymentMethod(data.method);
      const { error } = await db.from('restaurant_tabs').update({ payment_method: next }).eq('id', data.id);
      if (error) throw new Error('Metodo di pagamento non salvato.');
      const { error: ordersError } = await db.from('orders').update({ payment_method: next }).eq('tab_id', data.id).not('paid_at', 'is', null);
      if (ordersError) throw new Error('Metodo di pagamento non salvato sulle comande del tavolo.');
      return { method: data.method };
    }
    if (data.kind === 'order') {
      const [order, voids] = await Promise.all([
        db.from('orders').select('id,payment_method').eq('id', data.id).not('paid_at', 'is', null).neq('status', 'cancelled').maybeSingle(),
        db.from('cash_receipt_voids').select('id').eq('order_id', data.id).limit(1),
      ]);
      if (order.error || voids.error || !order.data) throw new Error('Ordine incassato non trovato.');
      if ((voids.data ?? []).length > 0) throw new Error('Questa vendita ha un annullo: il metodo non si può più cambiare.');
      if (!allowed(order.data.payment_method === 'card' ? 'carta' : 'contanti', false)) throw new Error('Per gli ordini del Totem puoi scegliere solo Contanti o Carta.');
      const { error } = await db.from('orders').update({ payment_method: orderPaymentMethod(data.method) }).eq('id', data.id);
      if (error) throw new Error('Metodo di pagamento non salvato.');
      return { method: data.method };
    }
    const [payment, voids] = await Promise.all([
      db.from('cash_payments').select('id,tab_id,method').eq('id', data.id).maybeSingle(),
      db.from('cash_receipt_voids').select('id').eq('payment_id', data.id).limit(1),
    ]);
    if (payment.error || voids.error || !payment.data) throw new Error('Incasso non trovato.');
    if ((voids.data ?? []).length > 0) throw new Error('Questa vendita ha un annullo: il metodo non si può più cambiare.');
    if (!allowed(payment.data.method, false)) throw new Error('La vendita è già registrata con questo metodo.');
    const { error } = await db.from('cash_payments').update({ method: data.method }).eq('id', data.id);
    if (error) throw new Error('Metodo di pagamento non salvato.');
    /* La comanda collegata segue l'ultimo incasso, come al momento del pagamento. */
    const tab = await db.from('cash_tabs').select('order_id').eq('id', payment.data.tab_id).maybeSingle();
    if (tab.data?.order_id) await db.from('orders').update({ payment_method: orderPaymentMethod(data.method) }).eq('id', tab.data.order_id);
    return { method: data.method };
  });

export type CashSoldEntry = {
  id: string;
  kind: 'payment' | 'order' | 'table';
  source: 'banco' | 'totem' | 'sala';
  reference: string;
  dineOption: string;
  method: string;
  amount: number;
  discount: number;
  fee: number;
  paidAt: string;
  items: CashLine[];
  voided?: ReceiptVoid | null;
  fiscalStatus?: CashFiscalStatus | null;
  fiscalDocument?: string;
};

const validateIsoRange = (d: { fromIso: string; toIso: string }) => {
  const from = Date.parse(d?.fromIso ?? '');
  const to = Date.parse(d?.toIso ?? '');
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from > 370 * 86400 * 1000) {
    throw new Error('Intervallo di date non valido.');
  }
  return { fromIso: new Date(from).toISOString(), toIso: new Date(to).toISOString() };
};

export const cashSoldHistory = createServerFn({ method: 'GET' })
  .inputValidator(validateIsoRange)
  .handler(async ({ data }): Promise<CashSoldEntry[]> => {
    const db = await backOfficeCashDb();
    const [paymentsRes, ordersRes, salaTabsRes] = await Promise.all([
      db.from('cash_payments').select('id,tab_id,amount,subtotal,discount,fee,method,split_mode,note,lines,created_at,fiscal_status,fiscal_document').gte('created_at', data.fromIso).lte('created_at', data.toIso).order('created_at', { ascending: false }).limit(500),
      db.from('orders').select('id,order_number,dine_option,items,total,discount,payment_method,paid_at,created_at,tab_id').not('paid_at', 'is', null).neq('status', 'cancelled').gte('paid_at', data.fromIso).lte('paid_at', data.toIso).order('paid_at', { ascending: false }).limit(500),
      db.from('restaurant_tabs').select('id,label,covers,cover_price,payment_method,total,closed_at,fiscal_status,fiscal_document').not('closed_at', 'is', null).gte('closed_at', data.fromIso).lte('closed_at', data.toIso).order('closed_at', { ascending: false }).limit(500),
    ]);
    if (paymentsRes.error || ordersRes.error || salaTabsRes.error) throw new Error('Impossibile leggere la cronologia venduti.');
    const tabIds = [...new Set((paymentsRes.data ?? []).map(p => p.tab_id))];
    const tabsRes = tabIds.length
      ? await db.from('cash_tabs').select('id,order_id,source,label,customer_number,dine_option,items,discount_type,discount_value,fee,total').in('id', tabIds)
      : { data: [], error: null };
    if (tabsRes.error) throw new Error('Impossibile leggere i dettagli dei conti.');
    const tabMap = new Map((tabsRes.data ?? []).map(t => [t.id, t]));
    const paidViaCashOrderIds = new Set((tabsRes.data ?? []).map(t => t.order_id).filter((x): x is string => Boolean(x)));
    const paymentIds = (paymentsRes.data ?? []).map(p => p.id);
    const standaloneOrderIds = (ordersRes.data ?? []).filter(o => !paidViaCashOrderIds.has(o.id)).map(o => o.id);
    const [paymentVoidsRes, orderVoidsRes] = await Promise.all([
      paymentIds.length
        ? db.from('cash_receipt_voids').select('id,payment_id,order_id,status,mode,amount,method,reason,reference,confirmed_at,evidence').in('payment_id', paymentIds)
        : { data: [], error: null },
      standaloneOrderIds.length
        ? db.from('cash_receipt_voids').select('id,payment_id,order_id,status,mode,amount,method,reason,reference,confirmed_at,evidence').in('order_id', standaloneOrderIds)
        : { data: [], error: null },
    ]);
    if (paymentVoidsRes.error || orderVoidsRes.error) throw new Error('Impossibile verificare gli annulli scontrino.');
    const voidByPayment = new Map((paymentVoidsRes.data ?? []).filter(v => v.payment_id).map(v => [String(v.payment_id), receiptVoidFromRow(v as unknown as Record<string, unknown>)]));
    const voidByOrder = new Map((orderVoidsRes.data ?? []).filter(v => v.order_id).map(v => [String(v.order_id), receiptVoidFromRow(v as unknown as Record<string, unknown>)]));

    const bankEntries: CashSoldEntry[] = (paymentsRes.data ?? []).map(p => {
      const tab = tabMap.get(p.tab_id);
      const savedLines = Array.isArray(p.lines) && (p.lines as unknown[]).length > 0 ? (p.lines as unknown as CashLine[]) : null;
      const items = savedLines ?? (Array.isArray(tab?.items) ? (tab.items as unknown as CashLine[]) : []);
      const sub = cashTotal(items);
      const disc = Number(p.discount ?? 0) > 0
        ? Number(p.discount)
        : (tab ? computeCashTotals(sub, cleanTabDiscountType(tab.discount_type), Number(tab.discount_value ?? 0), Number(tab.fee ?? 0)).discount : 0);
      const baseRef = tab ? cashReference(tab.label, Number(tab.customer_number ?? 0)) : 'Conto banco';
      return {
        id: p.id,
        kind: 'payment',
        source: tab?.source === 'totem' ? 'totem' : 'banco',
        reference: p.note ? `${baseRef} · ${p.note}` : baseRef,
        dineOption: tab?.dine_option ?? 'qui',
        method: p.method,
        amount: Number(p.amount),
        discount: disc,
        fee: Number(p.fee ?? 0) > 0 ? Number(p.fee) : Number(tab?.fee ?? 0),
        paidAt: p.created_at,
        items,
        voided: voidByPayment.get(p.id) ?? null,
        fiscalStatus: cleanCashFiscalStatus(p.fiscal_status),
        fiscalDocument: String(p.fiscal_document ?? ''),
      };
    });

    /* Tavoli chiusi dalla Sala: una sola vendita per tavolo (comande + coperto), come lo scontrino emesso alla chiusura.
       Se una comanda del tavolo ha un annullo registrato, il tavolo resta diviso per comanda come prima. */
    const salaOrders = new Map<string, NonNullable<typeof ordersRes.data>>();
    for (const o of ordersRes.data ?? []) {
      if (!o.tab_id || paidViaCashOrderIds.has(o.id)) continue;
      salaOrders.set(o.tab_id, [...(salaOrders.get(o.tab_id) ?? []), o]);
    }
    const groupedOrderIds = new Set<string>();
    const salaEntries: CashSoldEntry[] = [];
    for (const t of salaTabsRes.data ?? []) {
      const mine = [...(salaOrders.get(t.id) ?? [])].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      const amount = Number(t.total ?? 0);
      if (!(amount > 0) || mine.some(o => voidByOrder.has(o.id))) continue;
      mine.forEach(o => groupedOrderIds.add(o.id));
      const covers = Number(t.covers ?? 0);
      const coverPrice = Number(t.cover_price ?? 0);
      salaEntries.push({
        id: t.id,
        kind: 'table',
        source: 'sala',
        reference: /^\d+$/.test(t.label) ? `Tavolo ${t.label}` : t.label,
        dineOption: 'qui',
        method: t.payment_method === 'card' ? 'carta' : 'contanti',
        amount,
        discount: 0,
        fee: 0,
        paidAt: t.closed_at ?? new Date().toISOString(),
        items: [
          ...mine.flatMap(o => cashTotemTab({ ...o, items: Array.isArray(o.items) ? o.items : [] }).items),
          ...(covers > 0 && coverPrice > 0 ? [{ id: `coperto-${t.id}`, productId: '', name: 'Coperto', price: coverPrice, qty: covers, note: '' }] : []),
        ],
        voided: null,
        fiscalStatus: cleanCashFiscalStatus(t.fiscal_status),
        fiscalDocument: String(t.fiscal_document ?? ''),
      });
    }

    const totemEntries: CashSoldEntry[] = (ordersRes.data ?? []).filter(o => !paidViaCashOrderIds.has(o.id) && !groupedOrderIds.has(o.id)).map(o => ({
      id: o.id,
      kind: 'order',
      source: 'totem',
      reference: `Ordine ${formatOrderNumber(o.order_number)}`,
      dineOption: o.dine_option,
      method: o.payment_method === 'card' ? 'carta' : o.payment_method === 'cash' ? 'contanti' : String(o.payment_method ?? 'contanti'),
      amount: Number(o.total),
      discount: Number(o.discount ?? 0),
      fee: 0,
      paidAt: o.paid_at ?? o.created_at,
      items: cashTotemTab({ ...o, items: Array.isArray(o.items) ? o.items : [] }).items,
      voided: voidByOrder.get(o.id) ?? null,
    }));

    return [...bankEntries, ...salaEntries, ...totemEntries].sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));
  });

export type CashArchivedEntry = {
  id: string;
  kind: 'tab' | 'order';
  source: 'banco' | 'totem';
  reference: string;
  dineOption: string;
  total: number;
  archivedAt: string;
  items: CashLine[];
};

export const cashArchivedHistory = createServerFn({ method: 'GET' })
  .inputValidator(validateIsoRange)
  .handler(async ({ data }): Promise<CashArchivedEntry[]> => {
    const db = await backOfficeCashDb();
    const [tabsRes, cancelledOrdersRes] = await Promise.all([
      db.from('cash_tabs')
        .select('id,order_id,source,label,customer_number,dine_option,items,total,closed_at')
        .not('closed_at', 'is', null)
        .gte('closed_at', data.fromIso)
        .lte('closed_at', data.toIso)
        .order('closed_at', { ascending: false })
        .limit(300),
      db.from('orders')
        .select('id,order_number,dine_option,items,total,created_at')
        .eq('status', 'cancelled')
        .is('paid_at', null)
        .gte('created_at', data.fromIso)
        .lte('created_at', data.toIso)
        .order('created_at', { ascending: false })
        .limit(300),
    ]);
    if (tabsRes.error || cancelledOrdersRes.error) throw new Error('Impossibile leggere i conti archiviati.');
    const closedTabs = tabsRes.data ?? [];
    const tabIds = closedTabs.map(t => t.id);
    const paidTabsRes = tabIds.length
      ? await db.from('cash_payments').select('tab_id').in('tab_id', tabIds)
      : { data: [], error: null };
    if (paidTabsRes.error) throw new Error('Impossibile verificare i pagamenti dei conti archiviati.');
    const paidTabIds = new Set((paidTabsRes.data ?? []).map(p => p.tab_id));
    const unpaidTabs = closedTabs.filter(t => !paidTabIds.has(t.id));
    const linkedOrderIds = new Set(closedTabs.map(t => t.order_id).filter((x): x is string => Boolean(x)));

    const tabEntries: CashArchivedEntry[] = unpaidTabs.map(t => ({
      id: t.id,
      kind: 'tab',
      source: t.source === 'totem' ? 'totem' : 'banco',
      reference: cashReference(t.label, Number(t.customer_number ?? 0)),
      dineOption: t.dine_option ?? 'qui',
      total: Number(t.total ?? 0),
      archivedAt: t.closed_at ?? new Date().toISOString(),
      items: Array.isArray(t.items) ? (t.items as unknown as CashLine[]) : [],
    }));

    const orderEntries: CashArchivedEntry[] = (cancelledOrdersRes.data ?? [])
      .filter(o => !linkedOrderIds.has(o.id))
      .map(o => ({
        id: o.id,
        kind: 'order',
        source: 'totem',
        reference: `Ordine ${formatOrderNumber(o.order_number)}`,
        dineOption: o.dine_option,
        total: Number(o.total ?? 0),
        archivedAt: o.created_at,
        items: cashTotemTab({ ...o, items: Array.isArray(o.items) ? o.items : [] }).items,
      }));

    return [...tabEntries, ...orderEntries].sort((a, b) => Date.parse(b.archivedAt) - Date.parse(a.archivedAt));
  });

export const cashReorderReport = createServerFn({ method: 'GET' })
  .inputValidator(validateIsoRange)
  .handler(async ({ data }): Promise<ReorderReport> => {
    const db = await backOfficeCashDb();
    const [catsRes, prodsRes, delivRes, paymentsRes, ordersRes] = await Promise.all([
      db.from('menu_categories').select('id,name').limit(300),
      db.from('menu_products').select('id,category_id,name,description,ingredients,combo_name').limit(1500),
      db.from('cash_delivery_products').select('id,category,name,description').limit(1500),
      db.from('cash_payments').select('tab_id').gte('created_at', data.fromIso).lte('created_at', data.toIso).limit(2000),
      db.from('orders').select('id,items').in('status', ['preparing', 'ready', 'done']).is('cash_tab_id', null).gte('created_at', data.fromIso).lte('created_at', data.toIso).limit(2000),
    ]);
    if (catsRes.error || prodsRes.error || delivRes.error || paymentsRes.error || ordersRes.error) {
      throw new Error('Impossibile calcolare il report riordino.');
    }
    const tabIds = [...new Set((paymentsRes.data ?? []).map(p => p.tab_id))];
    const tabsRes = tabIds.length
      ? await db.from('cash_tabs').select('id,order_id,items').in('id', tabIds)
      : { data: [], error: null };
    if (tabsRes.error) throw new Error('Impossibile leggere i conti venduti.');
    const paidViaCashOrderIds = new Set((tabsRes.data ?? []).map(t => t.order_id).filter((x): x is string => Boolean(x)));
    const standaloneOrders = (ordersRes.data ?? []).filter(o => !paidViaCashOrderIds.has(o.id));

    const categories: ReorderCatalogCategory[] = (catsRes.data ?? []).map(c => ({ id: c.id, name: c.name }));
    const catNameById = new Map(categories.map(c => [c.id, c.name]));
    const products: ReorderCatalogProduct[] = [
      ...(prodsRes.data ?? []).map(p => ({
        id: p.id,
        name: p.name,
        categoryName: catNameById.get(p.category_id) ?? '',
        description: String(p.description ?? ''),
        ingredients: Array.isArray(p.ingredients) ? p.ingredients.map(String) : [],
        comboName: String(p.combo_name ?? ''),
      })),
      ...(delivRes.data ?? []).map(d => ({
        id: d.id,
        name: d.name,
        categoryName: String(d.category ?? ''),
        description: String(d.description ?? ''),
        ingredients: [],
      })),
    ];

    const soldLines = [
      ...(tabsRes.data ?? []).flatMap(t => extractPaidCashLines(t.items)),
      ...standaloneOrders.flatMap(o => extractOrderSoldLines(o.items)),
    ];
    return computeReorderReport(soldLines, products, categories, tabIds.length + standaloneOrders.length);
  });

export type OpenAccountsSummary = {
  cashTabsCount: number;
  salaTabsCount: number;
  totalOpen: number;
  sampleLabels: string[];
  hasTotem?: boolean;
  totemSyncEnabled?: boolean;
};

export const openAccountsForClose = createServerFn({ method: 'GET' }).handler(async (): Promise<OpenAccountsSummary> => {
  const db = await cashDb();
  const [cashRes, salaRes, licRes] = await Promise.all([
    db.from('cash_tabs').select('id,label,customer_number').is('closed_at', null).order('updated_at', { ascending: false }).limit(200),
    db.from('restaurant_tabs').select('id,label').is('closed_at', null).order('opened_at', { ascending: true }).limit(200),
    db.from('license').select('mode,cash_mode,cash_totem_sync').single(),
  ]);
  if (cashRes.error || salaRes.error) throw new Error('Impossibile verificare i conti aperti.');
  const cashRows = cashRes.data ?? [];
  const salaRows = salaRes.data ?? [];
  const sampleLabels = [
    ...cashRows.slice(0, 5).map(r => (r.label && r.label.trim()) || `Conto #${formatOrderNumber(r.customer_number)}`),
    ...salaRows.slice(0, 5).map(r => (/^\d+$/.test(r.label) ? `Tavolo ${r.label}` : r.label)),
  ].slice(0, 6);
  return {
    cashTabsCount: cashRows.length,
    salaTabsCount: salaRows.length,
    totalOpen: cashRows.length + salaRows.length,
    sampleLabels,
    hasTotem: hasVenueTotem(licRes.data?.mode, licRes.data?.cash_mode),
    totemSyncEnabled: Boolean(licRes.data?.cash_totem_sync),
  };
});

export const completeCashClose = createServerFn({ method: 'POST' })
  .inputValidator((d: { resetOrderNumber?: boolean; secure?: boolean; partitioned?: boolean }) => ({
    resetOrderNumber: Boolean(d?.resetOrderNumber),
    secure: Boolean(d?.secure),
    partitioned: Boolean(d?.partitioned),
  }))
  .handler(async ({ data }) => {
    const { requireManager } = await import('@/lib/staff.server');
    await requireManager();
    const db = await cashDb();
    const { data: lic } = await db.from('license').select('mode,cash_mode').single();
    let orderNumberReset = false;
    if (data.resetOrderNumber && hasVenueTotem(lic?.mode, lic?.cash_mode)) {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const vid = await (await import('@/lib/venue.server')).currentVenueId();
      const { error } = await supabaseAdmin.rpc('staff_set_order_number_v', { v: vid, next_number: RESET_ORDER_NUMBER });
      if (!error) orderNumberReset = true;
    }
    {
      // Il riferimento «Cliente N» riparte da 1 a ogni chiusura, insieme al numero del Totem.
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const vid = await (await import('@/lib/venue.server')).currentVenueId();
      await supabaseAdmin.rpc('cash_reset_customer_number_v', { v: vid });
    }
    await db.from('license').update({ cash_is_open: false });
    const { useSession } = await import('@tanstack/react-start/server');
    const { staffSessionConfig } = await import('@/lib/staff.server');
    const s = await useSession(staffSessionConfig({ secure: data.secure, partitioned: data.partitioned }));
    await s.clear();
    return { ok: true as const, orderNumberReset };
  });
