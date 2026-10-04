'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Spinner } from '@/components/ui/misc';
import { ApiError } from '@/lib/api/client';
import { useMe, useMyOrgs } from '@/lib/api/hooks/session';
import { useT } from '@/lib/i18n';
import { LAST_ORG_KEY } from '@/lib/preferences';

/** Entry point: signed-in users land in their last organization, others on login. */
export default function Home() {
  const t = useT();
  const router = useRouter();
  const me = useMe();
  const orgs = useMyOrgs();

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) {
      router.replace('/login');
      return;
    }
    if (!orgs.data) return;
    let last: string | null = null;
    try {
      last = localStorage.getItem(LAST_ORG_KEY);
    } catch {
      /* storage unavailable */
    }
    const target = orgs.data.find((o) => o.slug === last) ?? orgs.data[0];
    router.replace(target ? `/${target.slug}` : '/onboarding');
  }, [me.error, orgs.data, router]);

  return (
    <div className="flex h-dvh items-center justify-center text-muted">
      <Spinner className="h-6 w-6" label={t('app.loading')} />
    </div>
  );
}
