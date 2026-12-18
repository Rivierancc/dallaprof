import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyRevenueVoids, summarizeRevenue } from '@/lib/cash-backoffice';
import { canDeleteNonFiscalVoidedCashPayment, cleanFiscalReference, cleanVoidRequest, netHistoryAmount, resolveReceiptVoidMode, type ReceiptVoid } from '@/lib/cash-receipt-void';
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


describe('canDeleteNonFiscalVoidedCashPayment', () => {
  const annulment: ReceiptVoid = {
    id: VALID_ID, status: 'confirmed', mode: 'demo', amount: 7.3, method: 'carta',
    reason: 'Stampante riavviata', reference: null,
    confirmedAt: '2026-12-16T21:07:00Z', evidence: 'Annullo gestionale registrato',
  };
  const entry = {
    kind: 'payment', amount: 7.3, method: 'carta',
    fiscalStatus: 'failed', fiscalDocument: '', voided: annulment,
  };

  it('ammette solo il caso Cliente 6: pagamento Cassa failed con storno demo confermato', () => {
    expect(canDeleteNonFiscalVoidedCashPayment(entry)).toBe(true);
  });

  it.each([
    ['scontrino emesso', { ...entry, fiscalStatus: 'emitted', fiscalDocument: 'Z 572 · doc. 6' }],
    ['stato fiscale assente', { ...entry, fiscalStatus: null }],
    ['stato fiscale sconosciuto', { ...entry, fiscalStatus: 'unknown' }],
    ['documento fiscale presente', { ...entry, fiscalDocument: 'Z 572 · doc. 6' }],
    ['ordine Totem autonomo', { ...entry, kind: 'order' }],
    ['tavolo Sala', { ...entry, kind: 'table' }],
    ['annullo in attesa', { ...entry, voided: { ...annulment, status: 'pending' as const } }],
    ['annullo fiscale', { ...entry, voided: { ...annulment, mode: 'fiscal' as const } }],
    ['riferimento fiscale presente', {
      ...entry,
      voided: {
        ...annulment,
        reference: { date: '2026-12-16', zNumber: 572, documentNumber: 6, serial: '99MEY000001' },
      },
    }],
    ['importo diverso', { ...entry, voided: { ...annulment, amount: 7.31 } }],
    ['metodo diverso', { ...entry, voided: { ...annulment, method: 'mypos' } }],
    ['nessuno storno', { ...entry, voided: null }],
  ])('rifiuta %s', (_label, candidate) => {
    expect(canDeleteNonFiscalVoidedCashPayment(candidate)).toBe(false);
  });

  it('la migrazione crea una RPC atomica service-role con rivalidazione completa', () => {
    const sql = readFileSync(
      'drizzle/migrations/0109_delete_nonfiscal_voided_cash_payment.sql',
      'utf8',
    );
    expect(sql).toContain('CREATE FUNCTION public.delete_nonfiscal_voided_cash_payment');
    expect(sql).toContain("payment_row.fiscal_status IS DISTINCT FROM 'failed'");
    expect(sql).toContain("void_row.status <> 'confirmed'");
    expect(sql).toContain("void_row.mode <> 'demo'");
    expect(sql).toContain('void_row.reference IS NOT NULL');
    expect(sql).toContain('tab_row.invoice_client_id IS NOT NULL');
    expect(sql).toContain('tab_id IS NOT NULL OR customer_id IS NOT NULL');
    expect(sql).toContain('Collegamento non previsto');
    expect(sql).toContain('DELETE FROM public.cash_receipt_voids');
    expect(sql).toContain('DELETE FROM public.cash_payments');
    expect(sql).toContain('DELETE FROM public.orders');
    expect(sql).toContain('DELETE FROM public.cash_tabs');
    expect(sql).toContain('FROM PUBLIC, anon, authenticated');
    expect(sql).toContain('TO service_role');
    expect(sql).not.toMatch(/GRANT EXECUTE[^;]*TO (anon|authenticated|PUBLIC)/);
  });

  it('la migrazione 0110 rinumera i Cliente successivi nella stessa RPC', () => {
    const sql = readFileSync('drizzle/migrations/0110_renumber_customer_after_void_delete.sql', 'utf8');
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.delete_nonfiscal_voided_cash_payment');
    expect(sql).toContain("payment_row.fiscal_status IS DISTINCT FROM 'failed'");
    expect(sql).toContain("void_row.mode <> 'demo'");
    expect(sql).toContain("deleted_day := ((tab_row.created_at AT TIME ZONE 'Europe/Rome') - interval '5 hours')::date");
    expect(sql).toContain('customer_number > tab_row.customer_number');
    expect(sql).toContain('customer_number = customer_number - 1');
    expect(sql).toContain("'Cliente ' || customer_number::text");
    expect(sql).toContain("'Totem ' || repeat('0'");
    expect(sql).toContain('cash_customer_day = deleted_day');
    expect(sql).toContain('GREATEST(coalesce(cash_customer_next, 1) - 1, max_remaining + 1, 1)');
    expect(sql).toContain('FROM PUBLIC, anon, authenticated');
    expect(sql).toContain('TO service_role');
    expect(sql).not.toMatch(/UPDATE public\.(cash_payments|cash_receipt_voids|orders)/);
    expect(sql).not.toContain('order_number');
    expect(sql).not.toContain('kitchen_order_number');
  });
});
