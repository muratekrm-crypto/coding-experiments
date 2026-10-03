'use client';

import { Suspense } from 'react';
import { TokenAction } from '@/components/auth/token-action';
import { http } from '@/lib/api/client';
import { usePostAuthRedirect } from '@/lib/auth/use-post-auth-redirect';
import { useT } from '@/lib/i18n/provider';

function MagicLink() {
  const t = useT();
  const redirect = usePostAuthRedirect();
  return (
    <TokenAction
      title={t('auth.loginTitle')}
      pendingText={t('auth.magicLinkSigningIn')}
      action={async (token) => {
        await http.post('/api/v1/auth/magic-link/verify', { token, rememberMe: true });
        await redirect();
        return true;
      }}
      renderSuccess={() => <p className="text-sm text-fg-muted">{t('auth.magicLinkSigningIn')}</p>}
    />
  );
}

export default function MagicLinkPage() {
  return (
    <Suspense>
      <MagicLink />
    </Suspense>
  );
}
