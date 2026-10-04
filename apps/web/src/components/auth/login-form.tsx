'use client';

import { emailSchema } from '@nexus/shared/schemas';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api, ApiError } from '@/lib/api/client';
import { useLogin } from '@/lib/api/hooks/session';
import { errorMessage } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { postAuthTarget, safeNext } from '@/lib/navigation';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/controls';
import { Field, FormError, Input } from '../ui/field';
import { AuthTitle } from './auth-frame';
import { OAuthButtons } from './oauth-buttons';
import { useRedirectIfSignedIn } from './use-redirect-if-signed-in';

export function LoginForm() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  useRedirectIfSignedIn(next ?? '/');
  const login = useLogin();
  const [mode, setMode] = useState<'password' | 'magic'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [emailError, setEmailError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(
    params.get('error') === 'oauth' ? t('auth.oauthFailed') : null,
  );
  const [magicSent, setMagicSent] = useState(false);
  const [sending, setSending] = useState(false);

  const validEmail = () => {
    const ok = emailSchema.safeParse(email).success;
    setEmailError(ok ? undefined : t('auth.invalidEmail'));
    return ok;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validEmail()) return;
    if (mode === 'magic') {
      setSending(true);
      try {
        await api.post('/auth/magic-link', { email });
        setMagicSent(true);
      } catch (err) {
        setFormError(errorMessage(err, t));
      } finally {
        setSending(false);
      }
      return;
    }
    try {
      const result = await login.mutateAsync({ email, password, rememberMe });
      router.replace(postAuthTarget(next, result.defaultOrgSlug));
    } catch (err) {
      setFormError(
        err instanceof ApiError && err.code === 'INVALID_CREDENTIALS'
          ? t('auth.invalidCredentials')
          : errorMessage(err, t),
      );
    }
  };

  if (magicSent) {
    return (
      <div role="status">
        <AuthTitle description={t('auth.magicLinkSent')}>{t('auth.checkEmail')}</AuthTitle>
        <Button variant="link" onClick={() => setMagicSent(false)}>
          {t('common.back')}
        </Button>
      </div>
    );
  }

  return (
    <>
      <AuthTitle>{t('auth.loginTitle')}</AuthTitle>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        <Field label={t('auth.email')} error={emailError} required>
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => email && validEmail()}
            />
          )}
        </Field>
        {mode === 'password' ? (
          <>
            <Field label={t('auth.password')} required>
              {(p) => (
                <Input
                  {...p}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              )}
            </Field>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-muted">
                <Checkbox checked={rememberMe} onCheckedChange={(v) => setRememberMe(v === true)} />
                {t('auth.rememberMe')}
              </label>
              <Link href="/forgot-password" className="text-sm text-accent hover:underline">
                {t('auth.forgotPassword')}
              </Link>
            </div>
          </>
        ) : null}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="justify-center"
          loading={login.isPending || sending}
          disabled={mode === 'password' && password.length === 0}
        >
          {mode === 'password'
            ? login.isPending
              ? t('auth.loggingIn')
              : t('auth.login')
            : t('auth.magicLink')}
        </Button>
        <Button
          variant="ghost"
          className="justify-center"
          onClick={() => {
            setMode(mode === 'password' ? 'magic' : 'password');
            setFormError(null);
          }}
        >
          {mode === 'password' ? t('auth.magicLink') : t('auth.usePassword')}
        </Button>
      </form>
      <OAuthButtons returnTo={next} />
      <p className="mt-6 text-center text-sm text-muted">
        {t('auth.noAccount')}{' '}
        <Link
          href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-medium text-accent hover:underline"
        >
          {t('auth.register')}
        </Link>
      </p>
    </>
  );
}
