import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronsRight, Eye, EyeOff, KeyRound, Lock, LockKeyhole, Monitor, RefreshCw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { validatePinChange } from '@/lib/access';
import { getCashSlideUnlock, saveCashSlideUnlock, saveCashTotemSync } from '@/lib/cash-backoffice.functions';
import { gateFlags } from '@/lib/gate';
import { changeStaffPin } from '@/lib/kitchen.functions';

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
  savePin?: (current: string, next: string, confirmation: string) => Promise<void>;
};

export function BackOfficeAccess({ loadSetting, saveSlide, saveTotem, savePin }: BackOfficeAccessProps = {}) {
  const qc = useQueryClient();
  const fetchSetting = useServerFn(getCashSlideUnlock);
  const updateSetting = useServerFn(saveCashSlideUnlock);
  const updateTotemSync = useServerFn(saveCashTotemSync);
  const updatePin = useServerFn(changeStaffPin);
  const [notice, setNotice] = useState('');
  const [pinForm, setPinForm] = useState({ current: '', next: '', confirmation: '' });
  const [showPin, setShowPin] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState('');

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

  const handlePinSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pinBusy) return;
    setPinErr('');
    setPinMsg('');
    setPinBusy(true);
    try {
      validatePinChange(pinForm.current, pinForm.next, pinForm.confirmation);
      if (savePin) await savePin(pinForm.current, pinForm.next, pinForm.confirmation);
      else await updatePin({ data: { current: pinForm.current, next: pinForm.next, confirmation: pinForm.confirmation, ...gateFlags() } });
      setPinForm({ current: '', next: '', confirmation: '' });
      setPinMsg('PIN del personale aggiornato ✓');
    } catch (e) {
      setPinErr(e instanceof Error ? e.message : 'Impossibile aggiornare il PIN.');
    } finally {
      setPinBusy(false);
    }
  };

  return (
    <section className="cash-bo-card space-y-5 bg-card">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <KeyRound size={20} />
        </span>
        <div>
          <h2 className="text-xl font-bold">Accesso alla Cassa</h2>
          <p className="text-sm text-muted-foreground">
            Scegli se aprire la Cassa inserendo ogni volta il PIN oppure con un semplice scorrimento «Apertura» da sinistra verso destra.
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
          <p className="text-base font-bold">Modalità di apertura della Cassa</p>
          <p className="text-sm text-muted-foreground">
            {isPending && !loaded
              ? 'Caricamento impostazione…'
              : enabled
                ? 'Modalità attiva: entrata rapida con scorrimento «Apertura» (senza PIN).'
                : 'Modalità attiva: richiesta del PIN del personale all’apertura.'}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Modalità di apertura della Cassa">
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
              Apre la cassa con lo slide «Apertura», senza digitare il PIN. Ogni tablet lo chiede una sola volta, la prima, e poi viene riconosciuto.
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

      <form onSubmit={handlePinSubmit} className="space-y-4 rounded-xl border bg-background p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="flex items-center gap-2 text-base font-bold">
              <LockKeyhole size={18} className="shrink-0 text-primary" />
              PIN del personale
            </p>
            <p className="text-sm text-muted-foreground">
              Il PIN iniziale è <strong>1234</strong> (finché non lo cambi). Vale per Cassa, Back Office, Cucina, Gestione Menu e Admin. Se lo dimentichi, il titolare può reimpostarlo subito da Super Admin.
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => setShowPin(v => !v)}>
            {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
            {showPin ? 'Nascondi cifre' : 'Mostra cifre'}
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            ['current', 'PIN attuale'],
            ['next', 'Nuovo PIN (4–12 cifre)'],
            ['confirmation', 'Conferma nuovo PIN'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
              <span>{label}</span>
              <input
                aria-label={label}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete={key === 'current' ? 'current-password' : 'new-password'}
                required
                minLength={4}
                maxLength={12}
                pattern="[0-9]{4,12}"
                disabled={pinBusy}
                value={pinForm[key]}
                onChange={e => {
                  const v = e.target.value.replace(/\D/g, '');
                  setPinForm(old => ({ ...old, [key]: v }));
                  setPinErr('');
                  setPinMsg('');
                }}
                className="min-h-11 w-full rounded-lg border bg-card px-3 text-lg"
              />
            </label>
          ))}
        </div>
        {pinErr && <p role="alert" className="text-sm font-semibold text-destructive">{pinErr}</p>}
        {pinMsg && <p role="status" className="text-sm font-semibold text-primary">{pinMsg}</p>}
        <Button type="submit" disabled={pinBusy}>
          <LockKeyhole size={16} />{pinBusy ? 'Salvataggio…' : 'Cambia PIN personale'}
        </Button>
      </form>

      <div className="flex items-start gap-3 rounded-xl border bg-background/70 p-4 text-sm text-muted-foreground">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">Protezione delle sezioni riservate</p>
          <p>
            Anche con lo scorrimento attivo, <strong>Back Office, Gestione Menu, Admin e Scorte</strong> continuano sempre a chiedere il PIN; la Cucina lo chiede salvo il ricordo attivato sul singolo tablet cucina. Se passi alla modalità con PIN, le casse aperte senza PIN tornano subito a richiederlo.
          </p>
          {enabled && (
            <p className="pt-1 font-medium text-foreground">
              Nota: chiunque apra l’indirizzo della Cassa potrà sbloccarla con lo scorrimento; mantieni questa opzione attiva solo se usi dispositivi riservati al banco.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}