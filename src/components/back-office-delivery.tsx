import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashKeypadField } from '@/components/cash-keypad';
import { DeliverooIcon } from '@/components/deliveroo-icon';
import { JustEatIcon } from '@/components/justeat-icon';
import { cashBackOfficeSummary, saveDeliveryChannels } from '@/lib/cash-backoffice.functions';
import { cashQueryOptions } from '@/lib/cash-bank-query';
import { localDayIsoRange, ymdOf } from '@/lib/reorder-report';

export function BackOfficeDelivery() {
  const qc = useQueryClient();
  const save = useServerFn(saveDeliveryChannels);
  const today = ymdOf(new Date());
  const { fromIso, toIso } = localDayIsoRange(today, today);

  const { data, isLoading } = useQuery({
    queryKey: ['cash-backoffice-summary', fromIso, toIso],
    queryFn: () => cashBackOfficeSummary({ data: { fromIso, toIso } }),
  });

  const [draft, setDraft] = useState<{ deliverooEnabled: boolean; justeatEnabled: boolean; justeatFeeText: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!draft && data) {
      setDraft({
        deliverooEnabled: data.channels.deliverooEnabled,
        justeatEnabled: data.channels.justeatEnabled,
        justeatFeeText: data.channels.justeatFee.toFixed(2).replace('.', ','),
      });
    }
  }, [data, draft]);

  if (isLoading || !draft || !data) {
    return <p className="py-12 text-center text-muted-foreground">Caricamento impostazioni delivery…</p>;
  }

  const handleSave = async () => {
    const fee = Number(draft.justeatFeeText.replace(',', '.'));
    if (!Number.isFinite(fee) || fee < 0 || fee > 50) {
      setMessage('Inserisci una commissione Just Eat valida (es. 0,30).');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await save({
        data: {
          deliverooEnabled: draft.deliverooEnabled,
          justeatEnabled: draft.justeatEnabled,
          justeatFee: fee,
        },
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['cash-backoffice-summary'] }),
        qc.invalidateQueries({ queryKey: cashQueryOptions.queryKey }),
      ]);
      setMessage('Impostazioni salvate ✓');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Salvataggio non riuscito.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Canali Delivery in Cassa</h2>
        <p className="text-sm text-muted-foreground">
          Attiva o disattiva Deliveroo e Just Eat per questo locale. Quando sono accesi compaiono subito in fondo alle categorie della Cassa con icone, colori e scontrino diretto già predisposti.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="cash-bo-card cash-bo-metric-deliveroo space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <DeliverooIcon size={34} />
              <div>
                <h3 className="text-lg font-extrabold">Deliveroo</h3>
                <p className="text-xs opacity-80">{data.deliveryCounts.deliveroo} prodotti attivi nel listino</p>
              </div>
            </div>
            <Button
              variant={draft.deliverooEnabled ? 'default' : 'outline'}
              aria-pressed={draft.deliverooEnabled}
              onClick={() => setDraft({ ...draft, deliverooEnabled: !draft.deliverooEnabled })}
            >
              {draft.deliverooEnabled ? 'Attivo ✓' : 'Spento'}
            </Button>
          </div>
          <p className="text-sm opacity-90">
            Listino azzurro dedicato, asporto forzato, blocco commistione con i piatti del locale e tasto diretto «Emetti scontrino Deliveroo».
          </p>
        </article>

        <article className="cash-bo-card cash-bo-metric-justeat space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <JustEatIcon size={34} />
              <div>
                <h3 className="text-lg font-extrabold">Just Eat</h3>
                <p className="text-xs opacity-80">{data.deliveryCounts.justeat} prodotti attivi nel listino</p>
              </div>
            </div>
            <Button
              variant={draft.justeatEnabled ? 'default' : 'outline'}
              aria-pressed={draft.justeatEnabled}
              onClick={() => setDraft({ ...draft, justeatEnabled: !draft.justeatEnabled })}
            >
              {draft.justeatEnabled ? 'Attivo ✓' : 'Spento'}
            </Button>
          </div>
          <p className="text-sm opacity-90">
            Listino arancione dedicato, asporto forzato, sconti e commissione al netto dello sconto con tasto diretto «Emetti scontrino Just Eat».
          </p>
          <label className="flex items-center justify-between gap-3 border-t pt-3 text-sm font-bold">
            <span>Commissione predefinita (€)</span>
            <CashKeypadField
              label="Commissione Just Eat predefinita"
              unit="€"
              max={50}
              value={Number(draft.justeatFeeText.replace(',', '.')) || 0}
              onChange={v => setDraft({ ...draft, justeatFeeText: v.toFixed(2).replace('.', ',') })}
              className="w-24 rounded-md border bg-card px-2.5 py-1.5 text-right text-foreground"
            />
          </label>
        </article>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={busy} onClick={() => void handleSave()}>
          <Check size={18} />{busy ? 'Salvataggio…' : 'Salva canali delivery'}
        </Button>
        {message && <span className="text-sm font-semibold text-primary">{message}</span>}
      </div>
    </div>
  );
}