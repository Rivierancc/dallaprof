import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, CalendarDays, Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TimeSelect } from '@/components/time-select';
import {
  computeSnoozeUntilMs,
  isReservationAlertDue,
  toIsoDate,
  type SnoozePreset,
} from '@/lib/reservations';
import { reservationsRangeQueryOptions } from '@/lib/reservations-query';
import { venueSlugFromPath } from '@/lib/venue';

type SnoozeState = { untilMs?: number; dismissed?: boolean };

function storageKey(todayIso: string): string {
  const slug = typeof window !== 'undefined' ? venueSlugFromPath(window.location.pathname) : '';
  return `cash-res-snooze:${slug || 'default'}:${todayIso}`;
}

function readSnooze(todayIso: string): SnoozeState {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(storageKey(todayIso));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SnoozeState;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSnooze(todayIso: string, next: SnoozeState) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(todayIso), JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function defaultCustomTime(now: Date): string {
  const d = new Date(now.getTime() + 30 * 60_000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(Math.floor(d.getMinutes() / 5) * 5).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function CashReservationAlert({ onOpenCalendar }: { onOpenCalendar: (dateIso?: string) => void }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const todayIso = useMemo(() => toIsoDate(new Date(nowMs)), [nowMs]);
  const [snooze, setSnooze] = useState<SnoozeState>({});
  const [hydrated, setHydrated] = useState(false);
  const [showRemindPicker, setShowRemindPicker] = useState(false);
  const [customTime, setCustomTime] = useState('12:00');

  const { data } = useQuery(reservationsRangeQueryOptions(todayIso, todayIso));

  useEffect(() => {
    setSnooze(readSnooze(todayIso));
    setCustomTime(defaultCustomTime(new Date()));
    setHydrated(true);
  }, [todayIso]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const due = useMemo(
    () => (data?.reservations ?? []).filter((r) => isReservationAlertDue(r, nowMs, todayIso)),
    [data?.reservations, nowMs, todayIso],
  );

  if (!hydrated || due.length === 0) return null;
  if (snooze.dismissed) return null;
  if (snooze.untilMs && nowMs < snooze.untilMs) return null;

  const tables = due.filter((r) => r.kind === 'table');
  const products = due.filter((r) => r.kind === 'product');
  const totalGuests = tables.reduce((s, r) => s + r.guests, 0);
  const nextUp = due[0];

  const applySnooze = (preset: SnoozePreset) => {
    const untilMs = computeSnoozeUntilMs(preset, new Date(), customTime);
    const next: SnoozeState = { untilMs };
    writeSnooze(todayIso, next);
    setSnooze(next);
    setShowRemindPicker(false);
  };

  const dismissToday = () => {
    const next: SnoozeState = { dismissed: true };
    writeSnooze(todayIso, next);
    setSnooze(next);
    setShowRemindPicker(false);
  };

  return (
    <div role="status" className="border-b bg-amber-500/15 px-4 py-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Bell size={18} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="min-w-0">
            <p className="font-bold">
              Impegni di oggi:
              {tables.length > 0 && ` ${tables.length} ${tables.length === 1 ? 'tavolo' : 'tavoli'} (${totalGuests} pers.)`}
              {tables.length > 0 && products.length > 0 ? ' · ' : ' '}
              {products.length > 0 && `${products.length} ${products.length === 1 ? 'prodotto da consegnare' : 'prodotti da consegnare'}`}
            </p>
            {nextUp && (
              <p className="truncate text-xs text-muted-foreground">
                Prossimo alle <strong>{nextUp.reservation_time}</strong>: {nextUp.customer_name}
                {nextUp.kind === 'table'
                  ? ` (${nextUp.guests} pers.)`
                  : ` — ${nextUp.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}`}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="default" onClick={() => onOpenCalendar(todayIso)}>
            <CalendarDays size={15} />Vedi oggi
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setCustomTime(defaultCustomTime(new Date()));
              setShowRemindPicker((v) => !v);
            }}
          >
            <Clock size={15} />Ricordamelo tra…
          </Button>
          <Button size="sm" variant="ghost" aria-label="Nascondi avviso per oggi" onClick={dismissToday}>
            <X size={15} />Chiudi oggi
          </Button>
        </div>
      </div>

      {showRemindPicker && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-amber-500/25 pt-2.5">
          <span className="text-xs font-bold uppercase text-muted-foreground">Rinvia avviso:</span>
          <Button size="sm" variant="secondary" onClick={() => applySnooze('plus_15')}>+15 min</Button>
          <Button size="sm" variant="secondary" onClick={() => applySnooze('plus_30')}>+30 min</Button>
          <Button size="sm" variant="secondary" onClick={() => applySnooze('plus_60')}>+1 ora</Button>
          <Button size="sm" variant="secondary" onClick={() => applySnooze('plus_120')}>+2 ore</Button>
          <div className="flex flex-wrap items-center gap-2 pl-1">
            <span className="text-xs font-semibold text-muted-foreground">oppure alle</span>
            <TimeSelect value={customTime} onChange={setCustomTime} label="Orario promemoria" />
            <Button size="sm" onClick={() => applySnooze('custom')}>Imposta</Button>
          </div>
        </div>
      )}
    </div>
  );
}