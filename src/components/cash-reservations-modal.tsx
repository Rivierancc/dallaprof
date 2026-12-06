import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Edit3, Package, Plus, ShoppingBag, Trash2, Users, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashReservationForm, type ReservationMenuOption } from '@/components/cash-reservation-form';
import { euro } from '@/lib/menu';
import {
  addDaysIso,
  addMonthsIso,
  formatItalianDate,
  formatMonthTitle,
  monthGridFor,
  rangeForCalendar,
  REMIND_MODE_LABELS,
  STATUS_LABELS,
  toIsoDate,
  WEEKDAY_SHORT,
  weekDatesFor,
  type CalendarViewMode,
  type ReservationRecord,
} from '@/lib/reservations';
import {
  deleteReservation,
  saveReservation,
  setReservationLeadDays,
  setReservationStatus,
  type SaveReservationInput,
} from '@/lib/reservations.functions';
import { reservationsRangeQueryOptions } from '@/lib/reservations-query';

interface Props {
  initialDate?: string;
  menuProducts: ReservationMenuOption[];
  onClose: () => void;
  onOpenInCash?: (res: ReservationRecord) => void;
}

export function CashReservationsModal({ initialDate, menuProducts, onClose, onOpenInCash }: Props) {
  const qc = useQueryClient();
  const saveFn = useServerFn(saveReservation);
  const statusFn = useServerFn(setReservationStatus);
  const deleteFn = useServerFn(deleteReservation);
  const leadDaysFn = useServerFn(setReservationLeadDays);

  const todayIso = toIsoDate(new Date());
  const [view, setView] = useState<CalendarViewMode>('day');
  const [anchorDate, setAnchorDate] = useState(initialDate || todayIso);
  const [editing, setEditing] = useState<ReservationRecord | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const range = useMemo(() => rangeForCalendar(view, anchorDate), [view, anchorDate]);
  const { data, isLoading } = useQuery(reservationsRangeQueryOptions(range.from, range.to));
  const reservations = data?.reservations ?? [];
  const leadDays = data?.leadDays ?? 2;

  const byDate = useMemo(() => {
    const map = new Map<string, ReservationRecord[]>();
    for (const r of reservations) {
      const list = map.get(r.reservation_date) ?? [];
      list.push(r);
      map.set(r.reservation_date, list);
    }
    return map;
  }, [reservations]);

  const refreshAll = async () => {
    await qc.invalidateQueries({ queryKey: ['venue-reservations'] });
  };

  const shiftDate = (dir: -1 | 1) => {
    if (view === 'day') setAnchorDate((d) => addDaysIso(d, dir));
    else if (view === 'week') setAnchorDate((d) => addDaysIso(d, dir * 7));
    else setAnchorDate((d) => addMonthsIso(d, dir));
  };

  const handleSave = async (input: SaveReservationInput) => {
    setBusy(true);
    setNotice('');
    try {
      await saveFn({ data: input });
      await refreshAll();
      setAnchorDate(input.reservation_date);
      setEditing(null);
      setNotice('Prenotazione salvata.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (id: string, status: ReservationRecord['status']) => {
    setBusy(true);
    setNotice('');
    try {
      await statusFn({ data: { id, status } });
      await refreshAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Aggiornamento non riuscito.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    setNotice('');
    try {
      await deleteFn({ data: { id } });
      await refreshAll();
      setNotice('Prenotazione eliminata.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Eliminazione non riuscita.');
    } finally {
      setBusy(false);
    }
  };

  const changeLeadDays = async (next: number) => {
    const clamped = Math.max(0, Math.min(60, next));
    setBusy(true);
    try {
      await leadDaysFn({ data: { leadDays: clamped } });
      await refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const openDay = (iso: string) => {
    setAnchorDate(iso);
    setView('day');
  };

  const dayList = byDate.get(anchorDate) ?? [];
  const weekDays = useMemo(() => weekDatesFor(anchorDate), [anchorDate]);
  const monthCells = useMemo(() => monthGridFor(anchorDate), [anchorDate]);

  const headerTitle =
    view === 'day'
      ? formatItalianDate(anchorDate)
      : view === 'week'
        ? `${formatItalianDate(weekDays[0] ?? anchorDate)} — ${formatItalianDate(weekDays[6] ?? anchorDate)}`
        : formatMonthTitle(anchorDate);

  return (
    <div className="cash-modal-backdrop" role="dialog" aria-modal="true" aria-label="Prenotazioni e Calendario">
      <section className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border bg-card text-foreground shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CalendarDays size={22} className="text-primary" />
            <div>
              <h2 className="text-lg font-extrabold leading-tight">Prenotazioni e Calendario</h2>
              <p className="text-xs text-muted-foreground">Tavoli e prodotti su ordinazione</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border bg-background p-0.5">
              {(['day', 'week', 'month'] as CalendarViewMode[]).map((m) => (
                <Button key={m} size="sm" variant={view === m ? 'default' : 'ghost'} onClick={() => setView(m)}>
                  {m === 'day' ? 'Giorno' : m === 'week' ? 'Settimana' : 'Mese'}
                </Button>
              ))}
            </div>
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus size={16} />Nuova
            </Button>
            <Button size="icon" variant="outline" aria-label="Chiudi prenotazioni" onClick={onClose}>
              <X size={18} />
            </Button>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-background/60 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Button size="icon" variant="outline" aria-label="Periodo precedente" onClick={() => shiftDate(-1)}>
              <ChevronLeft size={18} />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAnchorDate(todayIso)}>Oggi</Button>
            <Button size="icon" variant="outline" aria-label="Periodo successivo" onClick={() => shiftDate(1)}>
              <ChevronRight size={18} />
            </Button>
            <strong className="ml-1 text-sm sm:text-base">{headerTitle}</strong>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="text-muted-foreground">Anticipo prodotti:</span>
            <Button size="sm" variant="outline" disabled={busy || leadDays <= 0} onClick={() => void changeLeadDays(leadDays - 1)}>−</Button>
            <span className="min-w-14 text-center text-sm font-bold">{leadDays} {leadDays === 1 ? 'giorno' : 'giorni'}</span>
            <Button size="sm" variant="outline" disabled={busy || leadDays >= 60} onClick={() => void changeLeadDays(leadDays + 1)}>+</Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {notice && (
            <div className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-sm font-semibold">
              <span>{notice}</span>
              <Button size="sm" variant="ghost" onClick={() => setNotice('')}>OK</Button>
            </div>
          )}

          {editing && (
            <CashReservationForm
              initial={editing === 'new' ? null : editing}
              defaultDate={anchorDate}
              leadDays={leadDays}
              menuProducts={menuProducts}
              busy={busy}
              onCancel={() => setEditing(null)}
              onSave={handleSave}
            />
          )}

          {isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Caricamento calendario…</p>
          ) : view === 'day' ? (
            dayList.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-background p-8 text-center">
                <p className="text-base font-semibold">Nessuna prenotazione per questa giornata.</p>
                <Button className="mt-3" onClick={() => setEditing('new')}><Plus size={16} />Aggiungi prenotazione</Button>
              </div>
            ) : (
              <div className="space-y-3">
                {dayList.map((r) => {
                  const cancelled = r.status === 'cancelled';
                  const done = r.status === 'completed';
                  return (
                    <article key={r.id} className={`rounded-xl border bg-background p-4 ${cancelled ? 'opacity-55' : ''}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-primary/15 px-2 py-0.5 text-sm font-extrabold text-primary">{r.reservation_time}</span>
                            <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${r.kind === 'table' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                              {r.kind === 'table' ? `🍽️ Tavolo · ${r.guests} pers.` : '📦 Prodotto'}
                            </span>
                            <strong className="text-base">{r.customer_name}</strong>
                            {r.customer_phone && <span className="text-sm text-muted-foreground">{r.customer_phone}</span>}
                            <span className="rounded-full border px-2 py-0.5 text-xs font-semibold">{STATUS_LABELS[r.status]}</span>
                          </div>
                          {r.kind === 'product' && r.items.length > 0 && (
                            <p className="text-sm">
                              {r.items.map((it) => `${it.qty}× ${it.name}`).join(' · ')}
                              {' — '}
                              <strong>{euro(r.total_estimate)}</strong>
                              {r.deposit > 0 && ` (acconto ${euro(r.deposit)}, saldo ${euro(Math.max(0, r.total_estimate - r.deposit))})`}
                            </p>
                          )}
                          {r.notes && <p className="text-xs text-muted-foreground">Note: {r.notes}</p>}
                          <p className="text-xs text-muted-foreground">Avviso: {REMIND_MODE_LABELS[r.remind_mode]}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {r.kind === 'product' && !cancelled && onOpenInCash && (
                            <Button size="sm" variant="default" disabled={busy} onClick={() => onOpenInCash(r)}>
                              <ShoppingBag size={14} />Apri in Cassa
                            </Button>
                          )}
                          {!done && !cancelled && (
                            <Button size="sm" variant="secondary" disabled={busy} onClick={() => void handleStatus(r.id, r.status === 'confirmed' && r.kind === 'table' ? 'seated' : 'completed')}>
                              <CheckCircle2 size={14} />{r.status === 'confirmed' && r.kind === 'table' ? 'Arrivato' : 'Completata'}
                            </Button>
                          )}
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(r)}>
                            <Edit3 size={14} />Modifica
                          </Button>
                          {!cancelled && (
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void handleStatus(r.id, 'cancelled')}>
                              <XCircle size={14} />Annulla
                            </Button>
                          )}
                          <Button size="icon" variant="ghost" aria-label="Elimina prenotazione" disabled={busy} onClick={() => void handleDelete(r.id)}>
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : view === 'week' ? (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
              {weekDays.map((iso, idx) => {
                const list = (byDate.get(iso) ?? []).filter((r) => r.status !== 'cancelled');
                const tables = list.filter((r) => r.kind === 'table');
                const products = list.filter((r) => r.kind === 'product');
                const guests = tables.reduce((s, r) => s + r.guests, 0);
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => openDay(iso)}
                    className={`flex min-h-36 flex-col items-start gap-2 rounded-xl border p-3 text-left transition hover:border-primary ${isToday ? 'border-primary bg-primary/5' : 'bg-background'}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-bold uppercase text-muted-foreground">{WEEKDAY_SHORT[idx]}</span>
                      <span className={`text-sm font-extrabold ${isToday ? 'text-primary' : ''}`}>{iso.slice(8, 10)}/{iso.slice(5, 7)}</span>
                    </div>
                    {tables.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <Users size={12} />{tables.length} tav. ({guests} p.)
                      </span>
                    )}
                    {products.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                        <Package size={12} />{products.length} {products.length === 1 ? 'ordine' : 'ordini'}
                      </span>
                    )}
                    <div className="w-full space-y-1 text-xs">
                      {list.slice(0, 3).map((r) => (
                        <p key={r.id} className="truncate text-muted-foreground">
                          <strong>{r.reservation_time}</strong> {r.customer_name}
                        </p>
                      ))}
                      {list.length > 3 && <p className="font-semibold text-primary">+{list.length - 3} altri…</p>}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold uppercase text-muted-foreground">
                {WEEKDAY_SHORT.map((d) => <div key={d} className="py-1">{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell) => {
                  const list = (byDate.get(cell.date) ?? []).filter((r) => r.status !== 'cancelled');
                  const guests = list.filter((r) => r.kind === 'table').reduce((s, r) => s + r.guests, 0);
                  const prods = list.filter((r) => r.kind === 'product').length;
                  const isToday = cell.date === todayIso;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => openDay(cell.date)}
                      className={`flex min-h-20 flex-col items-start gap-1 rounded-lg border p-2 text-left transition hover:border-primary ${!cell.inMonth ? 'opacity-40' : ''} ${isToday ? 'border-primary bg-primary/5' : 'bg-background'}`}
                    >
                      <span className={`text-xs font-extrabold ${isToday ? 'text-primary' : ''}`}>{Number(cell.date.slice(8, 10))}</span>
                      {guests > 0 && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          🍽️ {guests} p.
                        </span>
                      )}
                      {prods > 0 && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                          📦 {prods}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}