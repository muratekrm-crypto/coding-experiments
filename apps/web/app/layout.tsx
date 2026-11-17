import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Header } from '@/components/Header';
import { I18nProvider } from '@/lib/i18n';
import './globals.css';

export const metadata: Metadata = {
  title: 'İstanbul AVM Haritaları',
  description: 'İstanbul alışveriş merkezleri için kat kat, doğrulanmış iç mekân haritaları. Prototip yalnızca kurgusal Demo AVM üzerinde çalışır.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#12324a',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" dir="ltr">
      <body>
        <I18nProvider>
          <a className="skip-link" href="#main">İçeriğe geç / Skip to content</a>
          <Header />
          <main id="main">{children}</main>
        </I18nProvider>
      </body>
    </html>
  );
}
