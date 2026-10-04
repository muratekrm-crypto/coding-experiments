'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { useOptionalI18n } from '@/lib/i18n/provider';

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const homeLabel = useOptionalI18n()?.t('common.homeLink') ?? 'NEXUS home';
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg-subtle px-4 py-10">
      <Link href="/" className="mb-8 text-fg" aria-label={homeLabel}>
        <Logo />
      </Link>
      <main
        id="main"
        className="w-full max-w-sm rounded-xl border border-border bg-surface p-6 shadow-card"
      >
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-fg-muted">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </main>
      {footer ? <div className="mt-6 text-sm text-fg-muted">{footer}</div> : null}
    </div>
  );
}
