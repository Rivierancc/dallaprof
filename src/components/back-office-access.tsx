import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { getCashSlideUnlock, saveCashSlideUnlock } from '@/lib/cash-backoffice.functions';

export function BackOfficeAccess() {
  const qc = useQueryClient();
  const fetchSetting = useServerFn(getCashSlideUnlock);
  const updateSetting = useServerFn(saveCashSlideUnlock);
  const [notice, setNotice] = useState('');

  const { data, isPending, isError } = useQuery({
    queryKey: ['cash-slide-unlock-setting'],
    queryFn: () => fetchSetting(),
  });

  const save = useMutation({
    mutationFn: (slideUnlock: boolean) => updateSetting({ data: { slideUnlock } }),
    onSuccess: (res) => {
      qc.setQueryData(['cash-slide-unlock-setting'], res);
      setNotice(
        res.slideUnlock
          ? 'Apertura Cassa Banco con scorrimento «Apertura» attivata ✓'
          : 'Apertura Cassa Banco riportata con PIN obbligatorio ✓',
      );
    },
    onError: (e: Error) => setNotice(e.message || 'Impossibile salvare l’impostazione.'),
  });

  const enabled = data?.slideUnlock ?? false;

  return (
    <section className="cash-bo-card space-y-5 bg-card">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <KeyRound size={20} />
        </span>
        <div>
          <h2 className="text-xl font-bold">Accesso alla Cassa Banco</h2>
          <p className="text-sm text-muted-foreground">
            Scegli se aprire la Cassa Banco inserendo il PIN oppure con un semplice scorrimento «Apertura» da sinistra verso destra.
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border bg-background px-4 py-3 text-sm font-semibold">{notice}</div>
      )}

      {isError ? (
        <p className="text-sm font-semibold text-destructive">Impossibile caricare l’impostazione corrente.</p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background p-4">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-base font-bold">Apertura cassa senza password (scorrimento «Apertura»)</p>
            <p className="text-sm text-muted-foreground">
              {enabled
                ? 'Attivo: all’apertura della Cassa Banco compare lo scorrimento «Apertura» invece del PIN.'
                : 'Disattivo: per aprire la Cassa Banco serve inserire il PIN del personale.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            disabled={isPending || save.isPending || !data}
            onClick={() => {
              setNotice('');
              save.mutate(!enabled);
            }}
            className={`relative inline-flex h-9 w-16 shrink-0 items-center rounded-full border-2 transition-colors disabled:opacity-50 ${
              enabled ? 'border-primary bg-primary' : 'border-border bg-secondary'
            }`}
          >
            <span
              className={`inline-block size-7 rounded-full bg-card shadow transition-transform ${
                enabled ? 'translate-x-7' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border bg-background/70 p-4 text-sm text-muted-foreground">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">Protezione delle sezioni riservate</p>
          <p>
            Anche con lo scorrimento attivo, <strong>Back Office, Gestione Menu, Admin, Cucina e Scorte</strong> continuano sempre a chiedere il PIN. Se disattivi l’opzione, le casse aperte senza PIN tornano subito a richiederlo.
          </p>
          {enabled && (
            <p className="pt-1 font-medium text-foreground">
              Nota: chiunque apra l’indirizzo della Cassa Banco potrà sbloccarla con lo scorrimento; mantieni questa opzione attiva solo se usi dispositivi riservati al banco.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}