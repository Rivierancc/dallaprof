import { describe, expect, it } from 'vitest';
import {
  buildSumupAirLaunchUrl,
  cleanSumupAirConfig,
  DEFAULT_SUMUP_AIR_APP_ID,
  isSumupAirReady,
  parseSumupAirCallback,
  readPendingSumupAirTx,
  sumupAirConfigKey,
  type PendingSumupAirTx,
} from '@/lib/sumup-air';

describe('SumUp Air App Switch', () => {
  it('costruisce correttamente il link sumupmerchant://pay/1.0 con importo e callback di successo/errore', () => {
    const url = buildSumupAirLaunchUrl({
      amount: 14.5,
      title: 'Conto Cliente 4',
      foreignTxId: 'tx-123',
      affiliateKey: 'aff-key-abc',
      appId: 'com.apple.mobilesafari',
      returnUrlBase: 'https://app.dallaprof.food/cassa-banco?old=1',
    });
    expect(url.startsWith('sumupmerchant://pay/1.0?')).toBe(true);
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('amount')).toBe('14.50');
    expect(params.get('currency')).toBe('EUR');
    expect(params.get('affiliate-key')).toBe('aff-key-abc');
    expect(params.get('app-id')).toBe('com.apple.mobilesafari');
    expect(params.get('foreign-tx-id')).toBe('tx-123');
    expect(params.get('skip-screen-success')).toBe('true');
    expect(params.get('callbacksuccess')).toBe('https://app.dallaprof.food/cassa-banco?sumup_cb=success');
    expect(params.get('callbackfail')).toBe('https://app.dallaprof.food/cassa-banco?sumup_cb=fail');
  });

  it('riconosce il ritorno positivo da SumUp con codice transazione', () => {
    const res = parseSumupAirCallback('?sumup_cb=success&smp-status=success&smp-tx-code=TD998877&foreign-tx-id=tx-123');
    expect(res).toEqual({
      status: 'success',
      txCode: 'TD998877',
      foreignTxId: 'tx-123',
      message: null,
    });
  });

  it('riconosce il ritorno negativo da SumUp e traduce il motivo in italiano', () => {
    const cancelled = parseSumupAirCallback('?sumup_cb=fail&smp-status=failed&smp-message=Transaction+cancelled&foreign-tx-id=tx-123');
    expect(cancelled?.status).toBe('failed');
    expect(cancelled?.message).toBe('Pagamento annullato sul POS SumUp.');

    const declined = parseSumupAirCallback('?sumup_cb=fail&smp-message=Card+declined');
    expect(declined?.status).toBe('failed');
    expect(declined?.message).toBe('Carta rifiutata dal circuito bancario.');
  });

  it('restituisce null quando l’URL non contiene parametri SumUp', () => {
    expect(parseSumupAirCallback('')).toBeNull();
    expect(parseSumupAirCallback('?foo=bar')).toBeNull();
  });

  it('considera SumUp Air pronto solo se abilitato e con chiave affiliato compilata', () => {
    expect(isSumupAirReady(cleanSumupAirConfig({ enabled: true, affiliateKey: '' }))).toBe(false);
    expect(isSumupAirReady(cleanSumupAirConfig({ enabled: false, affiliateKey: 'key-123' }))).toBe(false);
    const ready = cleanSumupAirConfig({ enabled: true, affiliateKey: '  key-123  ' });
    expect(ready.appId).toBe(DEFAULT_SUMUP_AIR_APP_ID);
    expect(isSumupAirReady(ready)).toBe(true);
  });

  it('scarta le transazioni pendenti scadute oltre 30 minuti e separa le chiavi per locale', () => {
    const now = 1_700_000_000_000;
    const tx: PendingSumupAirTx = {
      foreignTxId: 'tx-1',
      tabId: 'tab-1',
      revision: 2,
      reference: 'Cliente 1',
      amount: 10,
      splitMode: 'full',
      selections: [],
      romanaPeople: 2,
      romanaShares: 1,
      discountType: 'none',
      discountValue: 0,
      fee: 0,
      note: '',
      startedAt: now - 31 * 60 * 1000,
    };
    expect(readPendingSumupAirTx(JSON.stringify(tx), now)).toBeNull();
    expect(readPendingSumupAirTx(JSON.stringify({ ...tx, startedAt: now - 5_000 }), now)?.foreignTxId).toBe('tx-1');
    expect(sumupAirConfigKey('/cassa-banco')).toBe('sumup-air-cfg-default');
    expect(sumupAirConfigKey('/baccano/cassa-banco')).toBe('sumup-air-cfg-baccano');
  });
});