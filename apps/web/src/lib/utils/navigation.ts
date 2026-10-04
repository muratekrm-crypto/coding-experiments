/** Only same-app relative paths are allowed as post-auth destinations (open-redirect defense). */
export function safeNext(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\'))
    return fallback;
  if (/[\r\n\t]/.test(value)) return fallback;
  try {
    const u = new URL(value, 'https://nexus.invalid');
    if (u.origin !== 'https://nexus.invalid') return fallback;
    const path = u.pathname + u.search + u.hash;
    // Dot segments normalize "/..//evil.example" into the protocol-relative "//evil.example",
    // which the router would treat as another host: check the normalized result too.
    return path.startsWith('//') || path.startsWith('/\\') ? fallback : path;
  } catch {
    return fallback;
  }
}

export const LAST_ORG_KEY = 'nx-last-org';

export function rememberOrg(slug: string): void {
  try {
    localStorage.setItem(LAST_ORG_KEY, slug);
  } catch {
    /* ignore */
  }
}

export function lastOrg(): string | null {
  try {
    return localStorage.getItem(LAST_ORG_KEY);
  } catch {
    return null;
  }
}
