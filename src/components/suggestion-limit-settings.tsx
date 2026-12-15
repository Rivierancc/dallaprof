import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { bannerQueryOptions } from './display-banner';
import { CashKeypadField } from './cash-keypad';
import { saveSuggestionLimit } from '@/lib/suggestion-limit.functions';
import { suggestionLimit } from '@/lib/suggestion-limit';

export function SuggestionLimitSettings() {
  const { data, isError } = useQuery(bannerQueryOptions);
  const [draft, setDraft] = useState<number | null>(null);
  const qc = useQueryClient();
  const save = useServerFn(saveSuggestionLimit);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['banner'] });
      setDraft(null);
      toast.success('Limite suggerimenti salvato');
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const value = draft ?? suggestionLimit(data);
  return <details className="mb-5 rounded-xl border bg-card p-4">
    <summary className="tap cursor-pointer text-xl font-bold">💡 Suggerimenti prima di chiudere l’ordine · {data ? value || 'Nessun limite' : '…'}</summary>
    {!data ? <p role={isError ? 'alert' : 'status'}>{isError ? 'Impostazioni non disponibili. Riprova.' : 'Caricamento…'}</p> : <div className="mt-4 grid gap-4">
      <p>Decidi quanti pezzi suggeriti si possono aggiungere in tutto all’ordine. Raggiunto il massimo, il cliente completa le eventuali scelte del piatto e passa al carrello.</p>
      <div className="flex flex-wrap items-center gap-3">
        {[1, 2, 0].map(n => <button type="button" key={n} disabled={mutation.isPending} aria-pressed={value === n} onClick={() => setDraft(n)} className={`tap rounded-xl px-5 py-3 text-xl font-bold ${value === n ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>{n || 'Nessun limite'}</button>)}
        <label className="flex flex-wrap items-center gap-3">Massimo pezzi
          <CashKeypadField label="Massimo pezzi suggeriti per ordine" className="rounded-xl border bg-secondary px-5 py-3 text-xl font-bold" value={value} onChange={setDraft} decimals={false} min={0} max={999} />
        </label>
        <button type="button" disabled={mutation.isPending || draft === null} onClick={() => mutation.mutate({ data: { limit: value } })} className="tap rounded-xl bg-primary px-5 py-3 text-xl font-bold text-primary-foreground disabled:opacity-50">{mutation.isPending ? 'Salvataggio…' : 'Salva limite suggerimenti'}</button>
      </div>
      <p className="text-muted-foreground">0 = nessun limite. Il massimo vale anche per il tasto + nel carrello. I prodotti acquistati normalmente non sono limitati.</p>
    </div>}
  </details>;
}
