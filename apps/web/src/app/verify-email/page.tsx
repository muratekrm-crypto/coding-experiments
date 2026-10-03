'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { TokenAction } from '@/components/auth/token-action';
import { http } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';

function VerifyEmail() {
  const t = useT();
  return (
    <TokenAction
      title={t('auth.verifyTitle')}
      pendingText={t('auth.verifying')}
      action={(token) => http.post('/api/v1/auth/verify-email', { token })}
      renderSuccess={() => (
        <div className="flex flex-col gap-4">
          <p role="status" className="text-sm text-success">
            {t('auth.verified')}
          </p>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-md bg-accent text-sm font-medium text-accent-fg"
          >
            {t('auth.goToApp')}
          </Link>
        </div>
      )}
    />
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}
