import { describe, expect, it } from 'vitest';
import { canEmitFiscalLater, nextCashFiscalStatus } from './cash-fiscal-status';

describe('scontrino fiscale recuperabile dagli incassi archiviati', () => {
  it('resta emettibile un incasso registrato ma non fiscalizzato', () => {
    expect(canEmitFiscalLater({ kind: 'payment', amount: 13.3, fiscalStatus: 'failed', voided: null })).toBe(true);
    expect(canEmitFiscalLater({ kind: 'payment', amount: 13.3, fiscalStatus: null, voided: null })).toBe(true);
  });
  it('non permette un secondo scontrino per un incasso già fiscalizzato o stornato', () => {
    expect(canEmitFiscalLater({ kind: 'payment', amount: 13.3, fiscalStatus: 'emitted', voided: null })).toBe(false);
    expect(canEmitFiscalLater({ kind: 'payment', amount: 13.3, fiscalStatus: 'failed', voided: { status: 'confirmed' } })).toBe(false);
    expect(canEmitFiscalLater({ kind: 'payment', amount: 0, fiscalStatus: null, voided: null })).toBe(false);
  });
  it('resta emettibile anche il tavolo chiuso dalla Sala senza scontrino, una sola volta', () => {
    expect(canEmitFiscalLater({ kind: 'table', amount: 42, fiscalStatus: 'failed', voided: null })).toBe(true);
    expect(canEmitFiscalLater({ kind: 'table', amount: 42, fiscalStatus: null, voided: null })).toBe(true);
    expect(canEmitFiscalLater({ kind: 'table', amount: 42, fiscalStatus: 'emitted', voided: null })).toBe(false);
    expect(canEmitFiscalLater({ kind: 'order', amount: 42, fiscalStatus: null, voided: null })).toBe(false);
  });
  it('uno scontrino emesso non torna mai «non emesso»', () => {
    expect(nextCashFiscalStatus('emitted', 'failed')).toBe('emitted');
    expect(nextCashFiscalStatus('failed', 'emitted')).toBe('emitted');
    expect(nextCashFiscalStatus(null, 'failed')).toBe('failed');
  });
});
