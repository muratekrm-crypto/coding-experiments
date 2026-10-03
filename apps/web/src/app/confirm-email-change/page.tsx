'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { TokenAction } from '@/components/auth/token-action';
import { http } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';

function ConfirmEmailChange() {
  const t = useT();
  return (
    <TokenAction
      title={t('settings.changeEmail')}
      pendingText={t('common.loading')}
      action={(token) => http.post('/api/v1/auth/email-change/confirm', { token })}
      renderSuccess={() => (
        <div className="flex flex-col gap-4">
          <p role="status" className="text-sm text-success">
            {t('auth.emailChangeConfirmed')}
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

export default function ConfirmEmailChangePage() {
  return (
    <Suspense>
      <ConfirmEmailChange />
    </Suspense>
  );
}
