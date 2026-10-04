'use client';

import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { PageSpinner } from '@/components/ui/spinner';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { MembershipSync } from '@/lib/org/membership-sync';
import { OrgProvider } from '@/lib/org/org-provider';
import { rememberOrg } from '@/lib/utils/navigation';

/** Resolves the org from the URL slug against the user's memberships (non-members see "not found"). */
export function OrgGate({ slug, children }: { slug: string; children: ReactNode }) {
  const t = useT();
  const { memberships, isLoading, user } = useAuth();
  const membership = memberships.find((m) => m.slug === slug.toLowerCase());
  useEffect(() => {
    if (membership) rememberOrg(membership.slug);
  }, [membership]);
  if (isLoading || !user) return <PageSpinner />;
  if (!membership) {
    return (
      <>
        <MembershipSync userId={user.id} />
        <main
          id="main"
          className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center"
        >
          <h1 className="text-2xl font-semibold">{t('common.notFoundTitle')}</h1>
          <p className="max-w-sm text-sm text-fg-muted">{t('common.notFoundBody')}</p>
          <Link
            href="/"
            className="mt-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg"
          >
            {t('auth.goToApp')}
          </Link>
        </main>
      </>
    );
  }
  return (
    <OrgProvider membership={membership}>
      <MembershipSync userId={user.id} />
      <AppShell>{children}</AppShell>
    </OrgProvider>
  );
}
