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
import { usePostAuthRedirect } from '@/lib/auth/use-post-auth-redirect';
import { useDocumentTitle } from '@/lib/hooks/use-document-title';
import { useI18n } from '@/lib/i18n/provider';
import { safeNext } from '@/lib/utils/navigation';

export function RegisterForm() {
  const { t, locale, timeZone } = useI18n();
  useDocumentTitle(t('auth.signUp'));
  const params = useSearchParams();
  const redirect = usePostAuthRedirect();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const register = useMutation({
    mutationFn: () =>
      http.post('/api/v1/auth/register', { name, email, password, locale, timezone: timeZone }),
    onSuccess: () => redirect(),
  });
  const err = register.error instanceof ApiError ? register.error : null;
  const fields = err?.fieldErrors() ?? {};
  const next = params.get('next');

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    register.mutate();
  };

  return (
    <AuthCard
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link
            className="font-medium text-accent hover:underline"
            href={next ? `/login?next=${encodeURIComponent(safeNext(next))}` : '/login'}
          >
            {t('auth.signIn')}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError
          message={
            err && err.code !== 'validation_error'
              ? err.message
              : err && !Object.keys(fields).length
                ? err.message
                : null
          }
        />
        <Field label={t('auth.name')} required error={fields.name}>
          <Input
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
            maxLength={120}
          />
        </Field>
        <Field label={t('auth.email')} required error={fields.email}>
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field
          label={t('auth.password')}
          required
          description={t('auth.passwordHint')}
          error={fields.password}
        >
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={10}
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={register.isPending}
          className="w-full justify-center"
        >
          {register.isPending ? t('auth.signingUp') : t('auth.signUp')}
        </Button>
      </form>
    </AuthCard>
  );
}
