'use client';

import { LIMITS } from '@nexus/shared';
import type { AuthResult } from '@nexus/shared/schemas';
import { emailSchema } from '@nexus/shared/schemas';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { apiRequest, ApiError } from '@/lib/api/client';
import { qk } from '@/lib/api/keys';
import { errorMessage } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { postAuthTarget, safeNext } from '@/lib/navigation';
import { Button } from '../ui/button';
import { Field, FormError, Input } from '../ui/field';
import { AuthTitle } from './auth-frame';
import { OAuthButtons } from './oauth-buttons';
import { useRedirectIfSignedIn } from './use-redirect-if-signed-in';

export function RegisterForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const invitationToken = params.get('invite') ?? undefined;
  useRedirectIfSignedIn(next ?? '/');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const validate = () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = t('common.required');
    if (!emailSchema.safeParse(email).success) next.email = t('auth.invalidEmail');
    if (password.length < LIMITS.passwordMin)
      next.password = t('auth.passwordTooShort', { min: LIMITS.passwordMin });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setPending(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const result = await apiRequest<AuthResult>('/auth/register', {
        method: 'POST',
        noRefresh: true,
        body: {
          name,
          email,
          password,
          locale,
          timezone,
          ...(invitationToken ? { invitationToken } : {}),
        },
      });
      qc.clear();
      qc.setQueryData(qk.me, result.user);
      router.replace(postAuthTarget(next, result.joinedOrgSlug ?? result.defaultOrgSlug));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ALREADY_EXISTS')
        setErrors({ email: t('auth.emailTaken') });
      else if (err instanceof ApiError && err.issues.length) {
        setErrors({
          ...(err.fieldError('name') ? { name: err.fieldError('name') } : {}),
          ...(err.fieldError('email') ? { email: err.fieldError('email') } : {}),
          ...(err.fieldError('password') ? { password: err.fieldError('password') } : {}),
        });
      } else setFormError(errorMessage(err, t));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <AuthTitle>{t('auth.registerTitle')}</AuthTitle>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        <Field label={t('auth.name')} error={errors.name} required>
          {(p) => (
            <Input
              {...p}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label={t('auth.email')} error={errors.email} required>
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        <Field
          label={t('auth.password')}
          hint={t('auth.passwordHint', { min: LIMITS.passwordMin })}
          error={errors.password}
          required
        >
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={LIMITS.passwordMin}
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="justify-center"
          loading={pending}
        >
          {pending ? t('auth.registering') : t('auth.register')}
        </Button>
      </form>
      <OAuthButtons returnTo={next} />
      <p className="mt-6 text-center text-sm text-muted">
        {t('auth.haveAccount')}{' '}
        <Link
          href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-medium text-accent hover:underline"
        >
          {t('auth.login')}
        </Link>
      </p>
    </>
  );
}
