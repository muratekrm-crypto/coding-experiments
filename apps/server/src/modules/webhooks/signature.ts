import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Outgoing webhook signatures.
 *
 * Every delivery carries
 *
 *   Nexus-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, `${t}.${rawBody}`)>
 *
 * where `secret` is the endpoint's full signing secret (`whsec_…`, used as-is as the HMAC key)
 * and `rawBody` is the exact request body text. The timestamp is part of the signed message, so
 * it cannot be altered without invalidating the signature; receivers reject old timestamps to
 * make captured requests useless for replay. A fresh timestamp/signature is computed for every
 * attempt (retries are not replays).
 *
 * Consumer-side verification (Node.js example):
 *
 *   import { createHmac, timingSafeEqual } from 'node:crypto';
 *
 *   function verify(secret: string, header: string, rawBody: string, toleranceSeconds = 300) {
 *     // 1. Parse "t=…,v1=…" (there may be several v1 entries; any match is accepted).
 *     const parts = header.split(',').map((p) => p.trim().split('='));
 *     const t = Number(parts.find(([k]) => k === 't')?.[1]);
 *     const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
 *     if (!Number.isInteger(t) || sigs.length === 0) return false;
 *     // 2. Reject stale (or far-future) timestamps → replay protection.
 *     if (Math.abs(Date.now() / 1000 - t) > toleranceSeconds) return false;
 *     // 3. Recompute over the RAW body bytes (do not re-serialize parsed JSON).
 *     const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
 *     // 4. Compare in constant time.
 *     return sigs.some((s) => {
 *       const got = Buffer.from(s, 'hex');
 *       return got.length === expected.length && timingSafeEqual(got, expected);
 *     });
 *   }
 *
 * Also deduplicate on the `Nexus-Event-Id` header: delivery is at-least-once, so the same event
 * can arrive more than once (retries after timeouts, manual redeliveries).
 */

export const SIGNATURE_HEADER = 'Nexus-Signature';
export const DEFAULT_TOLERANCE_SECONDS = 300;

const SIGNATURE_HEX_LENGTH = 64;

export function computeSignature(secret: string, timestamp: number, rawBody: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
}

/** Build the `Nexus-Signature` header value for `rawBody` (timestamp defaults to now). */
export function signWebhookPayload(
  secret: string,
  rawBody: string,
  options: { timestamp?: number } = {},
): string {
  const t = options.timestamp ?? Math.floor(Date.now() / 1000);
  return `t=${t},v1=${computeSignature(secret, t, rawBody)}`;
}

export type SignatureVerification =
  { ok: true; timestamp: number } | { ok: false; reason: 'malformed' | 'stale' | 'mismatch' };

interface ParsedHeader {
  timestamp: number;
  signatures: string[];
}

function parseHeader(header: string): ParsedHeader | null {
  if (header.length === 0 || header.length > 1024) return null;
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const idx = part.indexOf('=');
    if (idx <= 0) return null;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key === 't') {
      if (timestamp !== null || !/^\d{1,12}$/.test(value)) return null;
      timestamp = Number(value);
    } else if (key === 'v1') {
      if (!/^[0-9a-f]+$/i.test(value) || value.length !== SIGNATURE_HEX_LENGTH) return null;
      signatures.push(value.toLowerCase());
    }
    // Unknown keys (future signature schemes) are ignored.
  }
  if (timestamp === null || signatures.length === 0) return null;
  return { timestamp, signatures };
}

/**
 * Verify a `Nexus-Signature` header: well-formed, timestamp within `toleranceSeconds` of `now`
 * (in both directions), and an HMAC that matches in constant time.
 */
export function verifyWebhookSignature(
  secret: string,
  header: string | null | undefined,
  rawBody: string,
  options: { toleranceSeconds?: number; now?: Date } = {},
): SignatureVerification {
  const parsed = typeof header === 'string' ? parseHeader(header) : null;
  if (!parsed) return { ok: false, reason: 'malformed' };
  const tolerance = options.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  const nowSeconds = Math.floor((options.now ?? new Date()).getTime() / 1000);
  if (Math.abs(nowSeconds - parsed.timestamp) > tolerance) return { ok: false, reason: 'stale' };
  const expected = Buffer.from(computeSignature(secret, parsed.timestamp, rawBody), 'hex');
  // Check every candidate (no early exit) so timing does not depend on which one matched.
  let matched = false;
  for (const candidate of parsed.signatures) {
    const got = Buffer.from(candidate, 'hex');
    if (got.length === expected.length && timingSafeEqual(got, expected)) matched = true;
  }
  return matched ? { ok: true, timestamp: parsed.timestamp } : { ok: false, reason: 'mismatch' };
}
