import { describe, expect, it, vi } from 'vitest';
import { cleanPairingCode, pairSolo, readSoloStatus } from './sumup-reader';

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
