import { useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashKeypadField } from '@/components/cash-keypad';
import { TimeSelect } from '@/components/time-select';
import { euro } from '@/lib/menu';
import {
  daysUntilDate,
  isLeadDaysShort,
  itemsTotalEstimate,
  REMIND_MODE_LABELS,
  toIsoDate,
  type ReservationItem,
  type ReservationKind,
  type ReservationRecord,
  type ReservationRemindMode,
} from '@/lib/reservations';
import type { SaveReservationInput } from '@/lib/reservations.functions';

export interface ReservationMenuOption {
  id: string;
  name: string;
  price: number;
}

interface Props {
  initial?: ReservationRecord | null;
  defaultDate: string;
  leadDays: number;
  menuProducts: ReservationMenuOption[];
  busy: boolean;
  onCancel: () => void;
  onSave: (input: SaveReservationInput) => Promise<void>;
}

export function CashReservationForm({ initial, defaultDate, leadDays, menuProducts, busy, onCancel, onSave }: Props) {
  const [kind, setKind] = useState<ReservationKind>(initial?.kind ?? 'table');
  const [date, setDate] = useState(initial?.reservation_date ?? defaultDate);
  const [time, setTime] = useState(initial?.reservation_time ?? '19:30');
  const [customerName, setCustomerName] = useState(initial?.customer_name ?? '');
  const [customerPhone, setCustomerPhone] = useState(initial?.customer_phone ?? '');
  const [guests, setGuests] = useState(initial?.guests ?? 2);
  const [items, setItems] = useState<ReservationItem[]>(initial?.items ?? []);
  const [deposit, setDeposit] = useState(initial ? String(initial.deposit) : '0');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [remindMode, setRemindMode] = useState<ReservationRemindMode>(initial?.remind_mode ?? 'opening');
  const [selectedMenuId, setSelectedMenuId] = useState('');
  const [customName, setCustomName] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customPrice, setCustomPrice] = useState('');
  const [error, setError] = useState('');

  const todayIso = toIsoDate(new Date());
  const shortLead = isLeadDaysShort(kind, date, todayIso, leadDays);
  const diffDays = daysUntilDate(date, todayIso);
  const total = itemsTotalEstimate(items);

  const addFromMenu = () => {
    const p = menuProducts.find((m) => m.id === selectedMenuId);
    if (!p) return;
    setItems((prev) => [...prev, { name: p.name, qty: 1, price: p.price }]);
    setSelectedMenuId('');
  };

  const addCustomItem = () => {
    const clean = customName.trim();
    if (!clean) return;
    const qty = Math.max(1, Math.round(Number(customQty) || 1));
    const price = Math.max(0, Number(customPrice.replace(',', '.')) || 0);
    setItems((prev) => [...prev, { name: clean, qty, price }]);
    setCustomName('');
    setCustomQty('1');
    setCustomPrice('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!customerName.trim()) { setError('Inserisci il nome del cliente.'); return; }
    if (kind === 'product' && items.length === 0) { setError('Aggiungi almeno un prodotto ordinato.'); return; }
    try {
      await onSave({
        ...(initial?.id ? { id: initial.id } : {}),
        kind,
        reservation_date: date,
        reservation_time: time,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        guests: kind === 'table' ? Math.max(1, guests) : 1,
        items: kind === 'product' ? items : [],
        deposit: Math.max(0, Number(deposit.replace(',', '.')) || 0),
        notes: notes.trim(),
        remind_mode: remindMode,
        status: initial?.status ?? 'confirmed',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante il salvataggio.');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">{initial ? 'Modifica prenotazione' : 'Nuova prenotazione'}</h3>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant={kind === 'table' ? 'default' : 'outline'} onClick={() => setKind('table')}>
            🍽️ Tavolo
          </Button>
          <Button type="button" size="sm" variant={kind === 'product' ? 'default' : 'outline'} onClick={() => setKind('product')}>
            📦 Prodotto su ordinazione
          </Button>
        </div>
      </div>

      {shortLead && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-sm">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Attenzione: per i prodotti ordinati sono impostati almeno <strong>{leadDays} giorni</strong> di anticipo
            {diffDays <= 0 ? ' (data di oggi o passata).' : ` (manca solo ${diffDays} ${diffDays === 1 ? 'giorno' : 'giorni'}).`} Puoi comunque confermare come eccezione.
          </span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold">
          <span>Data</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-card px-3 py-2 text-base" />
        </label>
        <div className="space-y-1 text-sm font-semibold">
          <span>{kind === 'table' ? 'Orario arrivo' : 'Orario consegna / ritiro'}</span>
          <TimeSelect value={time} onChange={setTime} />
        </div>
        <label className="space-y-1 text-sm font-semibold">
          <span>Nome cliente *</span>
          <input type="text" required maxLength={120} placeholder="Es. Marco Rossi" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-card px-3 py-2 text-base" />
        </label>
        <label className="space-y-1 text-sm font-semibold">
          <span>Telefono</span>
          <input type="tel" maxLength={40} placeholder="Es. 333 1234567" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-card px-3 py-2 text-base" />
        </label>
      </div>

      {kind === 'table' ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Persone:</span>
          <Button type="button" size="sm" variant="outline" onClick={() => setGuests((g) => Math.max(1, g - 1))}>−</Button>
          <CashKeypadField label="Persone della prenotazione" decimals={false} min={1} max={200} value={guests} onChange={setGuests} className="min-h-10 w-20 rounded-lg border border-border bg-card px-2 text-center text-lg font-bold" />
          <Button type="button" size="sm" variant="outline" onClick={() => setGuests((g) => Math.min(200, g + 1))}>+</Button>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border bg-card p-3">
          <p className="text-sm font-bold">Prodotti ordinati</p>
          {menuProducts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <select value={selectedMenuId} onChange={(e) => setSelectedMenuId(e.target.value)} className="min-h-11 flex-1 rounded-xl border border-border bg-background px-3 text-sm">
                <option value="">Scegli dal menu del locale…</option>
                {menuProducts.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {euro(p.price)}</option>
                ))}
              </select>
              <Button type="button" variant="secondary" disabled={!selectedMenuId} onClick={addFromMenu}><Plus size={16} />Aggiungi</Button>
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-[1fr_5rem_6.5rem_auto]">
            <input type="text" placeholder="Oppure prodotto speciale (es. Torta 10 pers.)" value={customName} onChange={(e) => setCustomName(e.target.value)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm" />
            <CashKeypadField label="Quantità" placeholder="Qtà" decimals={false} min={1} max={999} value={(customQty === '' ? null : Number(customQty) || 0)} onChange={v => setCustomQty(String(v))} className="min-h-11 rounded-xl border border-border bg-background px-2 text-center text-sm" />
            <CashKeypadField label="Prezzo" unit="€" placeholder="Prezzo €" value={(customPrice === '' ? null : Number(customPrice) || 0)} onChange={v => setCustomPrice(String(v))} className="min-h-11 rounded-xl border border-border bg-background px-2 text-left text-sm" />
            <Button type="button" variant="outline" disabled={!customName.trim()} onClick={addCustomItem}><Plus size={16} />Voce</Button>
          </div>
          {items.length > 0 && (
            <ul className="divide-y rounded-lg border bg-background">
              {items.map((it, idx) => (
                <li key={`${it.name}-${idx}`} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="font-medium">{it.name}</span>
                  <div className="flex items-center gap-2">
                    <CashKeypadField label={`Quantità ${it.name}`} decimals={false} min={1} max={999} value={it.qty} onChange={v => setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: v } : r)))} className="w-14 rounded border bg-card px-1.5 py-1 text-center text-sm" />
                    <span className="w-16 text-right font-semibold">{euro(it.qty * it.price)}</span>
                    <Button type="button" size="icon" variant="ghost" aria-label="Rimuovi prodotto" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}><Trash2 size={15} /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
            <label className="flex items-center gap-2 font-semibold">
              <span>Acconto versato (€):</span>
              <CashKeypadField label="Acconto" unit="€" placeholder="0,00" value={(deposit === '' ? null : Number(deposit) || 0)} onChange={v => setDeposit(String(v))} className="min-h-10 w-24 rounded-lg border border-border bg-background px-2 text-left text-sm" />
            </label>
            <span className="font-bold">Totale stimato: {euro(total)}</span>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold">
          <span>Avviso il giorno stabilito</span>
          <select value={remindMode} onChange={(e) => setRemindMode(e.target.value as ReservationRemindMode)} className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm">
            {(Object.keys(REMIND_MODE_LABELS) as ReservationRemindMode[]).map((k) => (
              <option key={k} value={k}>{REMIND_MODE_LABELS[k]}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-semibold">
          <span>Note (allergie, seggiolone, dettagli)</span>
          <input type="text" maxLength={500} placeholder="Facoltativo" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm" />
        </label>
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Annulla</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Salvataggio…' : 'Salva prenotazione'}</Button>
      </div>
    </form>
  );
}