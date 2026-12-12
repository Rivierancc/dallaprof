import { ddtStatus, ddtTitle, type DdtDocument } from './ddt';
function wrap(text: string, width = 80): string[] {
  const result: string[] = [];
  for (let part of text.replace(/\r/g, '').replace(/\t/g, ' ').split(/\n/)) {
    while (part.length > width) {
      const last = part.lastIndexOf(' ', width);
      const cut = last > width / 2 ? last : width;
      result.push(part.slice(0, cut)); part = part.slice(cut).trimStart();
    }
    result.push(part);
  }
  return result;
}
export function ddtLines(doc: DdtDocument): string[] {
  const p = doc.payload;
  const party = (label: string, v: typeof p.sender) => [label, ...wrap(v.name), ...wrap(v.address), `P.IVA: ${v.vat || '-'}   C.F.: ${v.taxCode || '-'}`, ''];
  return [
    `${ddtTitle(doc)} - ${ddtStatus(doc)} - Data: ${doc.date.split('-').reverse().join('/')}`, '',
    ...party('MITTENTE', p.sender), ...party('DESTINATARIO', p.recipient),
    ...wrap(`Luogo di consegna: ${p.destination || p.recipient.address}`), ...wrap(`Causale: ${p.reason}`),
    ...wrap(`Trasporto a cura di: ${p.carrier}`), `Partenza: ${p.transportDate.split('-').reverse().join('/')} ${p.transportTime}`, ...wrap(`Colli: ${p.packages || '-'}   Aspetto dei beni: ${p.appearance || '-'}`), '',
    'PRODOTTI / NATURA E QUALITA                         QUANTITA    UNITA', '-'.repeat(80),
    ...p.lines.flatMap((l, i) => { const pieces = wrap(`${i + 1}. ${l.description}`, 48); return [`${(pieces[0] ?? '').padEnd(50)}${l.quantity.toLocaleString('it-IT', { maximumFractionDigits: 3 }).padStart(10)}    ${l.unit}`, ...pieces.slice(1), ...(l.lot ? wrap(`   Lotto: ${l.lot}`) : []), '']; }),
    ...(p.notes ? ['', ...wrap(`Note: ${p.notes}`)] : []), '', 'Firma mittente: ______________________', '', 'Firma trasportatore: ______________________', '', 'Firma destinatario: ______________________', '',
    ...(doc.status === 'draft' ? ['BOZZA - DOCUMENTO NON CONFERMATO'] : []), ...(doc.status === 'cancelled' ? ['DOCUMENTO ANNULLATO'] : []),
  ];
}
// PDF vettoriale, Courier WinAnsi: niente immagini, dipendenze o dati inviati a servizi esterni.
const win = (text: string) => new Uint8Array(Array.from(text, c => { const n = c.codePointAt(0) ?? 63; return n <= 255 ? n : c === '€' ? 128 : /[’‘]/.test(c) ? 39 : /[–—]/.test(c) ? 45 : 63; }));
const escape = (v: string) => v.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
export function ddtPdfBytes(doc: DdtDocument): Uint8Array<ArrayBuffer> {
  const lines = ddtLines(doc); const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += 48) pages.push(lines.slice(i, i + 48));
  const objects: Uint8Array[] = [];
  objects[1] = win('<< /Type /Catalog /Pages 2 0 R >>');
  objects[2] = win(`<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  objects[3] = win('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  pages.forEach((page, i) => {
    const id = 4 + i * 2;
    objects[id] = win(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R >> >> /Contents ${id + 1} 0 R >>`);
    const content = win(`BT /F1 16 Tf 45 795 Td (DOCUMENTO DI TRASPORTO) Tj ET\nBT /F1 10 Tf 13 TL 45 762 Td\n${page.map((l, j) => `${j ? 'T* ' : ''}(${escape(l)}) Tj`).join('\n')}\nET\nBT /F1 9 Tf 45 35 Td (${escape(ddtTitle(doc))} - Pagina ${i + 1}/${pages.length}) Tj ET`);
    const head = win(`<< /Length ${content.length} >>\nstream\n`); const tail = win('\nendstream');
    const stream = new Uint8Array(head.length + content.length + tail.length); stream.set(head); stream.set(content, head.length); stream.set(tail, head.length + content.length); objects[id + 1] = stream;
  });
  const chunks: Uint8Array[] = []; const offsets = [0]; let size = 0;
  const add = (v: Uint8Array) => { chunks.push(v); size += v.length; };
  add(win('%PDF-1.4\n%âãÏÓ\n'));
  for (let i = 1; i < objects.length; i++) { offsets[i] = size; add(win(`${i} 0 obj\n`)); add(objects[i]!); add(win('\nendobj\n')); }
  const start = size;
  add(win(`xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map(v => `${String(v).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`));
  const result = new Uint8Array(new ArrayBuffer(size)); let offset = 0;
  for (const v of chunks) { result.set(v, offset); offset += v.length; }
  return result;
}
export const ddtPdf = (doc: DdtDocument) => new Blob([ddtPdfBytes(doc)], { type: 'application/pdf' });
export const ddtFilename = (doc: DdtDocument) => `${doc.number ? `DDT-${doc.number}-${doc.year}` : 'DDT-bozza'}${doc.status === 'cancelled' ? '-annullato' : ''}.pdf`;
