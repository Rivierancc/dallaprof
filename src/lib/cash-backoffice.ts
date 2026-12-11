export type CashBookKind = 'expense' | 'withdrawal' | 'float';

export type CashBookEntry = {
  id: string;
  kind: CashBookKind;
  category: string;
  amount: number;
  note: string;
  occurredAt: string;
};

export type CashVoidBookEntry = {
  id: string;
  amount: number;
  method: string;
  reason: string;
  mode: 'fiscal' | 'demo';
  confirmedAt: string;
  evidence: string;
};

export type DeliveryChannelsSettings = {
  deliverooEnabled: boolean;
  justeatEnabled: boolean;
  justeatFee: number;
};

export type RevenueSummary = {
  cash: number;
  card: number;
  mypos: number;
  deliveroo: number;
  justeat: number;
  total: number;
  cashCount: number;
  cardCount: number;
  myposCount: number;
  deliverooCount: number;
  justeatCount: number;
  totalCount: number;
};

export type CashDrawerBalance = {
  floatIn: number;
  cashSales: number;
  expenses: number;
  withdrawals: number;
  expectedInDrawer: number;
};

export const CASH_BOOK_CATEGORIES: Record<CashBookKind, readonly string[]> = {
  expense: ['Spesa alimentare', 'Produzione artigianale / Laboratorio', 'Merce da rivendita', 'Fornitori', 'Materiali / Pulizia', 'Manutenzione', 'Altro acquisto'],
  withdrawal: ['Versamento banca', 'Prelievo titolare', 'Cambio moneta', 'Altro prelievo'],
  float: ['Fondo cassa iniziale', 'Rabbocco spiccioli', 'Versamento in cassa'],
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function cashBookKindLabel(kind: CashBookKind): string {
  if (kind === 'expense') return 'Acquisto in contanti';
  if (kind === 'withdrawal') return 'Prelievo di cassa';
  return 'Fondo cassa / Entrata';
}

export function cleanCashBookInput(input: {
  kind: string;
  category?: string;
  amount: number;
  note?: string;
  occurredAt?: string;
}): { kind: CashBookKind; category: string; amount: number; note: string; occurredAt: string } {
  if (input.kind !== 'expense' && input.kind !== 'withdrawal' && input.kind !== 'float') {
    throw new Error('Tipo movimento non valido.');
  }
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000) {
    throw new Error('Inserisci un importo valido maggiore di zero.');
  }
  const presets = CASH_BOOK_CATEGORIES[input.kind];
  const category = String(input.category ?? '').trim().slice(0, 80) || presets[0] || 'Altro';
  const note = String(input.note ?? '').trim().slice(0, 240);
  const parsedDate = input.occurredAt ? Date.parse(input.occurredAt) : Date.now();
  const occurredAt = Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : new Date().toISOString();
  return {
    kind: input.kind,
    category,
    amount: round2(amount),
    note,
    occurredAt,
  };
}

/** Correzione di un movimento già registrato: cambia tipo, causale, importo e nota, mai la data in cui è avvenuto. */
export function cleanCashBookUpdate(input: { id: string; kind: string; category?: string; amount: number; note?: string }) {
  if (!/^[a-f0-9-]{36}$/i.test(String(input?.id ?? ''))) throw new Error('Movimento non valido.');
  const { kind, category, amount, note } = cleanCashBookInput(input);
  return { id: input.id, kind, category, amount, note };
}

/** Tessera della Quadratura: se nel periodo c'è un solo movimento di quel tipo si corregge quello, altrimenti se ne aggiunge uno. */
export function singleCashBookEntry<T extends { kind: CashBookKind }>(entries: readonly T[], kind: CashBookKind): T | null {
  const same = entries.filter(e => e.kind === kind);
  return same.length === 1 ? same[0] ?? null : null;
}

export function cleanDeliveryChannels(input: {
  deliverooEnabled: boolean;
  justeatEnabled: boolean;
  justeatFee: number;
}): DeliveryChannelsSettings {
  const fee = Number(input.justeatFee);
  if (!Number.isFinite(fee) || fee < 0 || fee > 50) {
    throw new Error('La commissione Just Eat deve essere compresa tra 0 e 50 €.');
  }
  return {
    deliverooEnabled: Boolean(input.deliverooEnabled),
    justeatEnabled: Boolean(input.justeatEnabled),
    justeatFee: round2(fee),
  };
}

export function summarizeRevenue(entries: readonly { method: string; amount: number }[]): RevenueSummary {
  let cash = 0;
  let card = 0;
  let mypos = 0;
  let deliveroo = 0;
  let justeat = 0;
  let cashCount = 0;
  let cardCount = 0;
  let myposCount = 0;
  let deliverooCount = 0;
  let justeatCount = 0;

  for (const e of entries) {
    const amount = Number(e.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const m = e.method.trim().toLowerCase();
    if (m === 'deliveroo') {
      deliveroo += amount;
      deliverooCount += 1;
    } else if (m === 'justeat') {
      justeat += amount;
      justeatCount += 1;
    } else if (m === 'mypos') {
      mypos += amount;
      myposCount += 1;
    } else if (m === 'carta' || m === 'card') {
      card += amount;
      cardCount += 1;
    } else {
      cash += amount;
      cashCount += 1;
    }
  }

  const total = round2(cash + card + mypos + deliveroo + justeat);
  return {
    cash: round2(cash),
    card: round2(card),
    mypos: round2(mypos),
    deliveroo: round2(deliveroo),
    justeat: round2(justeat),
    total,
    cashCount,
    cardCount,
    myposCount,
    deliverooCount,
    justeatCount,
    totalCount: cashCount + cardCount + myposCount + deliverooCount + justeatCount,
  };
}

export function applyRevenueVoids(
  revenue: RevenueSummary,
  voids: readonly { method: string; amount: number }[],
): RevenueSummary {
  let cash = revenue.cash;
  let card = revenue.card;
  let mypos = revenue.mypos;
  let deliveroo = revenue.deliveroo;
  let justeat = revenue.justeat;
  for (const v of voids) {
    const amount = Number(v.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const m = v.method.trim().toLowerCase();
    if (m === 'deliveroo') deliveroo -= amount;
    else if (m === 'justeat') justeat -= amount;
    else if (m === 'mypos') mypos -= amount;
    else if (m === 'carta' || m === 'card') card -= amount;
    else cash -= amount;
  }
  return {
    ...revenue,
    cash: round2(cash),
    card: round2(card),
    mypos: round2(mypos),
    deliveroo: round2(deliveroo),
    justeat: round2(justeat),
    total: round2(cash + card + mypos + deliveroo + justeat),
  };
}

export function computeCashDrawerBalance(
  cashSales: number,
  bookEntries: readonly Pick<CashBookEntry, 'kind' | 'amount'>[],
): CashDrawerBalance {
  let floatIn = 0;
  let expenses = 0;
  let withdrawals = 0;

  for (const entry of bookEntries) {
    const amount = Number(entry.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    if (entry.kind === 'float') floatIn += amount;
    else if (entry.kind === 'expense') expenses += amount;
    else if (entry.kind === 'withdrawal') withdrawals += amount;
  }

  const cleanSales = Number.isFinite(cashSales) ? round2(cashSales) : 0;
  const expectedInDrawer = round2(floatIn + cleanSales - expenses - withdrawals);

  return {
    floatIn: round2(floatIn),
    cashSales: cleanSales,
    expenses: round2(expenses),
    withdrawals: round2(withdrawals),
    expectedInDrawer,
  };
}