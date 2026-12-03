import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { cashReference, cashTotal, cleanCashMode, priceCashLines, validCashColor, type CashCustomCategory, type CashIngredient, type CashLine, type CashTab } from '@/lib/cash-bank';
import { deliveryCatalog, type DeliveryProduct } from '@/lib/deliveroo';
import { cleanComboPrice, cleanExtras, cleanGroups, cleanMaxExtras } from '@/lib/options';

const cashDb = createServerOnlyFn(async () => {
  const { requireStaff } = await import('@/lib/staff.server');
  await requireStaff();
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off') throw new Error('Cassa Banco non abilitata per questo locale.');
  if (data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) throw new Error('Licenza del locale scaduta.');
  return db;
});
export const cashStatus = createServerFn({ method: 'GET' }).handler(async () => {
  const { staffStatus } = await import('@/lib/staff.server');
  const staff = await staffStatus();
  if (!staff.unlocked) return { unlocked: false, enabled: false, name: '' };
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data } = await db.from('license').select('cash_mode,business_name,status,expires_at').single();
  return { unlocked: true, enabled: cleanCashMode(data?.cash_mode) !== 'off' && data?.status !== 'expired' && (!data?.expires_at || data.expires_at >= new Date().toISOString().slice(0, 10)), name: data?.business_name ?? '' };
});
export const cashData = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await cashDb();
  const [tabs, products, latest, delivery] = await Promise.all([
    db.from('cash_tabs').select('id,label,dine_option,items,total,revision,updated_at,people,customer_number').is('closed_at', null).order('updated_at', { ascending: false }).limit(200),
    db.from('menu_products').select('id,cash_color').order('position').limit(1000),
    db.from('cash_tabs').select('customer_number').order('customer_number', {ascending:false}).limit(1),
    db.from('cash_delivery_products').select('id,category,name,description,price,position,active,choice_groups').order('position').limit(1000),
  ]);
  if (tabs.error || products.error || latest.error || delivery.error) throw new Error('Impossibile leggere i conti aperti.');
  return { delivery: (delivery.data ?? []).map(r => ({ ...r, price: r.price === null ? null : Number(r.price) })) satisfies DeliveryProduct[], nextNumber: Number(latest.data?.[0]?.customer_number ?? 0)+1, tabs: (tabs.data ?? []).map(t => ({ ...t, customer_number:Number(t.customer_number), total: Number(t.total), items: t.items as unknown as CashLine[] })) as CashTab[], colors: Object.fromEntries((products.data ?? []).map(p => [p.id, p.cash_color])) as Record<string, string> };
});
export const saveCashTab = createServerFn({ method: 'POST' })
 .inputValidator((d: { id: string; revision: number; label: string; dineOption: string; items: CashLine[]; people?: number | null }) => {
   if (!/^[a-f0-9-]{36}$/i.test(d.id) || !Number.isInteger(d.revision) || d.revision < 0 || !['qui','asporto'].includes(d.dineOption)) throw new Error('Conto non valido.');
   if (d.people != null && (!Number.isInteger(d.people) || d.people < 1)) throw new Error('Numero di persone non valido.');
   return d;
 }).handler(async ({ data }) => {
   const db = await cashDb();
   const [productsRes, ingredientsRes, categoriesRes, deliveryRes] = await Promise.all([
     db.from('menu_products').select('id,name,price,sold_out,ingredients,description,food_tags,extras,max_extras,choice_groups,combo_items,combo_price,combo_name,combo_alts,combo_groups,combo_extras').eq('active', true).limit(1000),
     db.from('menu_ingredients').select('id,name,kind,price,available').limit(1000),
     data.items.some(i => i.customCategoryId)
       ? db.from('menu_categories').select('id,name,custom_kind,custom_price,custom_title,custom_excluded').limit(200)
       : Promise.resolve({ data: [], error: null }),
     db.from('cash_delivery_products').select('id,category,name,description,price,position,active,choice_groups').order('position').limit(1000),
   ]);
   if (deliveryRes.error) throw new Error('Listino Deliveroo non disponibile.');
   const deliveryProducts = deliveryCatalog((deliveryRes.data ?? []).map(r => ({ ...r, price: r.price === null ? null : Number(r.price) }))).products;
   const deliveryCount = data.items.filter(i => deliveryProducts.some(p => p.id === i.productId)).length;
   if (deliveryCount && deliveryCount !== data.items.length) throw new Error('Non è possibile mischiare prodotti Deliveroo con prodotti del locale nello stesso conto.');
   if (deliveryCount > 0 && data.dineOption !== 'asporto') throw new Error('Gli ordini Deliveroo sono esclusivamente da asporto.');
   if (productsRes.error) throw new Error('Prodotti non disponibili.');
   if (ingredientsRes.error) throw new Error('Ingredienti non disponibili.');
   if (categoriesRes.error) throw new Error('Categorie non disponibili.');
   const library: CashIngredient[] = (ingredientsRes.data ?? []).map(i => ({ id: i.id, name: i.name, price: Number(i.price), available: Boolean(i.available), kind: i.kind === 'dolce' ? 'dolce' : 'salato' }));
   const unavailable = library.filter(i => !i.available).map(i => i.name.toLowerCase());
   const customCats: CashCustomCategory[] = (categoriesRes.data ?? []).map(c => ({ id: c.id, name: c.name, custom_kind: (c.custom_kind === 'dolce' || c.custom_kind === 'salato' || c.custom_kind === 'entrambi' ? c.custom_kind : 'none'), custom_price: Number(c.custom_price ?? 0), custom_title: String(c.custom_title ?? ''), custom_excluded: Array.isArray(c.custom_excluded) ? c.custom_excluded.map(String) : [] }));
   const items = priceCashLines(data.items, [...deliveryProducts, ...(productsRes.data ?? []).map(p => ({ ...p, ingredients: Array.isArray(p.ingredients) ? p.ingredients.map(String) : [], food_tags: Array.isArray(p.food_tags) ? p.food_tags.map(String) : [], extras: cleanExtras(p.extras), max_extras: cleanMaxExtras(p.max_extras), choice_groups: cleanGroups(p.choice_groups), combo_items: Array.isArray(p.combo_items) ? p.combo_items.map(String) : [], combo_price: cleanComboPrice(p.combo_price), combo_name: String(p.combo_name ?? ''), combo_alts: Array.isArray(p.combo_alts) ? p.combo_alts.map(String) : [], combo_groups: cleanGroups(p.combo_groups), combo_extras: cleanExtras(p.combo_extras) }))], unavailable, library, customCats);
   let label = String(data.label).trim().slice(0,80);
   if (data.revision > 0 && !label) {
     const existing = await db.from('cash_tabs').select('customer_number').eq('id',data.id).maybeSingle();
     if (existing.error || !existing.data) throw new Error('Conto non disponibile.');
     label = cashReference('',Number(existing.data.customer_number));
   }
   const row = { label, ...(data.people !== undefined ? {people:data.people} : {}), dine_option: deliveryCount > 0 ? 'asporto' : data.dineOption, items, total: cashTotal(items), updated_at: new Date().toISOString(), revision: data.revision + 1 };
   const { currentVenueId } = await import('@/lib/venue.server');
   const result = data.revision === 0
     ? await db.from('cash_tabs').insert({ ...row, id: data.id, venue_id: await currentVenueId() }).select('id,label,customer_number').single()
     : await db.from('cash_tabs').update(row).eq('id', data.id).eq('revision', data.revision).is('closed_at', null).select('id,label,customer_number').maybeSingle();
   if (result.error || !result.data) throw new Error('Conto modificato altrove o già salvato. Riaprilo dagli ordini aperti prima di riprovare.');
   return { id: result.data.id, revision: row.revision, label:result.data.label, customerNumber:Number(result.data.customer_number) };
 });
