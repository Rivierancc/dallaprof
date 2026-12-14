import { useState } from 'react';
import { toast } from 'sonner';
import { CashDeleteSlide } from '@/components/cash-delete-slide';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export function MenuDeleteButton({ name, kind, onConfirm, small }: {
  name: string;
  kind: 'categoria' | 'piatto' | 'ricetta' | 'gruppo';
  onConfirm: () => Promise<unknown>;
  small?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try { await onConfirm(); setOpen(false); }
    catch { toast.error('Eliminazione non riuscita: riprova.'); }
    finally { setBusy(false); setAttempt(value => value + 1); }
  };
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label={`Elimina ${kind} ${name}`} className={`tap rounded-lg bg-card font-bold text-destructive ${small ? 'px-4 py-2 text-lg' : 'px-5 py-3 text-xl'}`}>Elimina</button>
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}>
      <DialogContent className="menu-page menu-delete-dialog w-[calc(100%_-_2rem)] rounded-xl">
        <DialogTitle className="pr-6">Elimina {kind}: {name}</DialogTitle>
        <DialogDescription>Trascina la freccia fino in fondo e rilasciala per eliminare «{name}». L’operazione non può essere annullata.</DialogDescription>
        <CashDeleteSlide key={attempt} disabled={busy} busy={busy} onConfirm={() => void confirm()} />
        <button type="button" disabled={busy} onClick={() => setOpen(false)} className="tap rounded-lg border bg-card px-4 py-3 font-bold">Annulla</button>
      </DialogContent>
    </Dialog>
  </>;
}