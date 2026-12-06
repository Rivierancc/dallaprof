import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TimeSelect } from '@/components/time-select';
import { expiryNotificationsQuery } from '@/lib/product-expiry-query';
import { saveExpiryNotifications } from '@/lib/product-expiry.functions';
import type { ExpiryNotificationSettings } from '@/lib/expiry-notifications';

export function ExpiryNotificationSettingsPanel() {
  const { data, error } = useQuery(expiryNotificationsQuery);
  const [draft, setDraft] = useState<ExpiryNotificationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const save = useServerFn(saveExpiryNotifications);
  const qc = useQueryClient();
  useEffect(() => { if (!draft && data) setDraft(data); }, [data, draft]);
  if (error) return <p role="alert">Contatti degli avvisi non disponibili.</p>;
  if (!draft) return <p>Caricamento contatti…</p>;
  return <form className="space-y-4 border-y py-5" aria-label="Contatti e orario degli avvisi" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setNotice('');
    try { await save({ data: draft }); await qc.invalidateQueries({ queryKey: expiryNotificationsQuery.queryKey }); setNotice('Contatti e orario salvati.'); }
    catch (err) { setNotice(err instanceof Error ? err.message : 'Salvataggio non riuscito.'); }
    finally { setBusy(false); }
  }}>
    <h3 className="text-xl font-bold">Contatti e orario degli avvisi</h3>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="space-y-2 font-semibold">Email avvisi<Input type="email" maxLength={254} value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} /></label>
      <TimeSelect label="Orario email · Italia" value={draft.time} allMinutes onChange={time => setDraft({ ...draft, time })} />
      <label className="space-y-2 font-semibold">WhatsApp 1<Input type="tel" maxLength={25} value={draft.phone1} onChange={e => setDraft({ ...draft, phone1: e.target.value })} /></label>
      <label className="space-y-2 font-semibold">WhatsApp 2<Input type="tel" maxLength={25} value={draft.phone2} onChange={e => setDraft({ ...draft, phone2: e.target.value })} /></label>
    </div>
    <p role="status" className="text-sm text-muted-foreground">Email automatiche non ancora attive: configurazione del mittente necessaria.</p>
    {notice && <p role="status">{notice}</p>}
    <Button type="submit" disabled={busy}><Save size={18} />{busy ? 'Salvataggio…' : 'Salva contatti e orario'}</Button>
  </form>;
}