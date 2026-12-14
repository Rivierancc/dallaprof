import { useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { GroupEditor } from './product-rules';
import { menuQueryOptions } from '@/lib/menu';
import { setCategoryChoices, type MenuCategory } from '@/lib/menu.functions';
import type { ChoiceGroup } from '@/lib/options';

type EditorMenu = { categories: { id: string; name: string }[]; products: { id: string; name: string; category_id: string }[] };
export function CategoryChoicesEditor({ category, menu, busy = false, onSave }: { category: MenuCategory; menu: EditorMenu; busy?: boolean; onSave: (groups: ChoiceGroup[]) => void }) {
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<ChoiceGroup[]>(category.choice_groups ?? []);
  const [name, setName] = useState('');
  const dirty = JSON.stringify(groups) !== JSON.stringify(category.choice_groups ?? []);
  const valid = groups.every(g => g.options.length > 0 && g.min <= g.max && g.max <= g.options.length);
  const add = () => {
    const next = name.trim().slice(0, 40);
    if (!next || groups.some(g => g.name.toLocaleLowerCase('it') === next.toLocaleLowerCase('it')) || groups.length >= 8) return;
    setGroups([...groups, { name: next, min: 1, max: 1, options: [] }]); setName('');
  };
  return <section className="w-full min-w-0 rounded-xl border bg-card p-3" aria-label={`Scelte condivise ${category.name}`}>
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="tap w-full rounded-lg bg-secondary px-4 py-3 text-left text-xl font-bold">Scelte condivise · {category.name} ({groups.length}) {open ? '▲' : '▼'}</button>
    {open && <div className="mt-3 grid min-w-0 gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !dirty || !valid} onClick={() => onSave(groups)} className="tap rounded-lg bg-primary px-4 py-3 font-bold text-primary-foreground disabled:opacity-40">{busy ? 'Salvataggio…' : 'Salva scelte condivise'}</button>
        <button type="button" disabled={busy || !dirty} onClick={() => setGroups(category.choice_groups ?? [])} className="tap rounded-lg border px-4 py-3 font-bold disabled:opacity-40">Annulla modifiche</button>
      </div>
      <p className="text-lg text-muted-foreground">Valgono per tutti i piatti di questa categoria, anche quelli nuovi, sul Totem e in Cassa. Minimo 1 rende la scelta obbligatoria; massimo 1 permette una sola opzione. Se un piatto ha un gruppo con lo stesso nome, vale quello della categoria, senza duplicarlo.</p>
      {groups.map((g, index) => <GroupEditor key={`${g.name}-${index}`} g={g} menu={menu} disabled={busy} keypad safeDelete onChange={next => setGroups(groups.map((old, i) => i === index ? next : old))} onDelete={() => setGroups(groups.filter((_, i) => i !== index))} />)}
      <div className="flex flex-wrap gap-2">
        <input aria-label="Nome nuova scelta condivisa" maxLength={40} disabled={busy} value={name} onChange={e => setName(e.target.value)} placeholder="Es. Scelta wurstel" className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-lg" />
        <button type="button" disabled={busy || !name.trim() || groups.length >= 8 || groups.some(g => g.name.toLocaleLowerCase('it') === name.trim().toLocaleLowerCase('it'))} onClick={add} className="tap rounded-lg bg-secondary px-4 py-3 font-bold disabled:opacity-40">Aggiungi gruppo condiviso</button>
      </div>
      {!valid && <p className="text-destructive">Aggiungi almeno un’opzione a ogni gruppo prima di salvare.</p>}
      {dirty && <p className="text-lg font-bold">Modifiche non salvate</p>}
    </div>}
  </section>;
}

export function CategoryChoices({ category }: { category: MenuCategory }) {
  const { data: menu } = useSuspenseQuery(menuQueryOptions);
  const qc = useQueryClient();
  const save = useServerFn(setCategoryChoices);
  const mutation = useMutation({ mutationFn: save, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['menu'] }); toast.success('Scelte condivise salvate'); }, onError: e => toast.error(e instanceof Error ? e.message : 'Scelte non salvate') });
  return <CategoryChoicesEditor key={JSON.stringify(category.choice_groups ?? [])} category={category} menu={menu} busy={mutation.isPending} onSave={groups => mutation.mutate({ data: { id: category.id, groups } })} />;
}
