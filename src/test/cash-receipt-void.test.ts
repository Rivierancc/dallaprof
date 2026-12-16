import { describe, expect, it } from 'vitest';
import { applyRevenueVoids, summarizeRevenue } from '@/lib/cash-backoffice';
import { cleanFiscalReference, cleanVoidRequest, netHistoryAmount , resolveReceiptVoidMode} from '@/lib/cash-receipt-void';
import { assertFiscalVoidPrinted, fiscalVoidXml } from '@/lib/epson-fiscal';

const VALID_ID = '11111111-1111-4111-8111-111111111111';

describe('Annullo scontrino e storno Prima Nota', () => {
  it('valida i riferimenti fiscali originali e rifiuta matricole o numeri non validi', () => {
    expect(cleanFiscalReference({ date: '2026-12-04', zNumber: 12, documentNumber: 45, serial: '99mey000001' }))
      .toEqual({ date: '2026-12-04', zNumber: 12, documentNumber: 45, serial: '99MEY000001' });

    expect(() => cleanFiscalReference({ date: '2026-12-04', zNumber: 0, documentNumber: 45, serial: '99MEY000001' }))
      .toThrow(/0001 a 9999/);
    expect(() => cleanFiscalReference({ date: '2026-12-04', zNumber: 12, documentNumber: 45, serial: '12345' }))
      .toThrow(/11 lettere o cifre/);
  });

  it('richiede motivo e doppia conferma prima di consentire lo storno', () => {
    expect(() => cleanVoidRequest({
      id: VALID_ID, kind: 'payment', mode: 'demo', reference: null,
      reason: 'Errore battitura', refundVerified: false, originalVerified: true,
    })).toThrow(/Conferma il documento originale/);

    const cleaned = cleanVoidRequest({
      id: VALID_ID, kind: 'payment', mode: 'demo', reference: null,
      reason: 'Errore battitura', refundVerified: true, originalVerified: true,
    });
    expect(cleaned.reference).toBeNull();
    expect(cleaned.reason).toBe('Errore battitura');
  });

  it('genera il comando Epson VOID con messageType 4 e legge la conferma stampata', () => {
    const xml = fiscalVoidXml({ date: '2026-12-04', zNumber: 12, documentNumber: 45, serial: '99MEY000001' }, 1);
    expect(xml).toContain('messageType="4"');
    expect(xml).toContain('VOID 04-12-2026 0012 0045 99MEY000001');

    const evidence = assertFiscalVoidPrinted({
      status: '0',
      info: { fiscalReceiptNumber: '0046', zRepNumber: '0012', fiscalReceiptDate: '04/12/2026', fiscalReceiptAmount: '12.50' },
    });
    expect(evidence).toContain('Doc. annullo 0046');
    expect(evidence).toContain('Z 0012');
  });

  it('detrae gli scontrini annullati dai totali di Prima Nota e azzera lo scontrino nello storico', () => {
    const gross = summarizeRevenue([
      { method: 'contanti', amount: 25 },
      { method: 'carta', amount: 18.5 },
    ]);
    const net = applyRevenueVoids(gross, [{ method: 'contanti', amount: 10 }]);
    expect(net.cash).toBe(15);
    expect(net.card).toBe(18.5);
    expect(net.total).toBe(33.5);

    expect(netHistoryAmount(10, {
      id: VALID_ID, status: 'confirmed', mode: 'demo', amount: 10, method: 'contanti',
      reason: 'Errore', reference: null, confirmedAt: '2026-12-04T18:00:00Z', evidence: 'OK',
    })).toBe(0);
  });
});

describe('resolveReceiptVoidMode', () => {
  it('sceglie la modalita secondo emissione', () => {
    expect(resolveReceiptVoidMode({ requestedMode: 'demo', licenseStatus: 'active', fiscalStatus: 'failed' })).toBe('demo');
    expect(resolveReceiptVoidMode({ requestedMode: 'demo', fiscalStatus: 'emitted' })).toBe('fiscal');
    expect(resolveReceiptVoidMode({ requestedMode: 'demo', fiscalStatus: null })).toBe('fiscal');
    expect(resolveReceiptVoidMode({ requestedMode: 'demo', licenseStatus: 'demo' })).toBe('demo');
  });
});
