import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

/*
 * SSRF protection for outbound requests to user-controlled URLs (webhooks, Slack).
 *
 * The hostname is resolved once, *every* resolved address must be public, and the
 * request is then pinned to a validated address (see delivery.ts) — so a DNS answer
 * that changes between validation and connection (DNS rebinding) cannot redirect the
 * request to an internal service or the cloud metadata endpoint.
 */

const blocked = new BlockList();
// IPv4 special-purpose ranges (RFC 6890 and friends).
for (const [net, prefix] of [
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
] as const) {
  blocked.addSubnet(net, prefix, 'ipv4');
}
// IPv6 special-purpose ranges.
for (const [net, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv6');
}

/** Extracts an embedded IPv4 address from IPv4-mapped/NAT64 IPv6 forms. */
function embeddedIpv4(address: string): string | null {
  const m = /^(?:::ffff:|64:ff9b::)(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(address);
  if (m) return m[1] as string;
  const hex = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(address);
  if (hex) {
    const hi = parseInt(hex[1] as string, 16);
    const lo = parseInt(hex[2] as string, 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return null;
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  if (family === 4) return !blocked.check(address, 'ipv4');
  const v4 = embeddedIpv4(address);
  if (v4) return !blocked.check(v4, 'ipv4') && !blocked.check(address, 'ipv6');
  return !blocked.check(address, 'ipv6');
}

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

export interface ResolvedTarget {
  url: URL;
  address: string;
  family: 4 | 6;
}

export interface UrlPolicy {
  allowPrivateNetworks: boolean;
  /** Require https unless private networks are allowed (development). */
  requireHttps: boolean;
}

/** Static checks that do not need DNS (used at configuration time for fast feedback). */
export function checkUrlShape(raw: string, policy: UrlPolicy): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError('Invalid URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new UnsafeUrlError('Only http(s) URLs are allowed');
  if (policy.requireHttps && !policy.allowPrivateNetworks && url.protocol !== 'https:')
    throw new UnsafeUrlError('Webhook URLs must use https');
  if (url.username || url.password) throw new UnsafeUrlError('URLs must not contain credentials');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!policy.allowPrivateNetworks) {
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      throw new UnsafeUrlError('Internal hostnames are not allowed');
    }
    if (isIP(host) && !isPublicAddress(host))
      throw new UnsafeUrlError('Private or reserved addresses are not allowed');
  }
  return url;
}

/** Resolves and validates the target, returning the address to pin the connection to. */
export async function resolveSafeTarget(
  raw: string,
  policy: UrlPolicy,
  resolver: (host: string) => Promise<{ address: string; family: number }[]> = (host) =>
    lookup(host, { all: true, verbatim: true }),
): Promise<ResolvedTarget> {
  const url = checkUrlShape(raw, policy);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  let addresses: { address: string; family: number }[];
  if (isIP(host)) {
    addresses = [{ address: host, family: isIP(host) }];
  } else {
    try {
      addresses = await resolver(host);
    } catch {
      throw new UnsafeUrlError(`Could not resolve ${host}`);
    }
  }
  if (addresses.length === 0) throw new UnsafeUrlError(`Could not resolve ${host}`);
  if (!policy.allowPrivateNetworks) {
    const bad = addresses.find((a) => !isPublicAddress(a.address));
    if (bad) throw new UnsafeUrlError('URL resolves to a private or reserved address');
  }
  const chosen = addresses[0] as { address: string; family: number };
  return { url, address: chosen.address, family: chosen.family === 6 ? 6 : 4 };
}
