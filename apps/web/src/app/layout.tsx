import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { requestLocale, requestTimeZone } from '@/lib/i18n/server';
import { THEME_BOOTSTRAP_SCRIPT } from '@/lib/theme/theme';
import { Providers } from './providers';
import './globals.css';

/**
 * Static on purpose: async `generateMetadata` is streamed after the body, leaving pages briefly
 * without a <title>. Pages localize their title on the client (document.title).
 */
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
  const [h, locale, timeZone] = await Promise.all([headers(), requestLocale(), requestTimeZone()]);
  const nonce = h.get('x-nonce') ?? undefined;
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body>
        <Providers locale={locale} timeZone={timeZone}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
