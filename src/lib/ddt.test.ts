import { describe, expect, it } from 'vitest';
import { blankDdt, ddtSaveInput, ddtSaveSchema, ddtTitle, validDdtDate } from './ddt';
import { ddtFilename, ddtLines, ddtPdfBytes } from './ddt-pdf';
const valid = () => { const d = blankDdt('2026-12-12'); d.payload.sender = { name: 'Forno', address: 'Via Roma 1, Genova', vat: '01894140092', taxCode: '' }; d.payload.recipient = { name: 'Cliente', address: 'Via Milano 2, Genova', vat: '01894140092', taxCode: '' }; d.payload.carrier = 'Mittente'; d.payload.lines = [{ description: 'Biscotti al caffè', quantity: 3, unit: 'kg', lot: 'B12' }]; return d; };
describe('DDT consegne', () => {
  it('le bozze non hanno un numero e conservano una quantità positiva', () => { const d = valid(); expect(ddtSaveSchema.safeParse(ddtSaveInput(d, false)).success).toBe(true); expect(d.number).toBeNull(); expect(ddtTitle(d)).toBe('Bozza DDT'); });
  it('la conferma richiede identità, indirizzi e trasportatore', () => { const d = valid(); expect(ddtSaveSchema.safeParse(ddtSaveInput(d, true)).success).toBe(true); d.payload.recipient.vat = ''; expect(ddtSaveSchema.safeParse(ddtSaveInput(d, true)).success).toBe(false); });
  it('rifiuta quantità nulle e negative', () => { for (const q of [0, -1]) { const d = valid(); d.payload.lines[0]!.quantity = q; expect(ddtSaveSchema.safeParse(ddtSaveInput(d, false)).success).toBe(false); } });
  it('rifiuta date inesistenti', () => { expect(validDdtDate('2026-02-30')).toBe(false); expect(validDdtDate('2028-02-29')).toBe(true); });
  it('usa la destinazione del cliente se il luogo non è specificato', () => { const d = valid(); expect(ddtLines(d)).toContain('Luogo di consegna: Via Milano 2, Genova'); d.payload.destination = 'Magazzino'; expect(ddtLines(d)).toContain('Luogo di consegna: Magazzino'); });
  it('l’annullamento mantiene il numero nel titolo e nel PDF', () => { const d = { ...valid(), number: 2, year: 2026, status: 'cancelled' as const }; expect(ddtTitle(d)).toBe('DDT 2/2026'); expect(ddtFilename(d)).toBe('DDT-2-2026-annullato.pdf'); expect(ddtLines(d)).toContain('DOCUMENTO ANNULLATO'); });
  it('genera PDF A4 multipagina senza tagliare prodotti', () => { const d = valid(); d.payload.lines = Array.from({ length: 100 }, (_, i) => ({ description: `Biscotti numero ${i + 1}`, quantity: 1, unit: 'pz', lot: '' })); const text = new TextDecoder('windows-1252').decode(ddtPdfBytes(d)); expect(text.startsWith('%PDF-1.4')).toBe(true); expect(text).toContain('/MediaBox [0 0 595.28 841.89]'); expect(text).toContain('Biscotti numero 100'); expect(text).not.toContain('/Count 1 '); });
});
