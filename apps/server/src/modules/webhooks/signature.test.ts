import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeSignature, signWebhookPayload, verifyWebhookSignature } from './signature';

const secret = 'whsec_test_secret_0123456789abcdefghijklmnopqrstu';
const body = JSON.stringify({ id: 'evt', type: 'issue.created', data: { title: 'Hello' } });
const now = new Date('2026-10-03T12:00:00Z');
const t = Math.floor(now.getTime() / 1000);

describe('signWebhookPayload', () => {
  it('produces t=<unix>,v1=<hex hmac of `${t}.${body}`>', () => {
    const header = signWebhookPayload(secret, body, { timestamp: t });
    expect(header).toBe(`t=${t},v1=${computeSignature(secret, t, body)}`);
    expect(header).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
  });

  it('defaults the timestamp to now', () => {
    const header = signWebhookPayload(secret, body);
    const ts = Number(/^t=(\d+)/.exec(header)![1]);
    expect(Math.abs(ts - Date.now() / 1000)).toBeLessThan(5);
  });
});

describe('verifyWebhookSignature', () => {
  const header = signWebhookPayload(secret, body, { timestamp: t });

  it('accepts a valid signature within the tolerance', () => {
    expect(verifyWebhookSignature(secret, header, body, { now })).toEqual({
      ok: true,
      timestamp: t,
    });
    expect(
      verifyWebhookSignature(secret, header, body, { now: new Date(now.getTime() + 299_000) }).ok,
    ).toBe(true);
  });

  it('rejects a wrong secret', () => {
    expect(verifyWebhookSignature(`${secret}x`, header, body, { now })).toEqual({
      ok: false,
      reason: 'mismatch',
    });
  });

  it('rejects a tampered body', () => {
    expect(verifyWebhookSignature(secret, header, body.replace('Hello', 'Hellp'), { now })).toEqual(
      { ok: false, reason: 'mismatch' },
    );
  });

  it('rejects a tampered timestamp (the timestamp is signed)', () => {
    const forged = header.replace(`t=${t}`, `t=${t + 1}`);
    expect(verifyWebhookSignature(secret, forged, body, { now })).toEqual({
      ok: false,
      reason: 'mismatch',
    });
  });

  it('rejects stale and far-future timestamps (replay protection)', () => {
    const late = new Date(now.getTime() + 301_000);
    expect(verifyWebhookSignature(secret, header, body, { now: late })).toEqual({
      ok: false,
      reason: 'stale',
    });
    const early = new Date(now.getTime() - 301_000);
    expect(verifyWebhookSignature(secret, header, body, { now: early }).ok).toBe(false);
    expect(
      verifyWebhookSignature(secret, header, body, { now: late, toleranceSeconds: 600 }).ok,
    ).toBe(true);
  });

  it.each([
    ['empty', ''],
    ['no timestamp', `v1=${'a'.repeat(64)}`],
    ['no signature', `t=${t}`],
    ['non-numeric timestamp', `t=abc,v1=${'a'.repeat(64)}`],
    ['short signature', `t=${t},v1=abcd`],
    ['non-hex signature', `t=${t},v1=${'z'.repeat(64)}`],
    ['duplicate timestamp', `t=${t},t=${t},v1=${'a'.repeat(64)}`],
    ['garbage', 'not-a-signature'],
  ])('rejects a malformed header (%s)', (_label, value) => {
    expect(verifyWebhookSignature(secret, value, body, { now })).toEqual({
      ok: false,
      reason: 'malformed',
    });
  });

  it('rejects a missing header', () => {
    expect(verifyWebhookSignature(secret, undefined, body, { now }).ok).toBe(false);
    expect(verifyWebhookSignature(secret, null, body, { now }).ok).toBe(false);
  });

  it('accepts when any of several v1 signatures matches (secret rotation on the receiver)', () => {
    const sig = computeSignature(secret, t, body);
    const multi = `t=${t},v1=${'0'.repeat(64)},v1=${sig}`;
    expect(verifyWebhookSignature(secret, multi, body, { now }).ok).toBe(true);
  });

  it('property: sign → verify round-trips for any secret, body and timestamp', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 64 }),
        fc.string({ maxLength: 500 }),
        fc.integer({ min: 1_000_000_000, max: 4_000_000_000 }),
        (s, b, ts) => {
          const h = signWebhookPayload(s, b, { timestamp: ts });
          return verifyWebhookSignature(s, h, b, { now: new Date(ts * 1000) }).ok;
        },
      ),
    );
  });

  it('property: any single-byte change of the body fails verification', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'binary-ascii', minLength: 1, maxLength: 300 }),
        fc.nat(),
        fc.integer({ min: 1, max: 127 }),
        (b, rawIndex, flip) => {
          const index = rawIndex % b.length;
          const changed = String.fromCharCode(b.charCodeAt(index) ^ flip);
          const mutated = b.slice(0, index) + changed + b.slice(index + 1);
          const h = signWebhookPayload(secret, b, { timestamp: t });
          const result = verifyWebhookSignature(secret, h, mutated, { now });
          return mutated !== b && !result.ok && result.reason === 'mismatch';
        },
      ),
    );
  });
});
