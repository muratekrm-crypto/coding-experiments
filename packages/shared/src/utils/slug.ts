import { LIMITS } from '../constants.js';

/**
 * Characters that do not decompose under NFKD but have an obvious ASCII
 * transliteration. Turkish dotless ı is the important one for our supported locales.
 */
const TRANSLITERATIONS: Readonly<Record<string, string>> = {
  ı: 'i',
  ß: 'ss',
  æ: 'ae',
  Æ: 'ae',
  ø: 'o',
  Ø: 'o',
  đ: 'd',
  Đ: 'd',
  ł: 'l',
  Ł: 'l',
  œ: 'oe',
  Œ: 'oe',
  þ: 'th',
};

/** Slugs that would collide with application routes or are confusing to users. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'dev',
  'docs',
  'graphql',
  'health',
  'healthz',
  'help',
  'invite',
  'login',
  'logout',
  'magic-link',
  'new',
  'nexus',
  'oauth',
  'onboarding',
  'readyz',
  'register',
  'reset-password',
  'forgot-password',
  'settings',
  'static',
  'status',
  'support',
  'verify-email',
  'ws',
  '_next',
]);

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,47}$/;

/**
 * Converts arbitrary text into a URL-safe slug: lowercase ASCII letters, digits and
 * single hyphens, never starting or ending with a hyphen, at most `maxLength` chars.
 * Returns an empty string when nothing slug-worthy remains (callers pick a fallback).
 *
 * Idempotent: `slugify(slugify(x)) === slugify(x)`.
 */
export function slugify(input: string, maxLength: number = LIMITS.slugMax): string {
  let out = '';
  for (const ch of input.normalize('NFKD')) {
    const mapped = TRANSLITERATIONS[ch];
    out += mapped ?? ch;
  }
  out = out
    .replace(/[̀-ͯ]/g, '') // combining marks left over from NFKD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (out.length > maxLength) {
    out = out.slice(0, maxLength).replace(/-+$/g, '');
  }
  return out;
}

export function isValidSlug(slug: string): boolean {
  return slug.length <= LIMITS.slugMax && SLUG_PATTERN.test(slug) && !RESERVED_SLUGS.has(slug);
}

/** Builds a slug from a name, guaranteeing a valid, non-reserved result. */
export function slugFromName(name: string, fallback = 'workspace'): string {
  const base = slugify(name);
  if (base.length === 0) return fallback;
  if (RESERVED_SLUGS.has(base)) return `${base}-team`.slice(0, LIMITS.slugMax);
  return base;
}

/** Appends a numeric suffix while respecting the max length: `acme` -> `acme-2`. */
export function withSlugSuffix(slug: string, n: number): string {
  const suffix = `-${n}`;
  const head = slug.slice(0, LIMITS.slugMax - suffix.length).replace(/-+$/g, '');
  return `${head}${suffix}`;
}

const TEAM_KEY_PATTERN = /^[A-Z][A-Z0-9]{1,6}$/;

export function isValidTeamKey(key: string): boolean {
  return TEAM_KEY_PATTERN.test(key);
}

/** Suggests a team key such as `ENG` for "Engineering" or `PD` for "Product Design". */
export function suggestTeamKey(name: string): string {
  const words = slugify(name, 64).split('-').filter(Boolean);
  let key: string;
  if (words.length >= 2) {
    key = words
      .slice(0, LIMITS.teamKeyMax)
      .map((w) => w[0])
      .join('');
  } else {
    key = (words[0] ?? '').slice(0, 3);
  }
  key = key.toUpperCase().replace(/^[0-9]+/, '');
  if (key.length < LIMITS.teamKeyMin) key = (key + 'TEAM').slice(0, 3);
  return key.slice(0, LIMITS.teamKeyMax);
}
