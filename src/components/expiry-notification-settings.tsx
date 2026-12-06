import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Mail, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TimeSelect } from '@/components/time-select';
import { expiryNotificationsQuery } from '@/lib/product-expiry-query';
import { saveExpiryNotifications, sendTestExpiryEmail } from '@/lib/product-expiry.functions';
import type { ExpiryNotificationSettings } from '@/lib/expiry-notifications';

export function ExpiryNotificationSettingsPanel() {
  const { data, error } = useQuery(expiryNotificationsQuery);
  const [draft, setDraft] = useState<ExpiryNotificationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState('');
  const save = useServerFn(saveExpiryNotifications);
  const sendTest = useServerFn(sendTestExpiryEmail);
  const qc = useQueryClient();
  useEffect(() => {
    if (!draft && data) setDraft({ email: data.email, phone1: data.phone1, phone2: data.phone2, time: data.time });
  }, [data, draft]);
  if (error) return <p role="alert">Contatti degli avvisi non disponibili.</p>;
  if (!draft) return <p>Caricamento contatti…</p>;
  const emailEnabled = Boolean(data?.emailEnabled);
  const savedEmail = data?.email ?? '';
  const emailDirty = draft.email.trim().toLowerCase() !== savedEmail;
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
    <p role="status" className="text-sm text-muted-foreground">
      {emailEnabled
        ? (savedEmail
          ? `Email automatiche attive da info@dallaprof.food verso ${savedEmail} (una al giorno dopo l’orario scelto, solo se ci sono prodotti in scadenza).${data?.lastSentDate ? ` Ultimo invio: ${data.lastSentDate}.` : ''}`
          : 'Inserisci e salva un indirizzo email per attivare il riepilogo automatico da info@dallaprof.food.')
        : 'Invio email automatico attivo solo per Dalla Prof. Su questo locale restano disponibili gli avvisi a schermo e WhatsApp.'}
    </p>
    {notice && <p role="status">{notice}</p>}
    <div className="flex flex-wrap gap-3">
      <Button type="submit" disabled={busy || testing}><Save size={18} />{busy ? 'Salvataggio…' : 'Salva contatti e orario'}</Button>
      {emailEnabled && (
        <Button type="button" variant="secondary" disabled={busy || testing || !savedEmail || emailDirty} onClick={async () => {
          setTesting(true); setNotice('');
          try {
            const res = await sendTest();
            setNotice(`Email di prova inviata da info@dallaprof.food a ${res.to}${res.dueCount ? ` (${res.dueCount} prodotti in scadenza)` : ' (nessun prodotto in scadenza)'}.`);
          } catch (err) {
            setNotice(err instanceof Error ? err.message : 'Invio email di prova non riuscito.');
          } finally { setTesting(false); }
        }}><Mail size={18} />{testing ? 'Invio prova…' : 'Invia email di prova ora'}</Button>
      )}
    </div>
  </form>;
}