import { describe, expect, it } from 'vitest';
import { isPrivateAddress, safeFetch, UnsafeUrlError, validateOutboundUrl } from '../../lib/ssrf';

/** SSRF rules applied to webhook / integration URLs in production (allowPrivate=false). */
const strict = { allowPrivate: false, allowHttp: false };

describe('validateOutboundUrl (production policy)', () => {
  it.each([
    'https://example.com/hooks/nexus',
    'https://hooks.slack.com/services/T000/B000/XXXX',
    'https://example.com:8443/path?x=1',
    'https://93.184.216.34/hook',
  ])('allows public https URL %s', (url) => {
    expect(validateOutboundUrl(url, strict).toString()).toBe(new URL(url).toString());
  });

  it.each([
    ['plain http', 'http://example.com/hook'],
    ['non-http scheme', 'ftp://example.com/file'],
    ['file scheme', 'file:///etc/passwd'],
    ['loopback IPv4', 'https://127.0.0.1/hook'],
    ['loopback range', 'https://127.10.20.30/hook'],
    ['private 10/8', 'https://10.0.0.5/hook'],
    ['private 172.16/12', 'https://172.20.1.1/hook'],
    ['private 192.168/16', 'https://192.168.1.1/hook'],
    ['link-local / cloud metadata', 'https://169.254.169.254/latest/meta-data'],
    ['carrier-grade NAT', 'https://100.64.0.1/'],
    ['unspecified', 'https://0.0.0.0/'],
    ['localhost', 'https://localhost/hook'],
    ['localhost subdomain', 'https://api.localhost/hook'],
    ['.internal name', 'https://metadata.google.internal/'],
    ['.local name', 'https://printer.local/'],
    ['decimal IPv4', 'https://2130706433/'],
    ['hex IPv4', 'https://0x7f000001/'],
    ['octal IPv4', 'https://0177.0.0.1/'],
    ['short IPv4', 'https://127.1/'],
    ['embedded credentials', 'https://user:pass@example.com/hook'],
    ['username only', 'https://user@example.com/hook'],
    ['IPv6 loopback', 'https://[::1]/hook'],
    ['IPv4-mapped IPv6 loopback', 'https://[::ffff:127.0.0.1]/hook'],
    ['IPv4-mapped IPv6 private (hex form)', 'https://[::ffff:a00:1]/hook'],
    ['IPv6 unique local', 'https://[fd00::1]/hook'],
    ['IPv6 link-local', 'https://[fe80::1]/hook'],
    ['NAT64 prefix', 'https://[64:ff9b::7f00:1]/hook'],
    ['non-standard port', 'https://example.com:22/'],
    ['not a URL', 'not a url'],
  ])('rejects %s', (_label, url) => {
    expect(() => validateOutboundUrl(url, strict)).toThrow(UnsafeUrlError);
  });

  it('allows private http targets only when explicitly enabled (dev/test)', () => {
    const dev = { allowPrivate: true, allowHttp: true };
    expect(validateOutboundUrl('http://127.0.0.1:45678/hook', dev).hostname).toBe('127.0.0.1');
    expect(() => validateOutboundUrl('http://127.0.0.1:45678/hook', strict)).toThrow(
      UnsafeUrlError,
    );
  });
});

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '192.168.0.1',
    '169.254.1.1',
    '::1',
    '::ffff:10.0.0.1',
    'fc00::1',
  ])('flags %s as private', (ip) => expect(isPrivateAddress(ip)).toBe(true));
  it.each(['8.8.8.8', '93.184.216.34', '2606:4700:4700::1111'])('treats %s as public', (ip) =>
    expect(isPrivateAddress(ip)).toBe(false),
  );
  it('treats non-IP strings as unsafe', () => expect(isPrivateAddress('example.com')).toBe(true));
});

describe('safeFetch', () => {
  it('refuses private targets before any connection is attempted', async () => {
    await expect(
      safeFetch('https://127.0.0.1:1/hook', { method: 'POST', body: '{}' }, strict),
    ).rejects.toBeInstanceOf(UnsafeUrlError);
  });
});
