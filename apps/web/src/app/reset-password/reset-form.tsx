'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, http } from '@/lib/api/client';
import { useDocumentTitle } from '@/lib/hooks/use-document-title';
import { useT } from '@/lib/i18n/provider';

export function ResetForm() {
  const t = useT();
  useDocumentTitle(t('auth.resetPassword'));
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const reset = useMutation({
    mutationFn: () => http.post('/api/v1/auth/password/reset', { token, password }),
  });
  const err = reset.error instanceof ApiError ? reset.error : null;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    reset.mutate();
  };
  return (
    <AuthCard title={t('auth.resetTitle')}>
      {reset.isSuccess ? (
        <div className="flex flex-col gap-4">
          <p role="status" className="text-sm text-success">
            {t('auth.resetDone')}
          </p>
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-md bg-accent text-sm font-medium text-accent-fg"
          >
            {t('auth.signIn')}
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {!token ? <FormError message={t('auth.invalidLink')} /> : null}
          <FormError
            message={
              err && err.code !== 'validation_error'
                ? err.status === 410
                  ? t('auth.invalidLink')
                  : err.message
                : null
            }
          />
          <Field
            label={t('auth.newPassword')}
            required
            description={t('auth.passwordHint')}
            error={err?.fieldErrors().password}
          >
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={reset.isPending}
            disabled={!token}
            className="w-full justify-center"
          >
            {t('auth.resetPassword')}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
