'use client';

import type { Invitation } from '@nexus/shared/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { InviteDialog } from '@/components/settings/invite-dialog';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { useI18n } from '@/lib/i18n/provider';
import { orgKeys, useOrg } from '@/lib/org/org-provider';

export default function InvitationsPage() {
  const { t, formatRelative } = useI18n();
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const orgId = org.organizationId;
  const [inviteOpen, setInviteOpen] = useState(false);
  useEffect(() => {
    document.title = `${t('settings.invitations')} · ${org.name}`;
  }, [t, org.name]);
  const invitations = useQuery({
    queryKey: orgKeys.invitations(orgId),
    queryFn: () =>
      http.get<{ data: Invitation[] }>(orgPath(orgId, 'invitations')).then((r) => r.data),
    retry: false,
  });
  const onError = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('common.unknownError'));
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: orgKeys.invitations(orgId) });
  const resend = useMutation({
    mutationFn: (id: string) => http.post(orgPath(orgId, 'invitations', id, 'resend')),
    onSuccess: refresh,
    onError,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => http.delete(orgPath(orgId, 'invitations', id)),
    onSuccess: refresh,
    onError,
  });

  if (invitations.error instanceof ApiError && invitations.error.status === 403) {
    return <EmptyState title={t('common.forbiddenTitle')} body={t('common.forbiddenBody')} />;
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{t('settings.invitations')}</h1>
        <Button variant="primary" onClick={() => setInviteOpen(true)}>
          {t('settings.inviteMember')}
        </Button>
      </div>
      {invitations.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (invitations.data ?? []).length === 0 ? (
        <EmptyState title={t('common.emptyList')} />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
          {invitations.data!.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{inv.email}</p>
                <p className="text-xs text-fg-muted">
                  {t(`settings.roles.${inv.role}`)}
                  {inv.invitedBy
                    ? ` · ${t('settings.invitedBy', { name: inv.invitedBy.name })}`
                    : ''}{' '}
                  · {t('settings.expires', { when: formatRelative(inv.expiresAt) })}
                </p>
              </div>
              <Badge tone={inv.status === 'expired' ? 'danger' : 'warning'}>
                {inv.status === 'expired' ? t('settings.expired') : t('settings.pending')}
              </Badge>
              <Button
                size="sm"
                variant="ghost"
                loading={resend.isPending && resend.variables === inv.id}
                onClick={() => resend.mutate(inv.id)}
              >
                {t('settings.resend')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-danger"
                loading={revoke.isPending && revoke.variables === inv.id}
                onClick={() => revoke.mutate(inv.id)}
              >
                {t('settings.revoke')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </>
  );
}
