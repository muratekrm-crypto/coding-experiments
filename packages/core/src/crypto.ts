import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import type { EncryptionKey } from './config.js';

/*
 * Cryptographic helpers. Built only on node:crypto primitives; no custom algorithms.
 */

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/** URL-safe random token with `bytes` of entropy (default 32 bytes = 256 bits). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Base62 random string (unbiased via rejection sampling) — for user-visible key parts. */
export function randomBase62(length: number): string {
  let out = '';
  while (out.length < length) {
    for (const b of randomBytes(length * 2)) {
      if (b < 248) out += BASE62[b % 62];
      if (out.length === length) break;
    }
  }
  return out;
}

/** SHA-256 hex digest. Used to store high-entropy tokens (lookups stay O(1), leaks are useless). */
export function sha256Hex(value: string | Buffer): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hmacSha256(key: string | Buffer, value: string | Buffer): Buffer {
  return createHmac('sha256', key).update(value).digest();
}

/** Constant-time string comparison (length leak only). */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

// ---------------------------------------------------------------------------
// Secrets at rest: AES-256-GCM with key ids for rotation.
// Format: v1.<kid>.<iv b64url>.<ciphertext b64url>.<tag b64url>
// ---------------------------------------------------------------------------

export class Encryptor {
  private readonly primary: EncryptionKey;
  private readonly byId: Map<string, Buffer>;

  constructor(keys: readonly EncryptionKey[]) {
    if (keys.length === 0) throw new Error('At least one encryption key is required');
    this.primary = keys[0] as EncryptionKey;
    this.byId = new Map(keys.map((k) => [k.id, k.key]));
  }

  encrypt(plaintext: string, associatedData = ''): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.primary.key, iv);
    if (associatedData) cipher.setAAD(Buffer.from(associatedData));
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      'v1',
      this.primary.id,
      iv.toString('base64url'),
      ciphertext.toString('base64url'),
      tag.toString('base64url'),
    ].join('.');
  }

  decrypt(payload: string, associatedData = ''): string {
    const parts = payload.split('.');
    if (parts.length !== 5 || parts[0] !== 'v1') throw new Error('Unsupported ciphertext format');
    const [, kid, ivB64, ctB64, tagB64] = parts as [string, string, string, string, string];
    const key = this.byId.get(kid);
    if (!key) throw new Error(`Unknown encryption key id "${kid}"`);
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
    if (associatedData) decipher.setAAD(Buffer.from(associatedData));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(ctB64, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  /** True when the payload is encrypted with a non-primary key and should be re-encrypted. */
  needsReencryption(payload: string): boolean {
    return payload.split('.')[1] !== this.primary.id;
  }
}

// ---------------------------------------------------------------------------
// Access tokens: compact JWS (HS256) with a fixed algorithm. The header is never
// trusted to choose the algorithm, which rules out "alg: none" and key-confusion attacks.
// ---------------------------------------------------------------------------

export interface AccessTokenClaims {
  sub: string; // user id
  sid: string; // session id
  iat: number;
  exp: number;
  typ: 'access';
}

const JWT_HEADER = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');

export function signAccessToken(claims: Omit<AccessTokenClaims, 'typ'>, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ ...claims, typ: 'access' })).toString('base64url');
  const signingInput = `${JWT_HEADER}.${payload}`;
  const sig = hmacSha256(secret, signingInput).toString('base64url');
  return `${signingInput}.${sig}`;
}

export type VerifyResult =
  | { ok: true; claims: AccessTokenClaims }
  | { ok: false; reason: 'malformed' | 'signature' | 'expired' | 'claims' };

export function verifyAccessToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifyResult {
  if (token.length > 2048) return { ok: false, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, reason: 'malformed' };
  const [header, payload, sig] = parts as [string, string, string];
  if (header !== JWT_HEADER) return { ok: false, reason: 'malformed' };
  const expected = hmacSha256(secret, `${header}.${payload}`).toString('base64url');
  if (!safeEqual(sig, expected)) return { ok: false, reason: 'signature' };
  let claims: unknown;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (
    typeof claims !== 'object' ||
    claims === null ||
    (claims as AccessTokenClaims).typ !== 'access' ||
    typeof (claims as AccessTokenClaims).sub !== 'string' ||
    typeof (claims as AccessTokenClaims).sid !== 'string' ||
    typeof (claims as AccessTokenClaims).exp !== 'number' ||
    typeof (claims as AccessTokenClaims).iat !== 'number'
  ) {
    return { ok: false, reason: 'claims' };
  }
  const c = claims as AccessTokenClaims;
  if (c.exp <= nowSeconds) return { ok: false, reason: 'expired' };
  if (c.iat > nowSeconds + 60) return { ok: false, reason: 'claims' };
  return { ok: true, claims: c };
}

// ---------------------------------------------------------------------------
// Signed values (short-lived opaque blobs such as OAuth state, WS tickets).
// ---------------------------------------------------------------------------

export function signValue(value: string, secret: string, purpose: string): string {
  const mac = hmacSha256(secret, `${purpose}:${value}`).toString('base64url');
  return `${Buffer.from(value).toString('base64url')}.${mac}`;
}

export function unsignValue(signed: string, secret: string, purpose: string): string | null {
  const dot = signed.lastIndexOf('.');
  if (dot <= 0) return null;
  const valuePart = signed.slice(0, dot);
  const mac = signed.slice(dot + 1);
  let value: string;
  try {
    value = Buffer.from(valuePart, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const expected = hmacSha256(secret, `${purpose}:${value}`).toString('base64url');
  return safeEqual(mac, expected) ? value : null;
}

// ---------------------------------------------------------------------------
// API keys: nxk_<8 char public prefix>_<40 char secret>. Only sha256(full key) is stored.
// ---------------------------------------------------------------------------

export const API_KEY_PATTERN = /^nxk_([A-Za-z0-9]{8})_([A-Za-z0-9]{40})$/;

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const prefixPart = randomBase62(8);
  const key = `nxk_${prefixPart}_${randomBase62(40)}`;
  return { key, prefix: `nxk_${prefixPart}`, hash: sha256Hex(key) };
}

export function parseApiKey(value: string): { prefix: string; hash: string } | null {
  const m = API_KEY_PATTERN.exec(value);
  if (!m) return null;
  return { prefix: `nxk_${m[1]}`, hash: sha256Hex(value) };
}
