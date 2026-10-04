'use client';

import type { Locale } from '@nexus/shared';
import { useSyncExternalStore } from 'react';
import { LOCALE_COOKIE, resolveLocale, translate } from '@/lib/i18n';

/** The root layout (and its providers) failed: pick the locale from the cookie / browser. */
function browserLocale(): Locale {
  const cookie = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${LOCALE_COOKIE}=`))
    ?.slice(LOCALE_COOKIE.length + 1);
  return resolveLocale([cookie, navigator.language]);
}
const noSubscription = () => () => {};
const serverLocale = (): Locale => 'en';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useSyncExternalStore(noSubscription, browserLocale, serverLocale);
  return (
    <html lang={locale}>
      <body style={{ fontFamily: 'system-ui', padding: 40 }}>
        <h1>{translate(locale, 'common.errorTitle')}</h1>
        <p>{translate(locale, 'common.errorBody')}</p>
        <button type="button" onClick={reset}>
          {translate(locale, 'common.retry')}
        </button>
      </body>
    </html>
  );
}
