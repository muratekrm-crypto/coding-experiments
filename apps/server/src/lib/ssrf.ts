import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Agent, fetch as undiciFetch, type Dispatcher } from 'undici';

/**
 * SSRF protection for server-initiated HTTP requests (outgoing webhooks, Slack incoming
 * webhooks, OAuth). Two layers:
 *   1. `validateOutboundUrl` — static checks at configuration time (scheme, credentials,
 *      ports, literal private IPs, "localhost"-style names).
 *   2. `safeFetch` — resolves DNS at connection time and refuses private/link-local/loopback
 *      addresses, which also defeats DNS rebinding (the checked address is the one dialed).
 * Redirects are never followed.
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

function ipv4ToInt(ip: string): number {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

const V4_BLOCKS: Array<[string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

export function isPrivateAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) {
    const n = ipv4ToInt(ip);
    return V4_BLOCKS.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      return (n & mask) === (ipv4ToInt(base) & mask);
    });
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    // IPv4-mapped / compatible addresses: check the embedded IPv4.
    const mapped = /^(?:::ffff:|::)(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
    if (mapped) return isPrivateAddress(mapped[1]!);
    const hexMapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower);
    if (hexMapped) {
      const hi = parseInt(hexMapped[1]!, 16);
      const lo = parseInt(hexMapped[2]!, 16);
      return isPrivateAddress(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    const first = parseInt(lower.split(':')[0] || '0', 16);
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((first & 0xff00) === 0xff00) return true; // multicast
    if (lower.startsWith('64:ff9b:')) return true; // NAT64 can reach IPv4 internals
    if (lower.startsWith('2001:db8:')) return true; // documentation
    return false;
  }
  return true; // not an IP at all: treat as unsafe
}

const BLOCKED_HOSTNAMES =
  /^(localhost|localhost\.localdomain|.*\.localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i;

export interface OutboundUrlPolicy {
  allowPrivate: boolean;
  allowHttp: boolean;
}

export function validateOutboundUrl(raw: string, policy: OutboundUrlPolicy): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError('Invalid URL');
  }
  if (url.protocol !== 'https:' && !(policy.allowHttp && url.protocol === 'http:')) {
    throw new UnsafeUrlError(
      policy.allowHttp ? 'URL must use http or https' : 'URL must use https',
    );
  }
  if (url.username || url.password)
    throw new UnsafeUrlError('URLs with embedded credentials are not allowed');
  if (url.port && !['80', '443', '8080', '8443'].includes(url.port) && !policy.allowPrivate) {
    throw new UnsafeUrlError('Only ports 80, 443, 8080 and 8443 are allowed');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!policy.allowPrivate) {
    if (BLOCKED_HOSTNAMES.test(host))
      throw new UnsafeUrlError('Internal hostnames are not allowed');
    if (isIP(host) && isPrivateAddress(host))
      throw new UnsafeUrlError('Private network addresses are not allowed');
    // Decimal / octal / hex encoded IPv4 literals ("http://2130706433/")
    if (/^(0x[0-9a-f]+|\d+)$/i.test(host))
      throw new UnsafeUrlError('Numeric host encodings are not allowed');
  }
  return url;
}

/** undici dispatcher that validates every resolved address before connecting. */
export function createSafeDispatcher(policy: OutboundUrlPolicy, timeoutMs = 10_000): Dispatcher {
  return new Agent({
    connect: {
      timeout: timeoutMs,
      lookup: (hostname, options, callback) => {
        lookup(hostname, { all: true })
          .then((addresses) => {
            const allowed = policy.allowPrivate
              ? addresses
              : addresses.filter((a) => !isPrivateAddress(a.address));
            if (allowed.length === 0) {
              callback(
                new UnsafeUrlError(`Refusing to connect to private address for ${hostname}`),
                '',
                4,
              );
              return;
            }
            if ((options as { all?: boolean }).all) {
              (callback as unknown as (e: null, a: typeof allowed) => void)(null, allowed);
            } else {
              const first = allowed[0]!;
              callback(null, first.address, first.family);
            }
          })
          .catch((err: Error) => callback(err, '', 4));
      },
    },
    headersTimeout: timeoutMs,
    bodyTimeout: timeoutMs,
  });
}

export interface SafeResponse {
  status: number;
  headers: Record<string, string>;
  bodyExcerpt: string;
  durationMs: number;
}

/** POST/GET with SSRF protections, no redirects, bounded time and bounded response size. */
export async function safeFetch(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string; timeoutMs?: number },
  policy: OutboundUrlPolicy,
  maxBodyBytes = 4096,
): Promise<SafeResponse> {
  const parsed = validateOutboundUrl(url, policy);
  const started = performance.now();
  const timeoutMs = init.timeoutMs ?? 10_000;
  const dispatcher = createSafeDispatcher(policy, timeoutMs);
  try {
    const res = await undiciFetch(parsed, {
      method: init.method ?? 'POST',
      headers: init.headers,
      body: init.body,
      redirect: 'manual',
      dispatcher,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    if (reader) {
      while (received < maxBodyBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
      }
      await reader.cancel().catch(() => undefined);
    }
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headers[k] = v;
    });
    return {
      status: res.status,
      headers,
      bodyExcerpt: Buffer.concat(chunks).subarray(0, maxBodyBytes).toString('utf8'),
      durationMs: Math.round(performance.now() - started),
    };
  } finally {
    await dispatcher.close().catch(() => undefined);
  }
}
