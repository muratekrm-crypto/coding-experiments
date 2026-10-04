'use client';

import Link from 'next/link';
import { useT } from '@/lib/i18n/provider';

export default function NotFound() {
  const t = useT();
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center"
    >
      <p className="text-sm font-semibold text-accent">404</p>
      <h1 className="text-2xl font-semibold">{t('common.pageNotFound')}</h1>
      <p className="max-w-sm text-sm text-fg-muted">{t('common.notFoundBody')}</p>
      <Link
        href="/"
        className="mt-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg"
      >
        {t('common.goHome')}
      </Link>
    </main>
  );
}