export const saveCashColor = createServerFn({ method: 'POST' })
 .inputValidator((d: { productId: string; color: string }) => {
   if (!validCashColor(d.color)) throw new Error('Colore non valido.');
   return d;
 }).handler(async ({ data }) => {
   const db = await cashDb();
   const { data: product, error } = await db.from('menu_products').update({ cash_color: data.color }).eq('id', data.productId).select('id').maybeSingle();
   if (error || !product) throw new Error('Colore non salvato.');
   return { ok: true };
 });

export const archiveCashTab = createServerFn({ method: 'POST' })
 .inputValidator((d: { id: string; revision: number }) => d)
 .handler(async ({ data }) => {
   const db = await cashDb();
   const { data: tab, error } = await db.from('cash_tabs').update({ closed_at: new Date().toISOString() }).eq('id', data.id).eq('revision', data.revision).is('closed_at', null).select('id').maybeSingle();
   if (error || !tab) throw new Error('Conto modificato altrove. Riaprilo prima di archiviarlo.');
   return { ok: true };
 });

export type CashPaymentResult = { amount: number; method: string; revision: number; paymentId: string; createdAt: string; remaining: number; lines: CashLine[] };

// Incassa le righe non ancora pagate di un conto: l'importo nasce dai prezzi salvati
// nel conto e il pagamento viene registrato in un solo passaggio nel database.
export const payCashTab = createServerFn({ method: 'POST' })
 .inputValidator((d: { id: string; revision: number; method: string; lineIds: string[] }) => {
   if (!/^[a-f0-9-]{36}$/i.test(d.id) || !Number.isInteger(d.revision) || d.revision < 0) throw new Error('Conto non valido.');
   if (!['contanti', 'carta', 'deliveroo'].includes(d.method)) throw new Error('Metodo di pagamento non valido.');
   if (!Array.isArray(d.lineIds) || d.lineIds.length < 1 || d.lineIds.length > 200) throw new Error('Seleziona le righe da incassare.');
   return { id: d.id, revision: d.revision, method: d.method, lineIds: d.lineIds.map(String).slice(0, 200) };
 })
 .handler(async ({ data }) => {
   const db = await cashDb();
   const { currentVenueId } = await import('@/lib/venue.server');
   const { data: result, error } = await db.rpc('record_cash_payment', {
     p_venue: await currentVenueId(), p_tab: data.id, p_revision: data.revision, p_method: data.method, p_line_ids: data.lineIds,
   });
   if (error || !result) throw new Error(/modificato altrove/i.test(error?.message ?? '') ? 'Conto modificato altrove. Riaprilo dagli ordini aperti prima di riprovare.' : 'Pagamento non registrato.');
   const r = result as Record<string, unknown>;
   const amount = Number(r['amount'] ?? 0);
   if (!Number.isFinite(amount) || amount <= 0) throw new Error('Pagamento non registrato.');
   return {
     amount, method: String(r['method'] ?? data.method), revision: Number(r['revision'] ?? data.revision + 1),
     paymentId: String(r['paymentId'] ?? ''), createdAt: String(r['createdAt'] ?? new Date().toISOString()),
     remaining: Number(r['remaining'] ?? 0), lines: Array.isArray(r['lines']) ? r['lines'] as CashLine[] : [],
   } satisfies CashPaymentResult;
 });
