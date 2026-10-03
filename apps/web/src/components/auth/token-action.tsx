'use client';

import { useMutation } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { FormError } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { ApiError } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { AuthCard } from './auth-card';

/**
 * Consumes a one-time emailed token exactly once on mount (guarded against React strict-mode
 * double effects, which would otherwise burn the token on the first call and fail the second).
 */
export function TokenAction<T>({
  title,
  pendingText,
  action,
  renderSuccess,
}: {
  title: string;
  pendingText: string;
  action: (token: string) => Promise<T>;
  renderSuccess: (result: T) => ReactNode;
}) {
  const t = useT();
  const token = useSearchParams().get('token');
  const started = useRef(false);
  const mutation = useMutation({ mutationFn: (tok: string) => action(tok) });
  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    mutation.mutate(token);
  }, [token, mutation]);

  const err = mutation.error instanceof ApiError ? mutation.error : null;
  return (
    <AuthCard title={title}>
      {!token || err ? (
        <FormError
          message={
            !token || err?.status === 410
              ? t('auth.invalidLink')
              : (err?.message ?? t('common.unknownError'))
          }
        />
      ) : mutation.isSuccess ? (
        renderSuccess(mutation.data as T)
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
          <Spinner /> {pendingText}
        </p>
      )}
    </AuthCard>
  );
}
