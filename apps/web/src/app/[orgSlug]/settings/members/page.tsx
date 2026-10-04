'use client';

import { ASSIGNABLE_ORG_ROLES, type AssignableOrgRole } from '@nexus/shared';
import type { Member } from '@nexus/shared/contracts';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useState } from 'react';
import { InviteDialog } from '@/components/settings/invite-dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { meQueryKey, useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { orgKeys, useOrg } from '@/lib/org/org-provider';

interface Page {
  data: Member[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

export default function MembersPage() {
  const { t, formatDate } = useI18n();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const orgId = org.organizationId;

  useEffect(() => {
    document.title = `${t('settings.members')} · ${org.name}`;
  }, [t, org.name]);

  const members = useInfiniteQuery({
    queryKey: [...orgKeys.members(orgId), { q: query }],
    queryFn: ({ pageParam }) =>
      http.get<Page>(orgPath(orgId, 'members'), {
        q: query || undefined,
        cursor: pageParam ?? undefined,
        limit: 50,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
  const changeRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: AssignableOrgRole }) =>
      http.patch(orgPath(orgId, 'members', userId), { role }),
    onSuccess: () => {
      toast.success(t('settings.saved'));
      void queryClient.invalidateQueries({ queryKey: orgKeys.members(orgId) });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
  });
  const remove = useMutation({
    mutationFn: (userId: string) => http.delete(orgPath(orgId, 'members', userId)),
    onSuccess: async (_d, userId) => {
      setRemoving(null);
      if (userId === user?.id) {
        await queryClient.invalidateQueries({ queryKey: meQueryKey });
        router.replace('/');
        return;
      }
      void queryClient.invalidateQueries({ queryKey: orgKeys.members(orgId) });
    },
  });

  const rows = members.data?.pages.flatMap((p) => p.data) ?? [];
  const canInvite =
    can('create', { kind: 'invitation', inviteRole: 'member', allowMemberInvites: false }) ||
    org.role === 'member';

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{t('settings.members')}</h1>
        {canInvite ? (
          <Button variant="primary" onClick={() => setInviteOpen(true)}>
            {t('settings.inviteMember')}
          </Button>
        ) : null}
      </div>
      <Input
        type="search"
        placeholder={`${t('common.search')}…`}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label={t('common.search')}
        className="max-w-sm"
      />
      {members.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <ul
          className="divide-y divide-border rounded-xl border border-border bg-surface"
          aria-label={t('settings.members')}
        >
          {rows.map((m) => {
            const isSelf = m.userId === user?.id;
            const canEdit = can('update', {
              kind: 'member',
              targetRole: m.role,
              isSelf,
              newRole: 'member',
            });
            const canRemove = can('delete', { kind: 'member', targetRole: m.role, isSelf });
            return (
              <li key={m.userId} className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
                <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={32} decorative />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {m.name}{' '}
                    {isSelf ? <span className="text-fg-subtle">({t('common.you')})</span> : null}
                  </p>
                  <p className="truncate text-xs text-fg-muted">
                    {m.email ?? ''} {m.email ? '· ' : ''}
                    {t('settings.joined', { when: formatDate(m.joinedAt) })}
                  </p>
                </div>
                {canEdit && m.role !== 'owner' ? (
                  <div className="w-36">
                    <Select
                      aria-label={`${t('settings.changeRole')}: ${m.name}`}
                      value={m.role as AssignableOrgRole}
                      onValueChange={(role) => changeRole.mutate({ userId: m.userId, role })}
                      options={ASSIGNABLE_ORG_ROLES.filter(
                        (r) => org.role === 'owner' || r !== 'admin' || m.role === 'admin',
                      ).map((r) => ({ value: r, label: t(`settings.roles.${r}`) }))}
                    />
                  </div>
                ) : (
                  <Badge tone={m.role === 'owner' ? 'accent' : 'neutral'}>
                    {t(`settings.roles.${m.role}`)}
                  </Badge>
                )}
                {canRemove ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger"
                    onClick={() => setRemoving(m)}
                  >
                    {isSelf ? t('settings.leaveOrg') : t('settings.removeMember')}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {members.hasNextPage ? (
        <Button
          variant="secondary"
          loading={members.isFetchingNextPage}
          onClick={() => void members.fetchNextPage()}
        >
          {t('common.more')}
        </Button>
      ) : null}
      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={
          removing?.userId === user?.id
            ? t('settings.leaveOrg')
            : `${t('settings.removeMember')}: ${removing?.name ?? ''}`
        }
        body={
          removing?.userId === user?.id
            ? t('settings.leaveOrgBody')
            : t('settings.removeMemberBody', { name: removing?.name ?? '' })
        }
        confirmLabel={
          removing?.userId === user?.id ? t('settings.leaveOrg') : t('settings.removeMember')
        }
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.userId)}
      >
        <FormError message={remove.error instanceof ApiError ? remove.error.message : null} />
      </ConfirmDialog>
    </>
  );
}
