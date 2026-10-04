'use client';

import type { Invitation } from '@nexus/shared/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { InviteDialog } from '@/components/settings/invite-dialog';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { useI18n } from '@/lib/i18n/provider';
import { orgKeys, useOrg } from '@/lib/org/org-provider';

export default function InvitationsPage() {
  const { t, formatRelative } = useI18n();
  const { org, details, can } = useOrg();
  const queryClient = useQueryClient();
  const orgId = org.organizationId;
  const [inviteOpen, setInviteOpen] = useState(false);
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  /** Resend (update) and cancel (delete) follow the same rule as inviting with that role. */
  const allowed = (action: 'update' | 'delete', inv: Invitation) =>
    can(action, {
      kind: 'invitation',
      inviteRole: inv.role,
      allowMemberInvites: details?.settings.allowMemberInvites ?? false,
    });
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
    onSuccess: () => {
      setRevoking(null);
      toast.success(t('settings.invitationRevoked'));
      refresh();
    },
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
              {allowed('update', inv) ? (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={resend.isPending && resend.variables === inv.id}
                  onClick={() => resend.mutate(inv.id)}
                >
                  {t('settings.resend')}
                </Button>
              ) : null}
              {allowed('delete', inv) ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-danger"
                  aria-label={t('settings.revokeNamed', { email: inv.email })}
                  onClick={() => setRevoking(inv)}
                >
                  {t('settings.revoke')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(o) => !o && setRevoking(null)}
        title={t('settings.revokeTitle', { email: revoking?.email ?? '' })}
        body={t('settings.revokeBody')}
        confirmLabel={t('settings.revokeConfirm')}
        pending={revoke.isPending}
        onConfirm={() => revoking && revoke.mutate(revoking.id)}
      />
    </>
  );
}
