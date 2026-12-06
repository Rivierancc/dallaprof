import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { AlertOctagon, AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { expiryNotificationsQuery, productExpiryQuery } from '@/lib/product-expiry-query';
import { ExpiryWhatsApp } from './expiry-whatsapp';
import { expiryAlert, expiryAlertKey, expiryLabel } from '@/lib/product-expiry';
import { toIsoDate } from '@/lib/reservations';
import { browserSlug } from '@/lib/venue';
import { cashStatus } from '@/lib/cash-bank.functions';

export function ProductExpiryAlert() {
  const { data: access, isFetching: checkingAccess, error: accessError } = useQuery({ queryKey: ['expiry-alert-access'], queryFn: () => cashStatus(), staleTime: 0, refetchInterval: 60000 });
  const allowed = Boolean(access?.enabled && (access.unlocked || access.manager));
  const { data: rows = [] } = useQuery({ ...productExpiryQuery, enabled: allowed });
  const { data: contacts } = useQuery({ ...expiryNotificationsQuery, enabled: allowed });
  const [today, setToday] = useState('');
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    const key = `product-expiry-seen:${browserSlug()}`;
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(stored)) setDismissed(stored.filter((v): v is string => typeof v === 'string'));
    } catch { /* Il promemoria resta visibile se la memoria locale non è disponibile. */ }
    const update = () => setToday(toIsoDate(new Date()));
    update();
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update); };
  }, []);
  if (!today || !allowed || checkingAccess || accessError) return null;
  const due = rows.filter(row => expiryAlert(row, today) && !dismissed.includes(expiryAlertKey(row, today)));
  if (!due.length) return null;
  const danger = due.some(row => expiryAlert(row, today) === 'danger');
  const Icon = danger ? AlertOctagon : AlertTriangle;
  return <aside role="alert" aria-label="Avviso scadenze prodotti" className={`fixed inset-x-3 bottom-3 z-[100] mx-auto max-h-[65vh] max-w-2xl overflow-y-auto rounded-md border-2 bg-card p-4 text-card-foreground shadow-lg ${danger ? 'border-destructive' : 'border-primary'}`}>
    <div className="flex items-start justify-between gap-3">
      <h2 className={`flex items-center gap-2 text-xl font-bold ${danger ? 'text-destructive' : ''}`}><Icon size={24} className="shrink-0" />{danger ? 'ATTENZIONE · Prodotti in scadenza o scaduti' : 'Prodotti prossimi alla scadenza'}</h2>
      <Button variant="ghost" size="icon" aria-label="Ho letto, nascondi per oggi" title="Ho letto, nascondi per oggi" onClick={() => {
        const next = [...dismissed.filter(key => key.startsWith(today)), ...due.map(row => expiryAlertKey(row, today))];
        setDismissed(next);
        try { localStorage.setItem(`product-expiry-seen:${browserSlug()}`, JSON.stringify(next)); } catch { /* Solo per questa sessione. */ }
      }}><X size={20} /></Button>
    </div>
    <ul className="my-3 divide-y">
      {due.map(row => <li key={row.id} className="py-2 break-words"><strong>{row.product_name}</strong>{row.batch && ` · Lotto ${row.batch}`}<p className={`font-semibold ${expiryAlert(row, today) === 'danger' ? 'text-destructive' : ''}`}>{expiryLabel(row.expiry_date, today)}{row.quantity && ` · ${row.quantity}`}</p></li>)}
    </ul>
    <div className="space-y-2"><ExpiryWhatsApp settings={contacts} rows={due} today={today} />
    <Button asChild variant="outline"><Link to="/back-office" search={{ expiries: true }}>Apri scadenziario</Link></Button></div>
  </aside>;
}