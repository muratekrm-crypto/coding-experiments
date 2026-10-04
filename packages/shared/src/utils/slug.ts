import { LIMITS } from '../domain/constants';

const TURKISH_MAP: Record<string, string> = {
  ı: 'i',
  İ: 'i',
  ş: 's',
  Ş: 's',
  ğ: 'g',
  Ğ: 'g',
  ç: 'c',
  Ç: 'c',
  ö: 'o',
  Ö: 'o',
  ü: 'u',
  Ü: 'u',
  ß: 'ss',
  æ: 'ae',
  Æ: 'ae',
  ø: 'o',
  Ø: 'o',
  đ: 'd',
  Đ: 'd',
  ł: 'l',
  Ł: 'l',
};

/**
 * Turn arbitrary user input into a URL-safe slug: lowercase ASCII letters, digits and single
 * dashes, never starting/ending with a dash, at most `maxLength` characters.
 * Returns an empty string when nothing usable remains (callers must supply a fallback).
 */
export function slugify(input: string, maxLength: number = LIMITS.slugMax): string {
  const ascii = input
    .replace(/[ıİşŞğĞçÇöÖüÜßæÆøØđĐłŁ]/g, (ch) => TURKISH_MAP[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
  const dashed = ascii.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (dashed.length <= maxLength) return dashed;
  return dashed.slice(0, maxLength).replace(/-+$/g, '');
}

/**
 * Slugs that would collide with top-level application routes (static segments win over the
 * `[orgSlug]` route, which would make such an organization unreachable). A test checks that
 * every top-level route folder of apps/web is listed here.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'api',
  'admin',
  'app',
  'auth',
  'login',
  'logout',
  'register',
  'signup',
  'settings',
  'onboarding',
  'invite',
  'invitations',
  'verify-email',
  'confirm-email-change',
  'reset-password',
  'forgot-password',
  'magic-link',
  'dev',
  'docs',
  'help',
  'static',
  '_next',
  'graphql',
  'ws',
  'health',
  'metrics',
  'new',
  'account',
  'org',
  'orgs',
]);

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export function isValidSlug(slug: string, maxLength: number = LIMITS.slugMax): boolean {
  return (
    slug.length >= 2 &&
    slug.length <= maxLength &&
    SLUG_RE.test(slug) &&
    !slug.includes('--') &&
    !RESERVED_SLUGS.has(slug)
  );
}
