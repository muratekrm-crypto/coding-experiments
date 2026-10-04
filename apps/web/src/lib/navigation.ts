/** Accepts only same-origin, absolute-path redirect targets (blocks open redirects). */
export function safeNext(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  // eslint-disable-next-line no-control-regex -- control characters are never valid in a path
  if (/[\u0000-\u001f]/.test(next)) return null;
  if (next.startsWith('/api/')) return null;
  return next;
}

/** Where to go after signing in: the requested page, the default org, or onboarding. */
export function postAuthTarget(
  next: string | null | undefined,
  defaultOrgSlug: string | null | undefined,
): string {
  return safeNext(next) ?? (defaultOrgSlug ? `/${defaultOrgSlug}` : '/onboarding');
}
