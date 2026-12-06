import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AlertTriangle, Check, Pencil, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { expiryNotificationsQuery, productExpiryQuery } from '@/lib/product-expiry-query';
import { ExpiryNotificationSettingsPanel } from './expiry-notification-settings';
import { ExpiryWhatsApp } from './expiry-whatsapp';
import { saveProductExpiry } from '@/lib/product-expiry.functions';
import { DEFAULT_EXPIRY_ALERT_DAYS, expiryAlert, expiryLabel, MAX_EXPIRY_ALERT_DAYS, MIN_EXPIRY_ALERT_DAYS, type ProductExpiry } from '@/lib/product-expiry';
import { toIsoDate } from '@/lib/reservations';

type Draft = Omit<ProductExpiry, 'id'> & { id?: string };
const blank = (): Draft => ({ product_name: '', batch: '', quantity: '', expiry_date: '', alert_lead_days: DEFAULT_EXPIRY_ALERT_DAYS, notes: '', status: 'active' });

export function BackOfficeExpiries() {
  const { data: rows = [], isPending, error } = useQuery(productExpiryQuery);
  const { data: contacts } = useQuery(expiryNotificationsQuery);
  const qc = useQueryClient();
  const save = useServerFn(saveProductExpiry);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [leadInput, setLeadInput] = useState(String(DEFAULT_EXPIRY_ALERT_DAYS));
  const [filter, setFilter] = useState<'active' | 'alerts' | 'archive'>('active');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const today = toIsoDate(new Date());
  const visible = rows.filter(row => (filter === 'archive' ? row.status !== 'active' : row.status === 'active') && (filter !== 'alerts' || expiryAlert(row, today)) && `${row.product_name} ${row.batch}`.toLocaleLowerCase('it').includes(search.toLocaleLowerCase('it')));
  const openDraft = (next: Draft) => { setDraft(next); setLeadInput(String(next.alert_lead_days)); setNotice(''); };

  const submit = async (value: Draft) => {
    setBusy(true); setNotice('');
    try {
      await save({ data: value });
      await qc.invalidateQueries({ queryKey: productExpiryQuery.queryKey });
      setDraft(null); setNotice('Scadenziario aggiornato.');
    } catch (err) { setNotice(err instanceof Error ? err.message : 'Salvataggio non riuscito.'); }
    finally { setBusy(false); }
  };

  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-bold">Scadenziario prodotti</h2>
      <Button disabled={busy} onClick={() => openDraft(blank())}><Plus size={18} />Nuova scadenza</Button>
    </div>
    {notice && <p role="status" className="rounded-md border bg-card p-3">{notice}</p>}
    {error && <p role="alert" className="text-destructive">Scadenziario non disponibile. Riprova.</p>}
    <ExpiryNotificationSettingsPanel />
    <ExpiryWhatsApp settings={contacts} rows={rows} today={today} />
    {draft && <form className="space-y-4 border-y py-5" onSubmit={event => {
      event.preventDefault();
      const days = Number(leadInput);
      if (!Number.isInteger(days) || days < MIN_EXPIRY_ALERT_DAYS || days > MAX_EXPIRY_ALERT_DAYS) {
        setNotice(`Inserisci un numero intero di giorni di anticipo tra ${MIN_EXPIRY_ALERT_DAYS} e ${MAX_EXPIRY_ALERT_DAYS}.`);
        return;
      }
      void submit({ ...draft, alert_lead_days: days });
    }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 font-semibold">Prodotto<Input required maxLength={120} value={draft.product_name} onChange={e => setDraft({ ...draft, product_name: e.target.value })} /></label>
        <label className="space-y-2 font-semibold">Scadenza<Input type="date" required value={draft.expiry_date} onChange={e => setDraft({ ...draft, expiry_date: e.target.value })} /></label>
        <label className="space-y-2 font-semibold">Giorni di anticipo allerta<Input type="number" inputMode="numeric" min={MIN_EXPIRY_ALERT_DAYS} max={MAX_EXPIRY_ALERT_DAYS} step={1} required value={leadInput} onChange={e => setLeadInput(e.target.value)} /></label>
        <label className="space-y-2 font-semibold">Lotto<Input maxLength={120} value={draft.batch} onChange={e => setDraft({ ...draft, batch: e.target.value })} /></label>
        <label className="space-y-2 font-semibold">Quantità<Input maxLength={80} value={draft.quantity} onChange={e => setDraft({ ...draft, quantity: e.target.value })} /></label>
        <label className="space-y-2 font-semibold">Note<Input maxLength={500} value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} /></label>
      </div>
      <div className="flex gap-3"><Button type="submit" disabled={busy}><Check size={18} />{busy ? 'Salvataggio…' : 'Salva'}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(null)}><X size={18} />Annulla</Button></div>
    </form>}
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtro scadenze">
      <Button variant={filter === 'active' ? 'default' : 'outline'} aria-pressed={filter === 'active'} onClick={() => setFilter('active')}>In magazzino</Button>
      <Button variant={filter === 'alerts' ? 'default' : 'outline'} aria-pressed={filter === 'alerts'} onClick={() => setFilter('alerts')}><AlertTriangle size={18} />In scadenza</Button>
      <Button variant={filter === 'archive' ? 'default' : 'outline'} aria-pressed={filter === 'archive'} onClick={() => setFilter('archive')}>Archivio</Button>
    </div>
    <Input aria-label="Cerca prodotto o lotto" placeholder="Cerca prodotto o lotto" value={search} onChange={e => setSearch(e.target.value)} />
    {isPending ? <p>Caricamento…</p> : visible.length === 0 ? <p className="py-8 text-muted-foreground">Nessun prodotto in questa selezione.</p> : <ul className="divide-y border-y">
      {visible.map(row => <li key={row.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
        <div className="min-w-0 flex-1 space-y-1 break-words">
          <h3 className="text-xl font-bold">{row.product_name}</h3>
          <p className="text-muted-foreground">{row.batch && `Lotto ${row.batch} · `}{row.quantity && `${row.quantity} · `}{new Date(`${row.expiry_date}T12:00:00`).toLocaleDateString('it-IT')} · Allerta {row.alert_lead_days} {row.alert_lead_days === 1 ? 'giorno' : 'giorni'} prima</p>
          {row.status === 'active' ? <p className={`flex items-center gap-2 font-bold ${expiryAlert(row, today) === 'danger' ? 'text-destructive' : 'text-foreground'}`}>{expiryAlert(row, today) && <AlertTriangle size={20} className="shrink-0" />}{expiryLabel(row.expiry_date, today)}</p> : <p className="font-bold text-muted-foreground">{row.status === 'used' ? 'Utilizzato' : 'Eliminato dal magazzino'}</p>}
          {row.notes && <p className="text-sm text-muted-foreground">{row.notes}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => openDraft(row)} aria-label={`Modifica ${row.product_name}`}><Pencil size={18} />Modifica</Button>
          {row.status === 'active' ? <>
            <Button variant="outline" disabled={busy} onClick={() => void submit({ ...row, status: 'used' })}><Check size={18} />Utilizzato</Button>
            <Button variant="destructive" disabled={busy} onClick={() => { if (window.confirm(`Segnare ${row.product_name} come eliminato dal magazzino?`)) void submit({ ...row, status: 'discarded' }); }}>Eliminato</Button>
          </> : <Button variant="outline" disabled={busy} onClick={() => void submit({ ...row, status: 'active' })}>Ripristina</Button>}
        </div>
      </li>)}
    </ul>}
  </section>;
}