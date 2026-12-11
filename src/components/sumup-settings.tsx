import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CreditCard, PlugZap, Trash2, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Fold } from "@/components/fold";
import { SumupLockScreen, SumupPasswordSetup, SumupUnlockedBar } from "@/components/sumup-owner-gate";
import { readerStatusLabel, type SumupReader } from "@/lib/sumup";
import {
  disconnectSumup,
  getSumupStatus,
  saveSumupKey,
  selectSumupReader,
  testSumupConnection,
  pairSumupSolo,
  checkSumupSolo,
} from "@/lib/sumup.functions";

export function SumupSettings() {
  const qc = useQueryClient();
  const { data: status, isLoading } = useQuery({
    queryKey: ["sumup-status"],
    queryFn: () => getSumupStatus(),
  });
  const saveKeyFn = useServerFn(saveSumupKey);
  const testFn = useServerFn(testSumupConnection);
  const selectReaderFn = useServerFn(selectSumupReader);
  const disconnectFn = useServerFn(disconnectSumup);
  const pairFn = useServerFn(pairSumupSolo);
  const checkSoloFn = useServerFn(checkSumupSolo);
  const [pairingCode, setPairingCode] = useState('');

  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [readers, setReaders] = useState<SumupReader[] | null>(null);

  const configured = status?.configured ?? false;
  const locked = Boolean(status?.hasPassword && !status.unlocked);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await saveKeyFn({ data: { apiKey } });
      if (!res.ok) {
        setError(res.error);
      } else {
        setApiKey("");
        setReaders(res.readers);
        qc.setQueryData(["sumup-status"], res.status);
        setMessage(`Collegamento verificato con successo: ${res.status.merchantName ?? "account SumUp"}!`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chiave non salvata. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await testFn();
      if (!res.ok) {
        setError(res.error);
      } else {
        setReaders(res.readers);
        qc.setQueryData(["sumup-status"], res.status);
        setMessage(res.readers.length ? 'Account SumUp verificato. Controlla il Solo con «Controlla POS».' : 'Account SumUp verificato, ma nessun Solo abbinato: inserisci il codice del lettore.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verifica non riuscita. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSelectReader(readerId: string | null) {
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const next = await selectReaderFn({ data: { readerId } });
      qc.setQueryData(["sumup-status"], next);
      setMessage(readerId ? "Lettore POS selezionato per il totem." : "Selezione lettore POS rimossa.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossibile salvare la scelta del lettore.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePair(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const res = await pairFn({ data: { code: pairingCode } });
      if (!res.ok) setError(res.error);
      else {
        setPairingCode(''); setReaders(res.readers);
        qc.setQueryData(['sumup-status'], res.status);
        setMessage('Solo abbinato e selezionato. Premi «Controlla POS» per leggere il suo stato.');
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Abbinamento non riuscito.'); }
    finally { setBusy(false); }
  }

  async function handleCheckSolo() {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const res = await checkSoloFn();
      if (!res.ok) setError(res.error);
      else {
        const info = res.value;
        const state = info.state === 'IDLE' ? 'pronto' : info.state === 'UPDATING_FIRMWARE' ? 'aggiornamento in corso' : info.state ? 'operazione in corso' : 'stato operativo non disponibile';
        setMessage(`Ultimo stato comunicato da SumUp: ${info.online ? `Solo online · ${state}` : 'Solo offline'}${info.battery !== null ? ` · Batteria ${info.battery}%` : ''}${info.lastActivity ? ` · Ultima attività ${new Date(info.lastActivity).toLocaleString('it-IT')}` : ''}. Nessun addebito o scontrino inviato.`);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Controllo non riuscito.'); }
    finally { setBusy(false); }
  }

  async function handleDisconnect() {
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const next = await disconnectFn();
      qc.setQueryData(["sumup-status"], next);
      setReaders(null);
      setConfirmDisconnect(false);
      setMessage("Collegamento SumUp rimosso.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossibile scollegare SumUp.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto mt-6 max-w-5xl">
      <Fold title="💳 Integrazione SumUp">
        <div className="space-y-6">
          {isLoading ? (
            <p className="text-lg text-muted-foreground">Controllo stato collegamento…</p>
          ) : locked ? (
            <SumupLockScreen
              onUnlocked={(next) => {
                qc.setQueryData(["sumup-status"], next);
                setError("");
                setMessage("");
              }}
            />
          ) : (
            <>
              {status?.hasPassword ? (
                <SumupUnlockedBar
                  onUpdated={(next) => qc.setQueryData(["sumup-status"], next)}
                  onLocked={(next) => {
                    qc.setQueryData(["sumup-status"], next);
                    setReaders(null);
                    setConfirmDisconnect(false);
                    setError("");
                    setMessage("");
                  }}
                />
              ) : (
                <SumupPasswordSetup
                  onSaved={(next) => {
                    qc.setQueryData(["sumup-status"], next);
                    setMessage("Password del titolare attivata! La sezione SumUp ora è protetta.");
                  }}
                />
              )}
              {configured ? (
            <div className="rounded-xl border-2 border-accent/50 bg-accent/10 p-5 space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <CheckCircle2 className="size-7 text-accent shrink-0" />
                <h3 className="font-display text-3xl text-accent">Account SumUp collegato</h3>
              </div>
              <dl className="grid gap-2 pt-2 text-lg sm:grid-cols-3">
                <div>
                  <dt className="text-sm text-muted-foreground">Attività registrata</dt>
                  <dd className="font-semibold">{status?.merchantName ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Codice esercente</dt>
                  <dd className="font-mono font-semibold">{status?.merchantCode ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Valuta</dt>
                  <dd className="font-semibold">{status?.currency ?? "EUR"}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-3 pt-3">
                <Button type="button" disabled={busy} onClick={handleTest} className="min-h-14 gap-2 text-lg">
                  <PlugZap className="size-5" />
                  {busy ? "Verifica in corso…" : "🔌 Verifica collegamento"}
                </Button>
                {!confirmDisconnect ? (
                  <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirmDisconnect(true)} className="min-h-14 gap-2 text-lg">
                    <Unplug className="size-5" />
                    Scollega SumUp
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="destructive" disabled={busy} onClick={handleDisconnect} className="min-h-14 gap-2 text-lg">
                      <Trash2 className="size-5" />
                      Conferma rimozione chiave
                    </Button>
                    <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirmDisconnect(false)} className="min-h-14 text-lg">
                      Annulla
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-muted/30 p-5 space-y-2">
              <div className="flex items-center gap-3">
                <CreditCard className="size-6 text-muted-foreground shrink-0" />
                <h3 className="font-display text-3xl">SumUp non ancora collegato</h3>
              </div>
              <p className="text-lg text-muted-foreground">
                Incolla qui sotto la tua chiave API segreta di SumUp. La chiave viene salvata al sicuro sul server e non viene mai mostrata ai clienti.
              </p>
            </div>
          )}

          {configured && (
            <form onSubmit={handlePair} className="space-y-3 border-t border-border pt-6">
              <h3 className="font-display text-3xl">Abbina SumUp Solo</h3>
              <label className="flex flex-col gap-2 text-lg">
                Codice di abbinamento
                <input aria-label="Codice di abbinamento" value={pairingCode} onChange={e => setPairingCode(e.target.value.toUpperCase())} maxLength={9} autoComplete="off" spellCheck={false} disabled={busy} className="min-h-14 w-full rounded-lg border border-border bg-background px-4 font-mono text-xl" />
              </label>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={busy || !/^[A-Z0-9]{8,9}$/.test(pairingCode.trim())} className="min-h-14 gap-2 text-lg"><PlugZap className="size-5" />Abbina Solo</Button>
                <Button type="button" variant="secondary" disabled={busy || !status?.selectedReaderId} onClick={handleCheckSolo} className="min-h-14 gap-2 text-lg"><CheckCircle2 className="size-5" />Controlla POS</Button>
              </div>
            </form>
          )}

          <form className="space-y-4 border-t border-border pt-6" onSubmit={handleSave}>
            <label className="flex flex-col gap-2 text-lg">
              <span>{configured ? "Sostituisci chiave API segreta SumUp" : "Chiave API segreta SumUp"}</span>
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                required
                disabled={busy}
                value={apiKey}
                placeholder="sup_sk_…"
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setError("");
                  setMessage("");
                }}
                className="min-h-14 w-full rounded-lg border border-border bg-background px-4 text-xl"
              />
            </label>
            <Button type="submit" disabled={busy || !apiKey.trim()} className="min-h-14 gap-2 text-lg">
              <PlugZap className="size-5" />
              {busy ? "Salvataggio e verifica…" : "💾 Salva e verifica collegamento"}
            </Button>
          </form>

          {error && <p role="alert" className="text-lg font-medium text-destructive">{error}</p>}
          {message && <p role="status" className="text-lg font-medium text-accent">{message}</p>}

          {configured && readers !== null && (
            <div className="space-y-3 border-t border-border pt-6">
              <h3 className="font-display text-3xl">Lettori POS SumUp abbinati</h3>
              {readers.length === 0 ? (
                <p className="text-lg text-muted-foreground">
                  Nessun lettore SumUp Solo abbinato via Cloud API al momento. Quando collegherai un lettore dedicato al totem, comparirà qui dopo la verifica.
                </p>
              ) : (
                <ul className="space-y-3">
                  {readers.map((r) => {
                    const selected = status?.selectedReaderId === r.id;
                    return (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
                        <div>
                          <p className="text-xl font-semibold">{r.name}</p>
                          <p className="text-base text-muted-foreground">
                            {readerStatusLabel(r.status)}
                            {r.model ? ` · ${r.model}` : ""}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant={selected ? "default" : "secondary"}
                          disabled={busy}
                          onClick={() => handleSelectReader(selected ? null : r.id)}
                          className="min-h-12 text-lg"
                        >
                          {selected ? "✓ Scelto per il totem" : "Usa sul totem"}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </Fold>
    </div>
  );
}