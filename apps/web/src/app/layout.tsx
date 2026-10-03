import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';
import { LOCALE_COOKIE, resolveLocale } from '@/lib/i18n';
import { THEME_BOOTSTRAP_SCRIPT } from '@/lib/theme/theme';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'NEXUS', template: '%s · NEXUS' },
  description: 'Plan, document and discuss work in one place.',
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f0f14' },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [h, c] = await Promise.all([headers(), cookies()]);
  const nonce = h.get('x-nonce') ?? undefined;
  const locale = resolveLocale([c.get(LOCALE_COOKIE)?.value, h.get('accept-language')]);
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body>
        <Providers locale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
