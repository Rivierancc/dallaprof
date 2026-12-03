import { useState } from 'react';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, Save, ShoppingBag } from 'lucide-react';
import { Button } from './ui/button';
import { deliveryQueryOptions, saveDeliveryProduct } from '@/lib/deliveroo.functions';
import type { DeliveryProduct } from '@/lib/deliveroo';

export function DeliverooEditor({ onClose }: { onClose: () => void }) {
  const { data } = useSuspenseQuery(deliveryQueryOptions);
  const qc = useQueryClient();
  const save = useServerFn(saveDeliveryProduct);
  const [category, setCategory] = useState(data[0]?.category ?? '');
  const [draft, setDraft] = useState<DeliveryProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  return <section className="cash-bank cash-deliveroo p-5">
    <header className="mb-6 flex flex-wrap items-center gap-4"><Button variant="outline" onClick={onClose}><ArrowLeft/>Torna a Gestione menu</Button><h1 className="text-2xl font-bold">Listino Deliveroo</h1></header>
    <label className="flex flex-wrap items-center gap-3 font-bold">Categoria<select className="rounded border border-input bg-card p-3" value={category} onChange={e => { setCategory(e.target.value); setDraft(null); }}>{[...new Set(data.map(r => r.category))].map(c => <option key={c}>{c}</option>)}</select></label>
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      {data.filter(r => r.category === category).map(r => <article key={r.id} className="rounded border bg-card p-4">
        {draft?.id === r.id ? <form className="grid gap-3" onSubmit={async e => {
          e.preventDefault(); setBusy(true); setMessage('');
          try { await save({ data: { id: draft.id, name: draft.name, category: draft.category, description: draft.description, price: draft.price, active: draft.active } }); await Promise.all([qc.invalidateQueries({ queryKey: ['deliveroo'] }), qc.invalidateQueries({ queryKey: ['cash-bank'] })]); setDraft(null); setMessage('Prodotto salvato'); }
          catch (error) { setMessage(error instanceof Error ? error.message : 'Prodotto non salvato'); }
          finally { setBusy(false); }
        }}>
          <label className="grid gap-1">Nome<input className="rounded border bg-background p-2" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })}/></label>
          <label className="grid gap-1">Ingredienti e descrizione<textarea className="rounded border bg-background p-2" rows={3} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })}/></label>
          <label className="grid gap-1">Prezzo €<input className="rounded border bg-background p-2" type="number" step="0.01" min="0.01" value={draft.price ?? ''} onChange={e => setDraft({ ...draft, price: e.target.value === '' ? null : Number(e.target.value) })}/></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.active} onChange={e => setDraft({ ...draft, active: e.target.checked })}/>Disponibile in Cassa Banco</label>
          <div className="flex gap-3"><Button disabled={busy}><Save/>Salva</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(null)}>Annulla</Button></div>
        </form> : <><h2 className="font-bold">{r.name}</h2><p className="my-2 text-sm text-muted-foreground">{r.description}</p><p className="font-bold">{r.price === null ? 'Prezzo da confermare' : `€ ${r.price.toFixed(2).replace('.', ',')}`}{!r.active && ' · Non attivo'}</p><Button variant="outline" className="mt-3" onClick={() => setDraft(r)}><ShoppingBag/>Modifica</Button></>}
      </article>)}
    </div>
    {message && <p role="status" className="mt-4">{message}</p>}
  </section>;
}