import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import {
  applyRevenueVoids,
  cleanCashBookInput,
  cleanCashBookUpdate,
  cleanDeliveryChannels,

  summarizeRevenue,
  type CashBookEntry,
  type CashBookKind,
  type CashDrawerBalance,
  type CashVoidBookEntry,
  type DeliveryChannelsSettings,
  type RevenueSummary,
} from '@/lib/cash-backoffice';
import { cleanCashMode } from '@/lib/cash-bank';
import { hasVenueTotem } from '@/lib/license';

const backOfficeDb = createServerOnlyFn(async () => {
  const { requireManager } = await import('@/lib/staff.server');
  await requireManager();
  const db = await (await import('@/lib/venue.server')).venueAdmin();
  const { data, error } = await db.from('license').select('cash_mode,status,expires_at').single();
  if (error || !data || cleanCashMode(data.cash_mode) === 'off') {
    throw new Error('Cassa non abilitata per questo locale.');
  }
  if (data.status === 'expired' || (data.expires_at && data.expires_at < new Date().toISOString().slice(0, 10))) {
    throw new Error('Licenza del locale scaduta.');
  }
  return db;
});

const validateRange = (d: { fromIso: string; toIso: string }) => {
  const from = Date.parse(d?.fromIso ?? '');
  const to = Date.parse(d?.toIso ?? '');
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from > 370 * 86400 * 1000) {
    throw new Error('Intervallo di date non valido.');
  }
  return { fromIso: new Date(from).toISOString(), toIso: new Date(to).toISOString() };
};

export type BackOfficeSummaryData = {
  revenue: RevenueSummary;
  drawer: CashDrawerBalance & { openingBalance: number };
  bookEntries: CashBookEntry[];
  voidEntries: CashVoidBookEntry[];
  channels: DeliveryChannelsSettings;
  deliveryCounts: { deliveroo: number; justeat: number };
};

export const cashBackOfficeSummary = createServerFn({ method: 'GET' })
  .inputValidator(validateRange)
  .handler(async ({ data }): Promise<BackOfficeSummaryData> => {
    const db = await backOfficeDb();
    const [paymentsRes, ordersRes, bookRes, voidsRes, licRes, delivRes] = await Promise.all([
      db.from('cash_payments').select('tab_id,amount,method').gte('created_at', data.fromIso).lte('created_at', data.toIso).limit(2000),
      db.from('orders').select('id,total,payment_method').not('paid_at', 'is', null).neq('status', 'cancelled').gte('paid_at', data.fromIso).lte('paid_at', data.toIso).limit(2000),
      db.from('cash_book_entries').select('id,kind,category,amount,note,occurred_at').gte('occurred_at', data.fromIso).lte('occurred_at', data.toIso).order('occurred_at', { ascending: false }).limit(500),
      db.from('cash_receipt_voids').select('id,amount,method,reason,mode,confirmed_at,evidence').eq('status', 'confirmed').gte('confirmed_at', data.fromIso).lte('confirmed_at', data.toIso).order('confirmed_at', { ascending: false }).limit(500),
      db.from('license').select('cash_deliveroo_enabled,cash_justeat_enabled,cash_justeat_fee').single(),
      db.from('cash_delivery_products').select('platform').eq('active', true).limit(1000),
    ]);

    if (paymentsRes.error || ordersRes.error || bookRes.error || voidsRes.error || licRes.error || delivRes.error) {
      throw new Error('Impossibile caricare il riepilogo del Back Office.');
    }

    const tabIds = [...new Set((paymentsRes.data ?? []).map(p => p.tab_id))];
    const tabsRes = tabIds.length
      ? await db.from('cash_tabs').select('id,order_id').in('id', tabIds)
      : { data: [], error: null };
    if (tabsRes.error) throw new Error('Impossibile verificare i conti collegati.');

    const paidViaCashOrderIds = new Set((tabsRes.data ?? []).map(t => t.order_id).filter((x): x is string => Boolean(x)));

    const paymentLines: { method: string; amount: number }[] = [
      ...(paymentsRes.data ?? []).map(p => ({ method: p.method, amount: Number(p.amount) })),
      ...(ordersRes.data ?? [])
        .filter(o => !paidViaCashOrderIds.has(o.id))
        .map(o => ({ method: String(o.payment_method ?? 'contanti'), amount: Number(o.total) })),
    ];

    const voidEntries: CashVoidBookEntry[] = (voidsRes.data ?? []).map(v => ({
      id: v.id,
      amount: Number(v.amount),
      method: String(v.method),
      reason: String(v.reason),
      mode: v.mode === 'demo' ? 'demo' : 'fiscal',
      confirmedAt: String(v.confirmed_at ?? ''),
      evidence: String(v.evidence ?? ''),
    }));
    const revenue = applyRevenueVoids(summarizeRevenue(paymentLines), voidEntries);
    const bookEntries: CashBookEntry[] = (bookRes.data ?? []).map(r => ({
      id: r.id,
      kind: (r.kind === 'withdrawal' || r.kind === 'float' ? r.kind : 'expense') as CashBookKind,
      category: r.category,
      amount: Number(r.amount),
      note: r.note,
      occurredAt: r.occurred_at,
    }));

    const venueId = await (await import('@/lib/venue.server')).currentVenueId();
    const { data: balance, error: balanceError } = await db.rpc('cash_drawer_balance_v', {
      v: venueId, from_at: data.fromIso, to_at: data.toIso,
    }).single();
    if (balanceError || !balance) throw new Error('Impossibile calcolare il saldo continuo del cassetto.');
    const drawer = {
      openingBalance: Number(balance.opening_balance),
      floatIn: Number(balance.float_in), cashSales: Number(balance.cash_sales),
      expenses: Number(balance.expenses), withdrawals: Number(balance.withdrawals),
      expectedInDrawer: Number(balance.expected_in_drawer),
    };
    const deliverooCount = (delivRes.data ?? []).filter(d => d.platform === 'deliveroo').length;
    const justeatCount = (delivRes.data ?? []).filter(d => d.platform === 'justeat').length;

    return {
      revenue,
      drawer,
      bookEntries,
      voidEntries,
      channels: {
        deliverooEnabled: Boolean(licRes.data?.cash_deliveroo_enabled),
        justeatEnabled: Boolean(licRes.data?.cash_justeat_enabled),
        justeatFee: Number(licRes.data?.cash_justeat_fee ?? 0.3),
      },
      deliveryCounts: { deliveroo: deliverooCount, justeat: justeatCount },
    };
  });

