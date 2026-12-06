import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { queryOptions } from '@tanstack/react-query';
import type { DeliveryProduct } from './deliveroo';

const deliveryDb = createServerOnlyFn(async () => {
  await (await import('./staff.server')).requireStaff();
  return (await import('./venue.server')).venueAdmin();
});
export const deliveryData = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await deliveryDb();
  const { data, error } = await db.from('cash_delivery_products').select('id,platform,category,name,description,price,position,active,choice_groups').order('position').limit(1000);
  if (error) throw new Error('Listini delivery non disponibili.');
  return (data ?? []).map(r => ({ ...r, platform: r.platform === 'justeat' ? 'justeat' : 'deliveroo', price: r.price === null ? null : Number(r.price) })) satisfies DeliveryProduct[];
});
export const deliveryQueryOptions = queryOptions({ queryKey: ['deliveroo'], queryFn: () => deliveryData(), staleTime: 5000, refetchInterval: 10000 });
export const saveDeliveryProduct = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string; name: string; category: string; description: string; price: number | null; active: boolean }) => {
    if (!/^[a-f0-9-]{36}$/i.test(d.id) || !d.name.trim() || !d.category.trim()) throw new Error('Prodotto non valido.');
    if (d.price !== null && (!Number.isFinite(d.price) || d.price <= 0 || d.price > 9999)) throw new Error('Inserisci un prezzo maggiore di zero.');
    if (d.active && d.price === null) throw new Error('Inserisci il prezzo prima di attivare il prodotto.');
    return {
      id: d.id,
      name: d.name.trim().slice(0, 200),
      category: d.category.trim().slice(0, 80),
      description: d.description.trim().slice(0, 2000),
      price: d.price === null ? null : Math.round(d.price * 100) / 100,
      active: Boolean(d.active),
    };
  }).handler(async ({ data }) => {
    const db = await deliveryDb();
    const { data: row, error } = await db
      .from('cash_delivery_products')
      .update({
        name: data.name,
        category: data.category,
        description: data.description,
        price: data.price,
        active: data.active,
      })
      .eq('id', data.id)
      .select('id')
      .maybeSingle();
    if (error || !row) throw new Error('Prodotto Deliveroo non salvato.');
    return { ok: true };
  });