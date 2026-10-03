'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { PageSpinner } from '@/components/ui/spinner';
import { useAuth } from '@/lib/auth/auth-provider';
import { lastOrg } from '@/lib/utils/navigation';

export function HomeRedirect() {
  const { user, memberships, isLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (isLoading) return;
    if (!user) return router.replace('/login');
    const remembered = lastOrg();
    const target = memberships.find((m) => m.slug === remembered) ?? memberships[0];
    router.replace(target ? `/${target.slug}` : '/onboarding');
  }, [isLoading, user, memberships, router]);
  return <PageSpinner />;
}