export const addCashBookEntry = createServerFn({ method: 'POST' })
  .inputValidator((d: { kind: string; category?: string; amount: number; note?: string; occurredAt?: string }) => cleanCashBookInput(d))
  .handler(async ({ data }): Promise<CashBookEntry> => {
    const db = await backOfficeDb();
    const venueId = await (await import('@/lib/venue.server')).currentVenueId();
    const { data: row, error } = await db
      .from('cash_book_entries')
      .insert({
        venue_id: venueId,
        kind: data.kind,
        category: data.category,
        amount: data.amount,
        note: data.note,
        occurred_at: data.occurredAt,
      })
      .select('id,kind,category,amount,note,occurred_at')
      .single();
    if (error || !row) throw new Error('Impossibile registrare il movimento di cassa.');
    return {
      id: row.id,
      kind: row.kind as CashBookKind,
      category: row.category,
      amount: Number(row.amount),
      note: row.note,
      occurredAt: row.occurred_at,
    };
  });

export const updateCashBookEntry = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string; kind: string; category?: string; amount: number; note?: string }) => cleanCashBookUpdate(d))
  .handler(async ({ data }): Promise<CashBookEntry> => {
    const db = await backOfficeDb();
    const { data: row, error } = await db
      .from('cash_book_entries')
      .update({ kind: data.kind, category: data.category, amount: data.amount, note: data.note })
      .eq('id', data.id)
      .select('id,kind,category,amount,note,occurred_at')
      .maybeSingle();
    if (error || !row) throw new Error('Impossibile modificare il movimento di cassa.');
    return {
      id: row.id,
      kind: row.kind as CashBookKind,
      category: row.category,
      amount: Number(row.amount),
      note: row.note,
      occurredAt: row.occurred_at,
    };
  });

export const deleteCashBookEntry = createServerFn({ method: 'POST' })
  .inputValidator((d: { id: string }) => {
    if (!/^[a-f0-9-]{36}$/i.test(d?.id ?? '')) throw new Error('Movimento non valido.');
    return { id: d.id };
  })
  .handler(async ({ data }) => {
    const db = await backOfficeDb();
    const { error } = await db.from('cash_book_entries').delete().eq('id', data.id);
    if (error) throw new Error('Impossibile eliminare il movimento.');
    return { ok: true };
  });

export const saveDeliveryChannels = createServerFn({ method: 'POST' })
  .inputValidator((d: { deliverooEnabled: boolean; justeatEnabled: boolean; justeatFee: number }) => cleanDeliveryChannels(d))
  .handler(async ({ data }): Promise<DeliveryChannelsSettings> => {
    const db = await backOfficeDb();
    const { error } = await db
      .from('license')
      .update({
        cash_deliveroo_enabled: data.deliverooEnabled,
        cash_justeat_enabled: data.justeatEnabled,
        cash_justeat_fee: data.justeatFee,
      });
    if (error) throw new Error('Impossibile salvare le impostazioni delivery.');
    return data;
  });

export const getCashSlideUnlock = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await backOfficeDb();
  const { data, error } = await db.from('license').select('cash_slide_unlock,cash_totem_sync,cash_is_open,mode,cash_mode').single();
  if (error) throw new Error('Impossibile leggere le impostazioni di accesso alla cassa.');
  return {
    slideUnlock: Boolean(data?.cash_slide_unlock),
    totemSync: Boolean(data?.cash_totem_sync),
    hasTotem: hasVenueTotem(data?.mode, data?.cash_mode),
    cashIsOpen: data?.cash_is_open !== false,
  };
});

export const saveCashSlideUnlock = createServerFn({ method: 'POST' })
  .inputValidator((d: { slideUnlock: boolean }) => ({ slideUnlock: Boolean(d?.slideUnlock) }))
  .handler(async ({ data }) => {
    const db = await backOfficeDb();
    const { error } = await db.from('license').update({ cash_slide_unlock: data.slideUnlock });
    if (error) throw new Error('Impossibile salvare la modalità di apertura cassa.');
    return { slideUnlock: data.slideUnlock };
  });

export const saveCashTotemSync = createServerFn({ method: 'POST' })
  .inputValidator((d: { totemSync: boolean }) => ({ totemSync: Boolean(d?.totemSync) }))
  .handler(async ({ data }) => {
    const db = await backOfficeDb();
    const { error } = await db.from('license').update({ cash_totem_sync: data.totemSync });
    if (error) throw new Error('Impossibile salvare il collegamento con il Totem.');
    return { totemSync: data.totemSync };
  });