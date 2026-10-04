/**
 * OAuth start link (a full-page navigation to the API). The browser's language and time zone
 * travel along: if the sign-in creates the account, they become its profile defaults, the
 * same way registration stores them.
 */
export function oauthStartUrl(
  provider: string,
  redirectTo: string,
  locale: string,
  timeZone: string,
): string {
  const q = new URLSearchParams({ redirectTo, locale, timezone: timeZone });
  return `/api/v1/auth/oauth/${encodeURIComponent(provider)}/start?${q.toString()}`;
}
