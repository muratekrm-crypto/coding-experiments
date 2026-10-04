'use client';

import { LIMITS } from '@nexus/shared';
import type { AuthResult } from '@nexus/shared/schemas';
import { emailSchema } from '@nexus/shared/schemas';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, apiRequest } from '@/lib/api/client';
import { qk } from '@/lib/api/keys';
import { errorMessage } from '@/lib/errors';
import { useT } from '@/lib/i18n';
import { postAuthTarget } from '@/lib/navigation';
import { Button } from '../ui/button';
import { Field, FormError, Input } from '../ui/field';
import { Spinner } from '../ui/misc';
import { AuthTitle } from './auth-frame';

/** Runs a one-shot token action once on mount (guarded against StrictMode double effects). */
function useTokenAction<T>(action: (token: string) => Promise<T>) {
  const params = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<{
    status: 'pending' | 'done' | 'error';
    result?: T;
    error?: unknown;
  }>(token ? { status: 'pending' } : { status: 'error' });
  const started = useRef(false);
  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    action(token).then(
      (result) => setState({ status: 'done', result }),
      (error: unknown) => setState({ status: 'error', error }),
    );
  }, [token, action]);
  return state;
}

export function ForgotPasswordForm() {
  const t = useT();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailSchema.safeParse(email).success) {
      setError(t('auth.invalidEmail'));
      return;
    }
    setPending(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      setFormError(errorMessage(err, t));
    } finally {
      setPending(false);
    }
  };
  if (sent) {
    return (
      <div role="status">
        <AuthTitle description={t('auth.resetLinkSent')}>{t('auth.checkEmail')}</AuthTitle>
        <Link href="/login" className="text-sm font-medium text-accent hover:underline">
          {t('auth.backToLogin')}
        </Link>
      </div>
    );
  }
  return (
    <>
      <AuthTitle description={t('auth.forgotDescription')}>{t('auth.forgotTitle')}</AuthTitle>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        <Field label={t('auth.email')} error={error} required>
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
          {t('auth.sendResetLink')}
        </Button>
        <Link href="/login" className="text-center text-sm text-accent hover:underline">
          {t('auth.backToLogin')}
        </Link>
      </form>
    </>
  );
}

export function ResetPasswordForm() {
  const t = useT();
  const params = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  if (!token) return <InvalidLink />;
  if (done) {
    return (
      <div role="status">
        <AuthTitle description={t('auth.passwordResetDone')}>{t('auth.resetTitle')}</AuthTitle>
        <Button asChild variant="primary" size="lg" className="w-full justify-center">
          <Link href="/login">{t('auth.login')}</Link>
        </Button>
      </div>
    );
  }
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (password.length < LIMITS.passwordMin)
      next.password = t('auth.passwordTooShort', { min: LIMITS.passwordMin });
    if (confirm !== password) next.confirm = t('auth.passwordsDoNotMatch');
    setErrors(next);
    if (Object.keys(next).length) return;
    setPending(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token, password },
        noRefresh: true,
      });
      setDone(true);
    } catch (err) {
      setFormError(errorMessage(err, t));
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <AuthTitle>{t('auth.resetTitle')}</AuthTitle>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        <Field
          label={t('auth.newPassword')}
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
            />
          )}
        </Field>
        <Field label={t('auth.confirmPassword')} error={errors.confirm} required>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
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
          {t('auth.resetPassword')}
        </Button>
      </form>
    </>
  );
}

function InvalidLink({ message }: { message?: string }) {
  const t = useT();
  return (
    <div role="alert">
      <AuthTitle description={message ?? t('auth.linkInvalid')}>
        {t('auth.linkInvalidTitle')}
      </AuthTitle>
      <Link href="/login" className="text-sm font-medium text-accent hover:underline">
        {t('auth.backToLogin')}
      </Link>
    </div>
  );
}

function Pending({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6" role="status">
      <Spinner className="h-6 w-6 text-muted" />
      <p className="text-sm text-muted">{title}</p>
    </div>
  );
}

const verify = (token: string) =>
  apiRequest<void>('/auth/verify-email', { method: 'POST', body: { token }, noRefresh: true });
const confirmEmailChange = (token: string) =>
  apiRequest<void>('/auth/confirm-email-change', {
    method: 'POST',
    body: { token },
    noRefresh: true,
  });

export function VerifyEmail() {
  const t = useT();
  const state = useTokenAction(verify);
  if (state.status === 'pending') return <Pending title={t('auth.verifying')} />;
  if (state.status === 'error') return <InvalidLink message={t('auth.verifyFailed')} />;
  return (
    <div role="status">
      <AuthTitle description={t('auth.verifySuccess')}>{t('auth.verifyTitle')}</AuthTitle>
      <Button asChild variant="primary" size="lg" className="w-full justify-center">
        <Link href="/">{t('common.next')}</Link>
      </Button>
    </div>
  );
}

export function ConfirmEmailChange() {
  const t = useT();
  const state = useTokenAction(confirmEmailChange);
  if (state.status === 'pending') return <Pending title={t('auth.verifying')} />;
  if (state.status === 'error') return <InvalidLink />;
  return (
    <div role="status">
      <AuthTitle description={t('auth.emailChanged')}>{t('settings.changeEmail')}</AuthTitle>
      <Button asChild variant="primary" size="lg" className="w-full justify-center">
        <Link href="/">{t('common.next')}</Link>
      </Button>
    </div>
  );
}

const consumeMagicLink = (token: string) =>
  apiRequest<AuthResult>('/auth/magic-link/consume', {
    method: 'POST',
    body: { token, rememberMe: true },
    noRefresh: true,
  });

export function MagicLinkConsume() {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const state = useTokenAction(consumeMagicLink);
  useEffect(() => {
    if (state.status === 'done' && state.result) {
      qc.clear();
      qc.setQueryData(qk.me, state.result.user);
      router.replace(postAuthTarget(null, state.result.defaultOrgSlug));
    }
  }, [state, qc, router]);
  if (state.status === 'error') return <InvalidLink />;
  return <Pending title={t('auth.magicLinkTitle')} />;
}
