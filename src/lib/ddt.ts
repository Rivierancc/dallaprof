import { z } from 'zod';
const text = (max: number) => z.string().trim().max(max);
export const ddtPartySchema = z.object({ name: text(120), address: text(200), taxCode: text(16), vat: text(11) });
export const ddtPayloadSchema = z.object({
  sender: ddtPartySchema, recipient: ddtPartySchema,
  destination: text(300), reason: text(100), carrier: text(200), transportDate: text(10), transportTime: text(5), packages: z.number().int().min(0).max(999999), appearance: text(100), notes: text(1000),
  lines: z.array(z.object({ description: text(200).min(1, 'Scrivi il nome del prodotto.'), quantity: z.number().positive('La quantità deve essere maggiore di zero.').max(999999), unit: text(20).min(1), lot: text(80) })).min(1, 'Aggiungi almeno un prodotto.').max(100),
});
export type DdtPayload = z.infer<typeof ddtPayloadSchema>;
export type DdtDocument = { id: string; date: string; status: 'draft' | 'issued' | 'cancelled'; year: number | null; number: number | null; customNumber: number | null; revision: number; payload: DdtPayload };
export const validDdtDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
export const ddtNumberSchema = z.number().int().min(1, 'Il numero deve essere almeno 1.').max(999999);
export const ddtYear = (date: string) => Number(date.slice(0, 4));
export const ddtSaveSchema = z.object({ id: z.string().uuid().optional(), revision: z.number().int().positive(), date: z.string().refine(validDdtDate, 'Controlla la data del DDT.'), payload: ddtPayloadSchema, issue: z.boolean(), number: ddtNumberSchema.nullable() }).superRefine((v, ctx) => {
  if (v.payload.transportDate && !validDdtDate(v.payload.transportDate)) ctx.addIssue({ code: 'custom', message: 'Controlla la data di trasporto.' });
  if (v.payload.transportTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.payload.transportTime)) ctx.addIssue({ code: 'custom', message: 'Controlla l’orario di trasporto.' });
  if (!v.issue) return;
  for (const party of [v.payload.sender, v.payload.recipient]) {
    if (!party.name || !party.address || (!party.vat && !party.taxCode)) ctx.addIssue({ code: 'custom', message: 'Per confermare, completa nome, indirizzo e partita IVA o codice fiscale di mittente e destinatario.' });
    if ((party.vat && !/^\d{11}$/.test(party.vat)) || (party.taxCode && !/^(?:[A-Z0-9]{16}|\d{11})$/i.test(party.taxCode))) ctx.addIssue({ code: 'custom', message: 'Controlla partita IVA e codice fiscale.' });
  }
  if (!v.payload.reason || !v.payload.carrier || !v.payload.transportDate) ctx.addIssue({ code: 'custom', message: 'Completa causale, chi effettua il trasporto e data di partenza.' });
});
export function blankDdt(date: string): DdtDocument {
  const party = { name: '', address: '', vat: '', taxCode: '' };
  return { id: '', date, status: 'draft', year: null, number: null, customNumber: null, revision: 1, payload: { sender: { ...party }, recipient: { ...party }, destination: '', reason: 'Vendita', carrier: '', transportDate: date, transportTime: '', packages: 0, appearance: '', notes: '', lines: [{ description: '', quantity: 1, unit: 'pz', lot: '' }] } };
}
export const ddtTitle = (doc: DdtDocument) => doc.number ? `DDT ${doc.number}/${doc.year}` : 'Bozza DDT';
export const ddtStatus = (doc: DdtDocument) => doc.status === 'issued' ? 'Confermato' : doc.status === 'cancelled' ? 'Annullato' : 'Bozza';
export const ddtSaveInput = (doc: DdtDocument, issue: boolean) => ({ ...(doc.id ? { id: doc.id } : {}), revision: doc.revision, date: doc.date, payload: doc.payload, issue, number: doc.customNumber });
/** Numero mostrato in compilazione: quello scelto a mano, altrimenti il prossimo progressivo dell'anno. */
export const ddtDraftNumber = (doc: DdtDocument, next: number | undefined) => `${doc.customNumber ?? next ?? '…'}/${ddtYear(doc.date)}`;
export const ddtNumberTaken = (number: number, year: number) => `Il numero ${number} è già usato da un altro DDT del ${year}. Scegline uno diverso.`;
