import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { UnsafeUrlError } from '../../lib/ssrf';
import {
  buildDeliveryHeaders,
  deliveryJobId,
  describeDeliveryError,
  MAX_DELIVERY_ATTEMPTS,
  outboundPolicy,
  RESPONSE_EXCERPT_BYTES,
  retryDelayMs,
  RETRY_SCHEDULE_MS,
  sanitizeResponse,
} from './delivery';
import { verifyWebhookSignature } from './signature';

describe('retry schedule', () => {
  it('backs off 30s, 2m, 10m, 1h, 6h, 12h and gives up after 7 attempts', () => {
    const mid = () => 0.5; // zero jitter
    expect([1, 2, 3, 4, 5, 6].map((n) => retryDelayMs(n, mid))).toEqual([
      30_000, 120_000, 600_000, 3_600_000, 21_600_000, 43_200_000,
    ]);
    expect(MAX_DELIVERY_ATTEMPTS).toBe(7);
    expect(retryDelayMs(7, mid)).toBeNull();
    expect(retryDelayMs(8, mid)).toBeNull();
    expect(retryDelayMs(0, mid)).toBeNull();
  });

  it('property: jitter stays within ±10% of the base delay and delays never shrink by more', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (n, r) => {
          const base = RETRY_SCHEDULE_MS[n - 1]!;
          const delay = retryDelayMs(n, () => r)!;
          return delay >= Math.floor(base * 0.9) && delay <= Math.ceil(base * 1.1);
        },
      ),
    );
  });

  it('uses deterministic job ids per attempt', () => {
    expect(deliveryJobId('abc', 3)).toBe('webhook-abc-3');
  });
});

describe('outboundPolicy', () => {
  it('only allows http and private targets together with WEBHOOKS_ALLOW_PRIVATE_URLS', () => {
    expect(outboundPolicy({ WEBHOOKS_ALLOW_PRIVATE_URLS: false })).toEqual({
      allowPrivate: false,
      allowHttp: false,
    });
    expect(outboundPolicy({ WEBHOOKS_ALLOW_PRIVATE_URLS: true })).toEqual({
      allowPrivate: true,
      allowHttp: true,
    });
  });
});

describe('buildDeliveryHeaders', () => {
  it('sets every documented header with a verifiable signature', () => {
    const body = '{"id":"e1"}';
    const headers = buildDeliveryHeaders({
      secret: 'whsec_abc',
      rawBody: body,
      eventId: 'e1',
      eventType: 'issue.created',
      deliveryId: 'd1',
      attempt: 2,
      timestamp: 1_800_000_000,
    });
    expect(headers).toMatchObject({
      'Content-Type': 'application/json',
      'User-Agent': 'Nexus-Webhooks/1.0',
      'Nexus-Event-Id': 'e1',
      'Nexus-Event-Type': 'issue.created',
      'Nexus-Delivery-Id': 'd1',
      'Nexus-Delivery-Attempt': '2',
    });
    expect(
      verifyWebhookSignature('whsec_abc', headers['Nexus-Signature'], body, {
        now: new Date(1_800_000_000_000),
      }).ok,
    ).toBe(true);
  });
});

describe('sanitizeResponse', () => {
  it('keeps only allowlisted headers and redacts token-shaped values', () => {
    const out = sanitizeResponse({
      headers: {
        'Content-Type': 'text/plain',
        'set-cookie': 'session=abc',
        'x-api-token': 'tok',
        'x-request-id': 'req-1',
        location: 'https://example.com/?a=1 Bearer abcdefghijklmnop',
      },
      bodyExcerpt: 'ok',
    });
    expect(out.headers).toEqual({
      'content-type': 'text/plain',
      'x-request-id': 'req-1',
      location: 'https://example.com/?a=1 [REDACTED]',
    });
  });

  it('redacts secrets in the body excerpt and bounds it to 2 KB', () => {
    const body =
      'error: invalid key nxk_abcdefgh_AbC-123_xyzXYZ0123456789abcdefghijklmnopq ' +
      'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJlLXZhbHVl ' +
      'secret whsec_0123456789ABCDEF-ghij ' +
      'x'.repeat(5000);
    const out = sanitizeResponse({ headers: {}, bodyExcerpt: body });
    expect(out.bodyExcerpt).not.toContain('nxk_');
    expect(out.bodyExcerpt).not.toContain('xyzXYZ0123456789');
    expect(out.bodyExcerpt).not.toContain('eyJ');
    expect(out.bodyExcerpt).not.toContain('whsec_');
    expect(out.bodyExcerpt).not.toContain('-ghij');
    expect(out.bodyExcerpt).toContain('[REDACTED]');
    expect(Buffer.byteLength(out.bodyExcerpt)).toBeLessThanOrEqual(RESPONSE_EXCERPT_BYTES);
  });

  it('strips NUL characters (not storable in Postgres text)', () => {
    expect(sanitizeResponse({ headers: {}, bodyExcerpt: 'a\u0000b' }).bodyExcerpt).toBe('ab');
  });
});

describe('describeDeliveryError', () => {
  it('describes transport failures without leaking details', () => {
    expect(
      describeDeliveryError(new UnsafeUrlError('Private network addresses are not allowed')),
    ).toMatch(/SSRF/);
    const refused = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:1'), { code: 'ECONNREFUSED' }),
    });
    expect(describeDeliveryError(refused)).toBe('Connection failed (ECONNREFUSED)');
    const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    expect(describeDeliveryError(timeout)).toBe('Timed out after 10s');
    expect(describeDeliveryError('weird')).toBe('Request failed');
  });
});
