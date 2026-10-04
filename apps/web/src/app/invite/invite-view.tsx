'use client';

import type { InvitationPreview } from '@nexus/shared/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/field';
import { PageSpinner } from '@/components/ui/spinner';
import { ApiError, http } from '@/lib/api/client';
import { meQueryKey, useAuth } from '@/lib/auth/auth-provider';
import { useDocumentTitle } from '@/lib/hooks/use-document-title';
import { useI18n } from '@/lib/i18n/provider';
import { rememberOrg } from '@/lib/utils/navigation';

export function InviteView() {
  const { t, formatDate } = useI18n();
  useDocumentTitle(t('settings.invitations'));
  const token = useSearchParams().get('token') ?? '';
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  // Once accepted, the token is consumed: never re-request the preview (it would answer 410).
  const [accepted, setAccepted] = useState(false);
  const preview = useQuery({
    queryKey: ['invite-preview', token, user?.id ?? null],
    queryFn: () => http.post<{ data: InvitationPreview }>('/api/v1/invitations/preview', { token }),
    enabled: token.length > 0 && !isLoading && !accepted,
    staleTime: Infinity,
    retry: false,
  });
  const accept = useMutation({
    mutationFn: () =>
      http.post<{ data: { slug: string } }>('/api/v1/invitations/accept', { token }),
    onSuccess: async (res) => {
      setAccepted(true);
      await queryClient.invalidateQueries({ queryKey: meQueryKey });
      rememberOrg(res.data.slug);
      router.replace(`/${res.data.slug}`);
    },
  });

  if (!token)
    return (
      <AuthCard title={t('settings.invitations')}>
        <FormError message={t('auth.invalidLink')} />
      </AuthCard>
    );
  if (preview.isLoading || isLoading)
    return (
      <AuthCard title={t('settings.invitations')}>
        <PageSpinner />
      </AuthCard>
    );
  if (preview.error) {
    return (
      <AuthCard title={t('settings.invitations')}>
        <FormError
          message={
            preview.error instanceof ApiError && preview.error.status !== 410
              ? preview.error.message
              : t('auth.invalidLink')
          }
        />
      </AuthCard>
    );
  }
  const inv = preview.data!.data;
  const next = encodeURIComponent(`/invite?token=${token}`);
  return (
    <AuthCard
      title={`${inv.organization.icon ?? ''} ${inv.organization.name}`.trim()}
      subtitle={
        inv.invitedByName ? t('settings.invitedBy', { name: inv.invitedByName }) : undefined
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p>
          <strong>{inv.email}</strong> · {t(`settings.roles.${inv.role}`)}
        </p>
        <p className="text-fg-muted">
          {t('settings.expires', { when: formatDate(inv.expiresAt) })}
        </p>
        <FormError message={accept.error instanceof ApiError ? accept.error.message : null} />
        {!user ? (
          <div className="flex flex-col gap-2">
            <Link
              href={`/register?next=${next}&email=${encodeURIComponent(inv.email)}`}
              className="inline-flex h-10 items-center justify-center rounded-md bg-accent font-medium text-accent-fg"
            >
              {t('auth.signUp')}
            </Link>
            <Link
              href={`/login?next=${next}`}
              className="inline-flex h-10 items-center justify-center rounded-md border border-border font-medium"
            >
              {t('auth.signIn')}
            </Link>
          </div>
        ) : inv.emailMatches === false ? (
          <div className="flex flex-col gap-2">
            <FormError
              message={t('settings.inviteWrongAccount', { email: inv.email, current: user.email })}
            />
            <Button variant="secondary" onClick={() => void logout()}>
              {t('auth.signOut')}
            </Button>
          </div>
        ) : (
          <Button
            variant="primary"
            size="lg"
            className="justify-center"
            loading={accept.isPending}
            onClick={() => accept.mutate()}
          >
            {t('auth.continue')}
          </Button>
        )}
      </div>
    </AuthCard>
  );
}
