'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useMe } from '@/lib/api/hooks/session';

/** Sends visitors who already have a session away from the sign-in pages. */
export function useRedirectIfSignedIn(target: string): void {
  const router = useRouter();
  const me = useMe();
  useEffect(() => {
    if (me.data) router.replace(target);
  }, [me.data, router, target]);
}
