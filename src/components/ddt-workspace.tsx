import { useState } from 'react';
import { Link, useBlocker } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, ClipboardList, Download, FileText, Plus, Save, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { CashDeleteSlide } from '@/components/cash-delete-slide';
import { CashKeypadField } from '@/components/cash-keypad';
import { staffChipClass } from '@/components/staff-nav';
import { ddtContactsQuery, ddtDocumentsQuery } from '@/lib/ddt-query';
import { cancelDdtDocument, saveDdtDocument } from '@/lib/ddt.functions';
import { blankDdt, ddtSaveInput, ddtSaveSchema, ddtStatus, ddtTitle, type DdtDocument, type DdtPayload } from '@/lib/ddt';
import { ddtFilename, ddtLines, ddtPdf } from '@/lib/ddt-pdf';
import { deliverLabel } from '@/lib/nutrition-label';
import { menuQueryOptions } from '@/lib/menu';
import type { InvoiceParty } from '@/lib/invoices';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const ddtPartyFromInvoice = (p: InvoiceParty) => ({ name: p.name, vat: p.vat, taxCode: p.taxCode, address: [p.address, [p.zip, p.city, p.province].filter(Boolean).join(' ')].filter(Boolean).join(', ') });

export function DdtWorkspace({ name, invoicesEnabled, cashLink }: { name: string; invoicesEnabled: boolean; cashLink: boolean }) {
  const { data: docs } = useSuspenseQuery(ddtDocumentsQuery);
  const { data: contacts } = useSuspenseQuery(ddtContactsQuery);
  const { data: menu } = useQuery(menuQueryOptions);
  const qc = useQueryClient();
  const saveFn = useServerFn(saveDdtDocument); const cancelFn = useServerFn(cancelDdtDocument);
  const [doc, setDoc] = useState<DdtDocument | null>(null);
  const [dirty, setDirty] = useState(false); const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(false); const [cancel, setCancel] = useState(false); const [search, setSearch] = useState('');
  useBlocker({ shouldBlockFn: () => dirty && !window.confirm('Ci sono modifiche non salvate. Vuoi abbandonarle?'), enableBeforeUnload: dirty });
  const saved = async (row: DdtDocument) => { setDoc(row); setDirty(false); setConfirm(false); setCancel(false); await qc.invalidateQueries({ queryKey: ddtDocumentsQuery.queryKey }); };
  const save = useMutation({ mutationFn: saveFn, onSuccess: async row => { await saved(row); setNotice(row.status === 'issued' ? 'DDT confermato. Ora puoi scaricare il PDF.' : 'Bozza salvata.'); }, onError: e => setNotice(e.message) });
  const annul = useMutation({ mutationFn: cancelFn, onSuccess: async row => { await saved(row); setNotice('DDT annullato e conservato in archivio.'); }, onError: e => setNotice(e.message) });
  const busy = save.isPending || annul.isPending;
  const open = (row: DdtDocument | null) => { if (dirty && !window.confirm('Ci sono modifiche non salvate. Vuoi abbandonarle?')) return; setDoc(row); setDirty(false); setNotice(''); };
  const newDoc = () => { const d = blankDdt(today()); d.payload.sender = ddtPartyFromInvoice(contacts.seller); if (!d.payload.sender.name) d.payload.sender.name = name; open(d); };
  const change = (patch: Partial<DdtPayload>) => { if (!doc) return; setDoc({ ...doc, payload: { ...doc.payload, ...patch } }); setDirty(true); };
  const submit = (issue: boolean) => { if (!doc) return; const input = ddtSaveInput(doc, issue); const parsed = ddtSaveSchema.safeParse(input); if (!parsed.success) { setNotice(parsed.error.issues[0]?.message ?? 'Controlla i dati.'); return; } if (issue) setConfirm(true); else save.mutate({ data: input }); };
  const download = () => { if (!doc) return; try { void deliverLabel(ddtPdf(doc), ddtFilename(doc)).catch(() => setNotice('Download non riuscito. Riprova.')); } catch { setNotice('Impossibile creare il PDF.'); } };
  const editable = doc?.status === 'draft';
  const field = (label: string, key: 'destination' | 'reason' | 'carrier' | 'appearance' | 'notes') => <label className="grid min-w-0 gap-1 text-sm font-semibold">{label}<Input value={doc?.payload[key] ?? ''} maxLength={key === 'notes' ? 1000 : key === 'destination' ? 300 : key === 'carrier' ? 200 : 100} onChange={e => change({ [key]: e.target.value })} /></label>;
  return <div className="cash-bank min-h-screen bg-background text-foreground">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card p-4">
      <div><h1 className="text-2xl font-bold">DDT · Documenti di trasporto</h1><p className="text-sm text-muted-foreground">{name} · Solo consegne</p></div>
      <nav aria-label="Documenti" className="flex flex-wrap gap-2">
        <span className={staffChipClass} aria-current="page"><ClipboardList size={16} />DDT</span>
        {invoicesEnabled && <><Link to="/fatture" className={staffChipClass}><FileText size={16} />Fatture</Link><Link to="/fatture" search={{ section: 'clients' }} className={staffChipClass}><Users size={16} />Anagrafica clienti</Link></>}
        {cashLink && <Link to="/back-office" className={staffChipClass}><ArrowLeft size={16} />Back Office</Link>}
      </nav>
    </header>
    <main className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-8">
      <p className="rounded-lg border bg-card p-3 text-sm">Il DDT accompagna i prodotti consegnati: non registra incassi, non emette scontrini e non scarica le scorte. La numerazione è separata dalle fatture.</p>
      {notice && <p role="status" className="rounded-lg border bg-card p-3">{notice}</p>}
      {!doc ? <>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Archivio DDT</h2><Button onClick={newDoc}><Plus size={18} />Nuovo DDT</Button></div>
        <Input aria-label="Cerca DDT" placeholder="Cerca destinatario, numero o data…" value={search} onChange={e => setSearch(e.target.value)} />
        <p className="text-sm text-muted-foreground">Fino a 500 documenti recenti. Le bozze non consumano numeri.</p>
        {docs.length === 0 && <p className="py-8 text-muted-foreground">Nessun DDT salvato. Premi «Nuovo DDT» per iniziare.</p>}
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{docs.filter(d => `${ddtTitle(d)} ${d.payload.recipient.name} ${d.date}`.toLocaleLowerCase('it').includes(search.toLocaleLowerCase('it'))).map(d => <li key={d.id}><button onClick={() => open(d)} className="flex aspect-square w-full min-w-0 flex-col gap-2 rounded-xl border bg-card p-4 text-left"><strong>{ddtTitle(d)}</strong><span className="line-clamp-3 break-words">{d.payload.recipient.name || 'Destinatario da completare'}</span><span className="mt-auto text-sm">{d.date.split('-').reverse().join('/')}</span><span className="text-sm font-semibold">{ddtStatus(d)}</span></button></li>)}</ul>
      </> : <>
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3"><Button variant="outline" disabled={busy} onClick={() => open(null)}><ArrowLeft size={18} />Archivio</Button><strong className="mr-auto">{ddtTitle(doc)} · {ddtStatus(doc)}</strong>{editable && <><Button disabled={busy} variant="outline" onClick={() => submit(false)}><Save size={18} />Salva bozza</Button><Button disabled={busy || !doc.id || dirty} onClick={() => submit(true)}>Conferma e assegna numero</Button></>}<Button variant="outline" disabled={busy || dirty} onClick={download}><Download size={18} />Scarica PDF A4</Button></div>
        {dirty && <p className="text-sm text-muted-foreground">Salva la bozza prima di confermare il DDT o scaricare il PDF.</p>}
        {!editable && <p className="rounded-lg border bg-card p-4">Il documento confermato non è modificabile. Puoi copiarlo in una nuova bozza, oppure annullarlo mantenendo il numero in archivio.</p>}
        <fieldset disabled={!editable || busy} className="min-w-0 space-y-5">
          <section className="cash-bo-card grid gap-4 bg-card md:grid-cols-2"><label className="grid gap-1 text-sm font-semibold">Data DDT<Input type="date" value={doc.date} onChange={e => { setDoc({ ...doc, date: e.target.value }); setDirty(true); }} /></label><label className="grid gap-1 text-sm font-semibold">Cliente dall’anagrafica fatture<select className="h-11 w-full min-w-0 rounded-md border bg-background px-3" value="" onChange={e => { const client = contacts.clients.find(c => c.id === e.target.value); if (client) change({ recipient: ddtPartyFromInvoice(client.profile) }); }}><option value="">Scegli un cliente oppure scrivi i dati sotto…</option>{contacts.clients.map(c => <option key={c.id} value={c.id}>{c.profile.name} · {c.profile.vat || c.profile.taxCode}</option>)}</select></label><p className="text-sm text-muted-foreground md:col-span-2">Clienti ed emittente vengono dalle stesse anagrafiche di Riviera Fattura. I dati copiati sul documento restano invariati se modifichi l’anagrafica.</p></section>
          <div className="grid gap-4 md:grid-cols-2">{(['sender', 'recipient'] as const).map(kind => <section key={kind} className="cash-bo-card space-y-3 bg-card"><h2 className="text-xl font-bold">{kind === 'sender' ? 'Mittente' : 'Destinatario'}</h2>{([['name', 'Nome / Ragione sociale', 120], ['address', 'Indirizzo completo, CAP e città', 200], ['vat', 'Partita IVA', 11], ['taxCode', 'Codice fiscale', 16]] as const).map(([key, label, max]) => <label key={key} className="grid gap-1 text-sm font-semibold">{label}<Input aria-label={`${kind === 'sender' ? 'Mittente' : 'Destinatario'} ${label}`} maxLength={max} value={doc.payload[kind][key]} onChange={e => change({ [kind]: { ...doc.payload[kind], [key]: e.target.value } })} /></label>)}</section>)}</div>
          <section className="cash-bo-card grid gap-4 bg-card md:grid-cols-2"><h2 className="text-xl font-bold md:col-span-2">Consegna e trasporto</h2>{field('Luogo di consegna (vuoto = indirizzo destinatario)', 'destination')}{field('Causale del trasporto', 'reason')}{field('Trasporto a cura di (mittente, destinatario o vettore e nome)', 'carrier')}<label className="grid gap-1 text-sm font-semibold">Data di partenza<Input type="date" value={doc.payload.transportDate} onChange={e => change({ transportDate: e.target.value })} /></label><label className="grid gap-1 text-sm font-semibold">Orario di partenza (facoltativo)<div className="flex gap-2"><select aria-label="Ore di partenza" className="h-11 rounded-md border bg-background px-3" value={doc.payload.transportTime.slice(0, 2)} onChange={e => change({ transportTime: e.target.value ? `${e.target.value}:${doc.payload.transportTime.slice(3) || '00'}` : '' })}><option value="">Ore</option>{Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(h => <option key={h}>{h}</option>)}</select><select aria-label="Minuti di partenza" className="h-11 rounded-md border bg-background px-3" value={doc.payload.transportTime.slice(3)} onChange={e => change({ transportTime: `${doc.payload.transportTime.slice(0, 2) || '00'}:${e.target.value}` })}><option value="">Minuti</option>{Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')).map(m => <option key={m}>{m}</option>)}</select></div></label><div className="grid gap-1 text-sm font-semibold">Numero colli (facoltativo)<CashKeypadField label="Numero colli" decimals={false} value={doc.payload.packages || null} max={999999} onChange={v => change({ packages: v })} /></div>{field('Aspetto dei beni / imballaggio (facoltativo)', 'appearance')}{field('Note (facoltative)', 'notes')}</section>
          <section className="cash-bo-card space-y-4 bg-card"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Prodotti consegnati</h2><Button variant="outline" disabled={doc.payload.lines.length >= 100} onClick={() => change({ lines: [...doc.payload.lines, { description: '', quantity: 1, unit: 'pz', lot: '' }] })}><Plus size={18} />Aggiungi prodotto</Button></div><datalist id="ddt-products">{menu?.products.map(p => <option key={p.id} value={p.name} />)}</datalist>{doc.payload.lines.map((l, index) => {
            const line = (patch: Partial<typeof l>) => change({ lines: doc.payload.lines.map((v, i) => i === index ? { ...v, ...patch } : v) });
            return <div key={index} className="grid min-w-0 gap-3 rounded-xl border bg-background p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"><label className="grid min-w-0 gap-1 text-sm font-semibold">Prodotto {index + 1}<Input list="ddt-products" value={l.description} maxLength={200} onChange={e => line({ description: e.target.value })} /></label><div className="grid min-w-0 gap-1 text-sm font-semibold">Quantità<CashKeypadField label={`Quantità prodotto ${index + 1}`} value={l.quantity} max={999999} onChange={v => line({ quantity: v })} /></div><label className="grid min-w-0 gap-1 text-sm font-semibold">Unità (pz, kg…)<Input value={l.unit} maxLength={20} onChange={e => line({ unit: e.target.value })} /></label><label className="grid min-w-0 gap-1 text-sm font-semibold">Lotto (facoltativo)<Input value={l.lot} maxLength={80} onChange={e => line({ lot: e.target.value })} /></label><Button className="self-end" variant="outline" disabled={doc.payload.lines.length === 1} onClick={() => change({ lines: doc.payload.lines.filter((_, i) => i !== index) })}>Togli riga</Button></div>;
          })}</section>
        </fieldset>
        {!editable && <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => open({ ...doc, id: '', revision: 1, date: today(), status: 'draft', number: null, year: null, payload: { ...doc.payload, transportDate: today() } })}>Copia in nuova bozza</Button>{doc.status === 'issued' && <Button variant="destructive" disabled={busy} onClick={() => setCancel(true)}>Annulla DDT</Button>}</div>}
        <details className="cash-bo-card bg-card"><summary className="cursor-pointer font-bold">Anteprima del contenuto PDF</summary><pre className="mt-4 overflow-auto whitespace-pre-wrap break-words text-xs leading-relaxed">{ddtLines(doc).join('\n')}</pre></details>
      </>}
    </main>
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent className="cash-bank min-h-0"><DialogTitle>Confermare il DDT?</DialogTitle><DialogDescription>La conferma assegna il numero annuale e blocca le modifiche. Controlla destinatario, prodotti e data prima di procedere.</DialogDescription><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>Torna a controllare</Button><Button disabled={busy} onClick={() => doc && save.mutate({ data: ddtSaveInput(doc, true) })}>{busy ? 'Conferma in corso…' : 'Conferma DDT'}</Button></div>{save.isError && <p role="alert">{save.error.message}</p>}</DialogContent></Dialog>
    <Dialog open={cancel} onOpenChange={setCancel}><DialogContent className="cash-bank min-h-0"><DialogTitle>Annullare {doc && ddtTitle(doc)}?</DialogTitle><DialogDescription>Il documento resterà in archivio come annullato. Il numero non verrà riutilizzato.</DialogDescription><CashDeleteSlide disabled={busy} busy={busy} label="Trascina per annullare DDT" busyLabel="Annullamento in corso…" onConfirm={() => doc && annul.mutate({ data: { id: doc.id, revision: doc.revision } })} /><Button variant="outline" disabled={busy} onClick={() => setCancel(false)}>Indietro</Button>{annul.isError && <p role="alert">{annul.error.message}</p>}</DialogContent></Dialog>
  </div>;
}
