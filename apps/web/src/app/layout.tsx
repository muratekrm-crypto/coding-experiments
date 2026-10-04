import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { isLocale, negotiateLocale } from '@nexus/shared/i18n';
import { LOCALE_COOKIE, THEME_BOOT_SCRIPT, THEME_COOKIE } from '@/lib/preferences';
import { Providers } from './providers';
import './globals.css';

// Page titles are set by the pages themselves (<title> in PageHeader/AuthTitle, hoisted
// by React), so they follow the user's language.
export const metadata: Metadata = {
  applicationName: 'NEXUS',
  description: 'Plan, write, and talk — in one place.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0e12' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const nonce = headerList.get('x-nonce') ?? undefined;
  const localeCookie = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(localeCookie)
    ? localeCookie
    : negotiateLocale(headerList.get('accept-language'));
  const theme = cookieStore.get(THEME_COOKIE)?.value;
  return (
    <html
      lang={locale}
      data-theme={theme === 'dark' || theme === 'light' ? theme : undefined}
      suppressHydrationWarning
    >
      <head>
        {/* Static, nonce-protected boot script: sets the theme before first paint. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <Providers locale={locale} theme={theme}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
