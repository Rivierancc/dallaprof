import { describe, expect, it, vi } from 'vitest';
import { cleanPairingCode, pairSolo, readSoloPoll, readSoloStatus, SOLO_TIMEOUT_MS, soloStep, startSoloCheckout, terminateSoloCheckout, type SoloPoll } from './sumup-reader';

describe('Solo pairing and non-payment checks', () => {
  it('accepts eight or nine alphanumeric characters and rejects invalid codes', () => {
    expect(cleanPairingCode(' 4wlfdsbf ')).toBe('4WLFDSBF');
    expect(cleanPairingCode('4WLFDSBF9')).toBe('4WLFDSBF9');
    expect(() => cleanPairingCode('1234567')).toThrow();
    expect(() => cleanPairingCode('1234567890')).toThrow();
    expect(() => cleanPairingCode('4WLF-DBF')).toThrow();
  });
  it('submits a pairing code once and returns the paired reader', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ id: 'rdr_test', name: 'Solo banco', status: 'paired' }), { status: 201 }));
    expect(await pairSolo('test-key', 'merchant', '4WLFDSBF', request)).toEqual({ ok: true, value: { id: 'rdr_test', name: 'Solo banco', status: 'paired', model: null } });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('https://api.sumup.com/v0.1/merchants/merchant/readers', expect.objectContaining({ method: 'POST', body: JSON.stringify({ pairing_code: '4WLFDSBF', name: 'Solo banco' }) }));
  });
  it('does not retry expired pairing or expose provider errors', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response('private provider response', { status: 422 }));
    const result = await pairSolo('test-key', 'merchant', '4WLFDSBF', request);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('private provider response');
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('checks the device with GET only, never creating payment or print commands', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ data: { status: 'ONLINE', state: 'IDLE', battery_level: 80, last_activity: '2026-12-11T09:30:00Z' } })));
    expect(await readSoloStatus('test-key', 'merchant', 'rdr_test', request)).toEqual({ ok: true, value: { online: true, state: 'IDLE', battery: 80, lastActivity: '2026-12-11T09:30:00Z' } });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('https://api.sumup.com/v0.1/merchants/merchant/readers/rdr_test/status', expect.objectContaining({ method: 'GET' }));
  });
  it('does not present offline or missing state as a ready terminal', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({ data: { status: 'OFFLINE' } }))).mockResolvedValueOnce(new Response(JSON.stringify({ data: {} })));
    expect(await readSoloStatus('test-key', 'merchant', 'reader', request)).toEqual({ ok: true, value: { online: false, state: '', battery: null, lastActivity: null } });
    expect((await readSoloStatus('test-key', 'merchant', 'reader', request)).ok).toBe(false);
  });
});

describe('Card payment on the Solo from the till', () => {
  const poll = (p: Partial<SoloPoll>): SoloPoll => ({ tx: 'missing', txCode: null, amount: null, readerIdle: null, ...p });
  const waiting = { cancelled: false, idleSeen: 0, elapsedMs: 10_000 };

  it('sends the amount in cents and returns the transaction reference', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ data: { client_transaction_id: 'tx-12345678' } }), { status: 201 }));
    expect(await startSoloCheckout('k', 'merchant', 'rdr_1', { amount: 12.34, currency: 'EUR', description: 'Cliente 3' }, request)).toEqual({ ok: true, value: { clientTxId: 'tx-12345678' } });
    const [url, init] = request.mock.calls[0] ?? [];
    expect(url).toBe('https://api.sumup.com/v0.1/merchants/merchant/readers/rdr_1/checkout');
    expect(JSON.parse(String(init?.body)).total_amount).toMatchObject({ currency: 'EUR', value: 1234 });
  });
  it('never starts a payment for a zero or invalid amount', async () => {
    const request = vi.fn<typeof fetch>();
    expect((await startSoloCheckout('k', 'm', 'r', { amount: 0, currency: 'EUR', description: '' }, request)).ok).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });
  it('cancels with the terminate command', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 202 }));
    expect(await terminateSoloCheckout('k', 'merchant', 'rdr_1', request)).toEqual({ ok: true, value: true });
    expect(request).toHaveBeenCalledWith('https://api.sumup.com/v0.1/merchants/merchant/readers/rdr_1/terminate', expect.objectContaining({ method: 'POST' }));
  });
  it('reads the outcome and whether the reader is free', async () => {
    const request = vi.fn<typeof fetch>(async url => String(url).includes('/transactions')
      ? new Response(JSON.stringify({ status: 'SUCCESSFUL', transaction_code: 'TABC123', amount: 12.34 }))
      : new Response(JSON.stringify({ data: { status: 'ONLINE', state: 'IDLE' } })));
    expect(await readSoloPoll('k', 'm', 'r', 'tx-12345678', request)).toEqual({ tx: 'paid', txCode: 'TABC123', amount: 12.34, readerIdle: true });
  });
  it('keeps waiting while the customer has not paid yet', () => {
    expect(soloStep(waiting, poll({ readerIdle: false })).outcome).toBe('wait');
    expect(soloStep(waiting, poll({ tx: 'pending', readerIdle: false })).outcome).toBe('wait');
  });
  it('records a successful payment even when cancel was pressed too late', () => {
    expect(soloStep({ ...waiting, cancelled: true, idleSeen: 5 }, poll({ tx: 'paid', readerIdle: true })).outcome).toBe('paid');
  });
  it('confirms a cancellation only on a failed transaction or a reader free on consecutive reads', () => {
    const cancelled = { ...waiting, cancelled: true };
    expect(soloStep(cancelled, poll({ tx: 'failed' })).outcome).toBe('cancelled');
    const first = soloStep(cancelled, poll({ readerIdle: true }));
    expect(first.outcome).toBe('wait');
    expect(soloStep({ ...cancelled, idleSeen: first.idleSeen }, poll({ readerIdle: true })).outcome).toBe('cancelled');
    expect(soloStep({ ...cancelled, idleSeen: 5 }, poll({ tx: 'unknown', readerIdle: true })).outcome).toBe('wait');
  });
  it('reports a refused or device-cancelled payment as failed, never as paid', () => {
    expect(soloStep(waiting, poll({ tx: 'failed' })).outcome).toBe('failed');
    expect(soloStep({ cancelled: false, idleSeen: 2, elapsedMs: 80_000 }, poll({ readerIdle: true })).outcome).toBe('failed');
    expect(soloStep({ cancelled: false, idleSeen: 2, elapsedMs: 20_000 }, poll({ readerIdle: true })).outcome).toBe('wait');
  });
  it('stops with a timeout instead of guessing the outcome', () => {
    expect(soloStep({ cancelled: false, idleSeen: 0, elapsedMs: SOLO_TIMEOUT_MS + 1 }, poll({ tx: 'pending', readerIdle: false })).outcome).toBe('timeout');
  });
});
