import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { deleteVenue } from "@/lib/license.functions";
import { isMasterAccessExpired } from "@/lib/master-access";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter } from "@/components/ui/alert-dialog";

export function VenueDelete({ venueId, name, protectedVenue, onDeleted }: { venueId: string; name: string; protectedVenue: boolean; onDeleted: () => void }) {
  const remove = useServerFn(deleteVenue);
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => { if (!busy) { setOpen(false); setConfirmation(""); setPassword(""); setError(""); } };
  const submit = async () => {
    if (busy || protectedVenue || confirmation.trim() !== name || !password) return;
    setBusy(true); setError("");
    try {
      await remove({ data: { venueId, confirmationName: confirmation, password } });
      setPassword(""); setOpen(false);
      qc.removeQueries({ queryKey: ["license-full", venueId] });
      await qc.invalidateQueries({ queryKey: ["venues"] });
      onDeleted();
    } catch (e) {
      setPassword("");
      if (isMasterAccessExpired(e)) { await router.invalidate(); return; }
      setError(e instanceof Error ? e.message : "Eliminazione non riuscita");
    } finally { setBusy(false); }
  };
  return <section className="grid gap-3 border-t border-destructive/40 pt-6">
    <h2 className="font-display text-3xl text-destructive">Eliminazione definitiva</h2>
    <p className="text-muted-foreground">{protectedVenue ? "Il locale principale custodisce l’accesso Super Admin e non può essere eliminato." : "Elimina questo locale, menu, ordini, clienti e impostazioni. Gli altri locali non vengono modificati. L’operazione non è annullabile."}</p>
    <Button variant="destructive" className="justify-self-start" disabled={protectedVenue} onClick={() => setOpen(true)}><Trash2 className="size-4" /> Elimina locale</Button>
    <AlertDialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <AlertDialogContent className="superadmin-page max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
        <AlertDialogTitle className="break-words text-2xl">Eliminare {name}?</AlertDialogTitle>
        <AlertDialogDescription>Menu, ordini, clienti, PIN e impostazioni di questo locale saranno cancellati definitivamente. Non puoi annullare questa operazione.</AlertDialogDescription>
        <label className="grid gap-2">Scrivi il nome esatto: <strong className="break-words">{name}</strong>
          <input aria-label="Nome del locale per confermare" autoComplete="off" disabled={busy} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className="superadmin-field w-full rounded-lg border p-3" />
        </label>
        <label className="grid gap-2">Password Master
          <input aria-label="Password Master per eliminare" type="password" autoComplete="current-password" maxLength={100} disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} className="superadmin-field w-full rounded-lg border p-3" />
        </label>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <AlertDialogFooter className="gap-2">
          <Button variant="outline" disabled={busy} onClick={close}>Annulla</Button>
          <Button variant="destructive" disabled={busy || confirmation.trim() !== name || !password} onClick={() => void submit()}><Trash2 className="size-4" />{busy ? "Eliminazione…" : "Elimina definitivamente"}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}