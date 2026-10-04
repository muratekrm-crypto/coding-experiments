'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/misc';
import { ApiError, http } from '@/lib/api/client';
import { usePostAuthRedirect } from '@/lib/auth/use-post-auth-redirect';
import { oauthStartUrl } from '@/lib/auth/oauth';
import { useDocumentTitle } from '@/lib/hooks/use-document-title';
import { useI18n } from '@/lib/i18n/provider';
import { safeNext } from '@/lib/utils/navigation';

export function LoginForm() {
  const { t, locale, timeZone } = useI18n();
  useDocumentTitle(t('auth.signIn'));
  const params = useSearchParams();
  const redirect = usePostAuthRedirect();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [magicSent, setMagicSent] = useState(false);
  const providers = useQuery({
    queryKey: ['oauth-providers'],
    queryFn: () =>
      http.get<{ providers: Array<{ id: string; name: string }> }>('/api/v1/auth/oauth/providers'),
    staleTime: Infinity,
  });

  const login = useMutation({
    mutationFn: () => http.post('/api/v1/auth/login', { email, password, rememberMe }),
    onSuccess: () => redirect(),
  });
  const magic = useMutation({
    mutationFn: () => http.post('/api/v1/auth/magic-link', { email }),
    onSuccess: () => setMagicSent(true),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate();
  };

  const reason = params.get('reason');
  const error = params.get('error');
  const loginError = login.error instanceof ApiError ? login.error : null;
  const next = params.get('next');

  return (
    <AuthCard
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link
            className="font-medium text-accent hover:underline"
            href={next ? `/register?next=${encodeURIComponent(safeNext(next))}` : '/register'}
          >
            {t('auth.signUp')}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {reason === 'expired' ? <FormError message={t('auth.sessionExpired')} /> : null}
        {error === 'oauth_failed' ? <FormError message={t('auth.oauthFailed')} /> : null}
        <FormError
          message={loginError && loginError.code !== 'validation_error' ? loginError.message : null}
        />
        <Field label={t('auth.email')} required error={loginError?.fieldErrors().email}>
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </Field>
        <Field label={t('auth.password')} required>
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={rememberMe} onCheckedChange={setRememberMe} />
            {t('auth.rememberMe')}
          </label>
          <Link href="/forgot-password" className="text-sm text-accent hover:underline">
            {t('auth.forgotPassword')}
          </Link>
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={login.isPending}
          className="w-full justify-center"
        >
          {login.isPending ? t('auth.signingIn') : t('auth.signIn')}
        </Button>
        <Button
          variant="ghost"
          size="md"
          className="w-full justify-center"
          disabled={!email || magic.isPending}
          onClick={() => magic.mutate()}
        >
          {t('auth.magicLink')}
        </Button>
        {magicSent ? (
          <p role="status" className="text-center text-sm text-success">
            {t('auth.magicLinkSent')}
          </p>
        ) : null}
        {providers.data?.providers.length ? (
          <div className="flex flex-col gap-2">
            <p className="text-center text-xs uppercase tracking-wide text-fg-subtle">
              {t('auth.orContinueWith')}
            </p>
            {providers.data.providers.map((p) => (
              <a
                key={p.id}
                href={oauthStartUrl(p.id, safeNext(next, '/'), locale, timeZone)}
                className="inline-flex h-9 items-center justify-center rounded-md border border-border text-sm font-medium hover:bg-surface-hover"
              >
                {t('auth.continueWith', { provider: p.name })}
              </a>
            ))}
          </div>
        ) : null}
      </form>
    </AuthCard>
  );
}
