import { cashAdditionDineOption, cashHasOtherTickets, cashKitchenAddition, cashLinesToOrderItems, cashReference, cashTotal, type CashLine } from '@/lib/cash-bank';
import type { venueAdmin } from '@/lib/venue.server';

type Db = Awaited<ReturnType<typeof venueAdmin>>;
export type KitchenTicket = { id: string; order_number: number; dine_option: string; total: number; created_at: string; items: ReturnType<typeof cashLinesToOrderItems> };
export type KitchenTabRow = { id: string; order_id: string | null; kitchen_order_number: number | null; kitchen_sent_at: string | null; dine_option: string; label: string; customer_number: number; total: number; items: CashLine[] };

/**
 * Manda in Cucina solo ciò che sul conto non è ancora partito: la prima comanda se il conto non ne ha,
 * altrimenti una mini-comanda agganciata al conto (orders.cash_tab_id). Il denaro resta sui pagamenti del conto.
 */
export async function sendPendingToKitchen(
  db: Db,
  venueId: string,
  tab: KitchenTabRow,
  opts: { revision?: number; paid?: { at: string; method: string; total: number; discount: number } } = {},
): Promise<{ ticket: KitchenTicket; lines: CashLine[]; addition: boolean; revision: number | null } | null> {
  const addition = Boolean(tab.order_id);
  const others = cashHasOtherTickets(tab.items);
  const plan = cashKitchenAddition(tab.items, () => crypto.randomUUID(), addition || others ? undefined : 1);
  if (!plan.added.some(line => !line.adjust)) return null;
  const kitchenItems = cashLinesToOrderItems(plan.added);
  const partTotal = Math.round(cashTotal(plan.added.filter(line => !line.free)) * 100) / 100;
  const now = new Date().toISOString();
  const inserted = await db
    .from('orders')
    .insert({
      venue_id: venueId, order_number: tab.customer_number,
      items: kitchenItems as never,
      status: 'preparing',
      ...(addition
        ? { dine_option: cashAdditionDineOption(tab.customer_number, cashReference(tab.label, tab.customer_number), tab.dine_option), total: partTotal, cash_tab_id: tab.id }
        : opts.paid
          ? { dine_option: tab.dine_option, total: opts.paid.total, discount: opts.paid.discount, paid_at: opts.paid.at, payment_method: opts.paid.method }
          : { dine_option: tab.dine_option, total: others ? partTotal : tab.total }),
    })
    .select('id,order_number,created_at,dine_option,total')
    .single();
  if (inserted.error || !inserted.data) throw new Error('Impossibile inviare la comanda in Cucina.');

  const row = {
    items: plan.lines as never,
    kitchen_sent_at: tab.kitchen_sent_at ?? now,
    ...(addition ? {} : { order_id: inserted.data.id, kitchen_order_number: tab.customer_number }),
    ...(opts.revision !== undefined ? { revision: opts.revision + 1, updated_at: now } : {}),
  };
  const base = db.from('cash_tabs').update(row).eq('id', tab.id);
  const upd = await (opts.revision !== undefined ? base.eq('revision', opts.revision) : base).select('id').maybeSingle();
  if (upd.error || !upd.data) {
    // Il conto è cambiato nel frattempo: la comanda appena creata non deve restare in Cucina.
    await db.from('orders').update({ status: 'cancelled' }).eq('id', inserted.data.id);
    throw new Error('Conto modificato altrove. Riaprilo prima di inviare in Cucina.');
  }
  return {
    ticket: {
      id: inserted.data.id,
      order_number: Number(inserted.data.order_number),
      dine_option: inserted.data.dine_option,
      total: Number(inserted.data.total),
      created_at: inserted.data.created_at,
      items: kitchenItems,
    },
    lines: plan.lines,
    addition,
    revision: opts.revision !== undefined ? opts.revision + 1 : null,
  };
}
