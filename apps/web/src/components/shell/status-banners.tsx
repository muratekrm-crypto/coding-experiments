'use client';

import { useMutation } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { http } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useConnectionState } from '@/lib/realtime/provider';

export function VerifyEmailBanner() {
  const t = useT();
  const { user } = useAuth();
  const resend = useMutation({
    mutationFn: () => http.post('/api/v1/auth/verify-email/resend'),
    onSuccess: () => toast.success(t('auth.verificationSent')),
  });
  if (!user || user.emailVerified) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-3 border-b border-warning/30 bg-warning-soft px-4 py-1.5 text-sm text-warning"
    >
      {t('auth.verifyBanner')}
      <Button
        size="sm"
        variant="outline"
        loading={resend.isPending}
        onClick={() => resend.mutate()}
      >
        {t('auth.resendVerification')}
      </Button>
    </div>
  );
}

/** Announces connection problems (live region) without stealing focus. */
export function ConnectionIndicator() {
  const t = useT();
  const state = useConnectionState();
  const online = useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
      return () => {
        window.removeEventListener('online', cb);
        window.removeEventListener('offline', cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
  const message = !online
    ? t('common.offline')
    : state === 'reconnecting'
      ? t('common.reconnecting')
      : null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-1/2 z-40 -translate-x-1/2"
    >
      {message ? (
        <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-fg-muted shadow-card">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          {message}
        </div>
      ) : null}
    </div>
  );
}
