import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronsRight, KeyRound, Lock, Monitor, RefreshCw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { getCashSlideUnlock, saveCashSlideUnlock, saveCashTotemSync } from '@/lib/cash-backoffice.functions';

export type BackOfficeAccessData = {
  slideUnlock: boolean;
  totemSync: boolean;
  hasTotem: boolean;
  cashIsOpen: boolean;
};

export type BackOfficeAccessProps = {
  loadSetting?: () => Promise<BackOfficeAccessData>;
  saveSlide?: (slideUnlock: boolean) => Promise<{ slideUnlock: boolean }>;
  saveTotem?: (totemSync: boolean) => Promise<{ totemSync: boolean }>;
};

export function BackOfficeAccess({ loadSetting, saveSlide, saveTotem }: BackOfficeAccessProps = {}) {
  const qc = useQueryClient();
  const fetchSetting = useServerFn(getCashSlideUnlock);
  const updateSetting = useServerFn(saveCashSlideUnlock);
  const updateTotemSync = useServerFn(saveCashTotemSync);
  const [notice, setNotice] = useState('');

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['cash-slide-unlock-setting'],
    queryFn: () => (loadSetting ? loadSetting() : fetchSetting()),
  });

  const save = useMutation({
    mutationFn: (slideUnlock: boolean) => (saveSlide ? saveSlide(slideUnlock) : updateSetting({ data: { slideUnlock } })),
    onSuccess: (res) => {
      qc.setQueryData(['cash-slide-unlock-setting'], (prev: BackOfficeAccessData | undefined) =>
        prev
          ? { ...prev, slideUnlock: res.slideUnlock }
          : { slideUnlock: res.slideUnlock, totemSync: false, hasTotem: false, cashIsOpen: true },
      );
      setNotice(
        res.slideUnlock
          ? 'Entrata rapida con scorrimento «Apertura» attivata ✓'
          : 'Entrata con PIN del personale attivata ✓',
      );
    },
    onError: (e: Error) => setNotice(e.message || 'Impossibile salvare l’impostazione.'),
  });

  const saveSync = useMutation({
    mutationFn: (totemSync: boolean) => (saveTotem ? saveTotem(totemSync) : updateTotemSync({ data: { totemSync } })),
    onSuccess: (res) => {
      qc.setQueryData(['cash-slide-unlock-setting'], (prev: BackOfficeAccessData | undefined) =>
        prev ? { ...prev, totemSync: res.totemSync } : prev,
      );
      void qc.invalidateQueries({ queryKey: ['license'] });
      setNotice(
        res.totemSync
          ? 'Totem collegato all’apertura e chiusura della cassa ✓'
          : 'Totem scollegato dalla cassa: ora segue i suoi orari programmati ✓',
      );
    },
    onError: (e: Error) => setNotice(e.message || 'Impossibile salvare il collegamento con il Totem.'),
  });

  const loaded = Boolean(data);
  const enabled = data?.slideUnlock ?? false;
  const totemSync = data?.totemSync ?? false;
  const hasTotem = data?.hasTotem ?? false;
  const chooseMode = (nextSlide: boolean) => {
    if (save.isPending) return;
    if (loaded && enabled === nextSlide) return;
    setNotice('');
    save.mutate(nextSlide);
  };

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
        <div role="status" className="rounded-lg border bg-background px-4 py-3 text-sm font-semibold">{notice}</div>
      )}

      {isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
          <span>Impossibile leggere lo stato attuale. Puoi comunque scegliere la modalità qui sotto o riprovare.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
            <RefreshCw size={15} />Riprova
          </Button>
        </div>
      )}

      <div className="space-y-3 rounded-xl border bg-background p-4">
        <div className="space-y-1">
          <p className="text-base font-bold">Modalità di apertura della Cassa Banco</p>
          <p className="text-sm text-muted-foreground">
            {isPending && !loaded
              ? 'Caricamento impostazione…'
              : enabled
                ? 'Modalità attiva: entrata rapida con scorrimento «Apertura» (senza PIN).'
                : 'Modalità attiva: richiesta del PIN del personale all’apertura.'}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Modalità di apertura della Cassa Banco">
          <button
            type="button"
            aria-pressed={loaded && enabled}
            disabled={save.isPending}
            onClick={() => chooseMode(true)}
            className={`flex min-h-24 flex-col items-start justify-between gap-2 rounded-xl border-2 p-4 text-left transition-colors disabled:opacity-60 ${
              loaded && enabled
                ? 'border-primary bg-primary/10 text-foreground shadow-sm'
                : 'border-border bg-card text-foreground hover:border-primary/50'
            }`}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-base font-bold">
                <ChevronsRight size={20} className="shrink-0 text-primary" />
                Entrata rapida con scorrimento
              </span>
              {loaded && enabled && (
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">Attivo</span>
              )}
            </span>
            <span className="text-sm text-muted-foreground">
              Apre la cassa con lo slide «Apertura», senza digitare il PIN.
            </span>
          </button>

          <button
            type="button"
            aria-pressed={loaded && !enabled}
            disabled={save.isPending}
            onClick={() => chooseMode(false)}
            className={`flex min-h-24 flex-col items-start justify-between gap-2 rounded-xl border-2 p-4 text-left transition-colors disabled:opacity-60 ${
              loaded && !enabled
                ? 'border-primary bg-primary/10 text-foreground shadow-sm'
                : 'border-border bg-card text-foreground hover:border-primary/50'
            }`}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-base font-bold">
                <Lock size={18} className="shrink-0 text-primary" />
                Richiedi PIN del personale
              </span>
              {loaded && !enabled && (
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">Attivo</span>
              )}
            </span>
            <span className="text-sm text-muted-foreground">
              Chiede il PIN sul tastierino ogni volta che si apre la cassa.
            </span>
          </button>
        </div>
      </div>

      {hasTotem && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background p-4">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="flex items-center gap-2 text-base font-bold">
              <Monitor size={18} className="shrink-0 text-primary" />
              Attiva e disattiva il Totem con apertura e chiusura cassa
            </p>
            <p className="text-sm text-muted-foreground">
              {totemSync
                ? 'Attivo: aprendo la cassa il Totem si attiva subito; chiudendo la cassa il Totem va in standby a schermo oscurato e blocca gli ordini fino alla prossima apertura.'
                : 'Disattivo: il Totem resta autonomo e segue i propri orari e giorni programmati in Admin, indipendentemente dalla cassa.'}
            </p>
          </div>
          <Button
            type="button"
            variant={totemSync ? 'default' : 'outline'}
            aria-pressed={totemSync}
            disabled={isPending || saveSync.isPending || !loaded}
            onClick={() => {
              setNotice('');
              saveSync.mutate(!totemSync);
            }}
            className="min-w-28 font-bold"
          >
            {totemSync ? 'Attivo' : 'Disattivo'}
          </Button>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border bg-background/70 p-4 text-sm text-muted-foreground">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">Protezione delle sezioni riservate</p>
          <p>
            Anche con lo scorrimento attivo, <strong>Back Office, Gestione Menu, Admin, Cucina e Scorte</strong> continuano sempre a chiedere il PIN. Se passi alla modalità con PIN, le casse aperte senza PIN tornano subito a richiederlo.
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