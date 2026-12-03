import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { cashTotal, cleanCashMode, priceCashLines, validCashColor, type CashLine, type CashTab } from '@/lib/cash-bank';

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
  const [tabs, products] = await Promise.all([
    db.from('cash_tabs').select('id,label,dine_option,items,total,revision,updated_at').is('closed_at', null).order('updated_at', { ascending: false }).limit(200),
    db.from('menu_products').select('id,cash_color').order('position').limit(1000),
  ]);
  if (tabs.error || products.error) throw new Error('Impossibile leggere i conti aperti.');
  return { tabs: (tabs.data ?? []).map(t => ({ ...t, total: Number(t.total), items: t.items as unknown as CashLine[] })) as CashTab[], colors: Object.fromEntries((products.data ?? []).map(p => [p.id, p.cash_color])) as Record<string, string> };
});
export const saveCashTab = createServerFn({ method: 'POST' })
 .inputValidator((d: { id: string; revision: number; label: string; dineOption: string; items: CashLine[] }) => {
   if (!/^[a-f0-9-]{36}$/i.test(d.id) || !Number.isInteger(d.revision) || d.revision < 0 || !['qui','asporto'].includes(d.dineOption)) throw new Error('Conto non valido.');
   return d;
 }).handler(async ({ data }) => {
   const db = await cashDb();
   const ids = [...new Set(data.items.map(i => i.productId))];
   const { data: products, error } = await db.from('menu_products').select('id,name,price,sold_out').eq('active', true).in('id', ids);
   if (error) throw new Error('Prodotti non disponibili.');
   const items = priceCashLines(data.items, products ?? []);
   const row = { label: String(data.label).trim().slice(0,80) || 'Conto banco', dine_option: data.dineOption, items, total: cashTotal(items), updated_at: new Date().toISOString(), revision: data.revision + 1 };
   const { currentVenueId } = await import('@/lib/venue.server');
   const result = data.revision === 0
     ? await db.from('cash_tabs').insert({ ...row, id: data.id, venue_id: await currentVenueId() }).select('id').single()
     : await db.from('cash_tabs').update(row).eq('id', data.id).eq('revision', data.revision).is('closed_at', null).select('id').maybeSingle();
   if (result.error || !result.data) throw new Error('Conto modificato altrove o già salvato. Riaprilo dagli ordini aperti prima di riprovare.');
   return { id: result.data.id, revision: row.revision };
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
