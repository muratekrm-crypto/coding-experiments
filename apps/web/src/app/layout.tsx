import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { requestLocale, requestTimeZone, serverTranslator } from '@/lib/i18n/server';
import { THEME_BOOTSTRAP_SCRIPT } from '@/lib/theme/theme';
import { Providers } from './providers';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await serverTranslator();
  return {
    title: { default: 'NEXUS', template: '%s · NEXUS' },
    description: t('landing.metaDescription'),
    icons: { icon: '/icon.svg' },
  };
}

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
