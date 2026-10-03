'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, http } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';

export default function ForgotPasswordPage() {
  const t = useT();
  const [email, setEmail] = useState('');
  const send = useMutation({
    mutationFn: () => http.post('/api/v1/auth/password/forgot', { email }),
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate();
  };
  return (
    <AuthCard
      title={t('auth.forgotTitle')}
      subtitle={t('auth.forgotSubtitle')}
      footer={
        <Link href="/login" className="text-accent hover:underline">
          {t('common.back')}
        </Link>
      }
    >
      {send.isSuccess ? (
        <p role="status" className="text-sm text-success">
          {t('auth.resetSent')}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <FormError message={send.error instanceof ApiError ? send.error.message : null} />
          <Field label={t('auth.email')} required>
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={send.isPending}
            className="w-full justify-center"
          >
            {t('auth.sendResetLink')}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
