'use client';

import { canLeadTeam } from '@nexus/shared/authz';
import { TEAM_ROLES, type TeamRole } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogIn, LogOut, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, FormError } from '@/components/ui/field';
import { Badge, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { dataKeys, useMembers } from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { adminKeys, useTeamMembers } from '../queries';
import { errorMessage, formErrors, nativeSelectClass } from '../shared';
import { teamContext } from './team-context';

type Team = teamsContract.Team;
type TeamMember = teamsContract.TeamMember;

export function TeamMembers({ team }: { team: Team }) {
  const t = useT();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const orgId = org.organizationId;
  const ctx = teamContext(team);
  const canManage = can('administer', { kind: 'team', team: ctx });
  const canJoin = can('join', { kind: 'team', team: ctx });
  // Would the user still see the team's issues after leaving (public team, org admin)?
  const keepsAccess = can('read', { kind: 'team', team: { ...ctx, teamRole: null } });
  const members = useTeamMembers(team.id);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const rows = members.data?.pages.flatMap((p) => p.data) ?? [];

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: adminKeys.teamMembers(orgId, team.id) });
    await queryClient.invalidateQueries({ queryKey: dataKeys.teams(orgId) });
  };

  const changeRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: TeamRole }) =>
      http.patch(orgPath(orgId, 'teams', team.id, 'members', userId), { role }),
    onSuccess: async () => {
      toast.success(t('settings.saved'));
      await refresh();
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      userId === user?.id
        ? http.post(orgPath(orgId, 'teams', team.id, 'leave'))
        : http.delete(orgPath(orgId, 'teams', team.id, 'members', userId)),
    onSuccess: async (_d, userId) => {
      setRemoving(null);
      toast.success(userId === user?.id ? t('admin.members.left') : t('admin.members.removed'));
      await refresh();
    },
  });
  const join = useMutation({
    mutationFn: () => http.post(orgPath(orgId, 'teams', team.id, 'join')),
    onSuccess: async () => {
      toast.success(t('admin.members.joined'));
      await refresh();
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{t('admin.members.title')}</h2>
        {team.myRole === null && canJoin ? (
          <Button
            variant="secondary"
            loading={join.isPending}
            leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
            onClick={() => join.mutate()}
          >
            {t('admin.members.join')}
          </Button>
        ) : null}
        {team.myRole !== null && !team.archivedAt ? (
          <Button
            variant="ghost"
            leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setRemoving(rows.find((m) => m.userId === user?.id) ?? null)}
            disabled={!rows.some((m) => m.userId === user?.id)}
          >
            {t('admin.members.leave')}
          </Button>
        ) : null}
      </div>
      {canManage ? <AddMemberForm team={team} existing={rows} onAdded={refresh} /> : null}
      {members.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : members.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(members.error, t)}
        </p>
      ) : (
        <ul
          aria-label={t('admin.members.title')}
          className="divide-y divide-border rounded-xl border border-border bg-surface"
        >
          {rows.map((m) => {
            const isSelf = m.userId === user?.id;
            return (
              <li key={m.userId} className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
                <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={28} decorative />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {m.name}{' '}
                    {isSelf ? <span className="text-fg-subtle">({t('common.you')})</span> : null}
                  </p>
                  <p className="text-xs text-fg-muted">{t(`settings.roles.${m.orgRole}`)}</p>
                </div>
                {canManage ? (
                  <select
                    aria-label={t('admin.members.teamRoleFor', { name: m.name })}
                    className={`${nativeSelectClass} w-32`}
                    value={m.role}
                    disabled={changeRole.isPending}
                    onChange={(e) =>
                      changeRole.mutate({ userId: m.userId, role: e.target.value as TeamRole })
                    }
                  >
                    {TEAM_ROLES.map((r) => (
                      <option key={r} value={r} disabled={r === 'lead' && !canLeadTeam(m.orgRole)}>
                        {t(`admin.teams.roles.${r}`)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Badge tone={m.role === 'lead' ? 'accent' : 'neutral'}>
                    {t(`admin.teams.roles.${m.role}`)}
                  </Badge>
                )}
                {canManage && !isSelf ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger"
                    aria-label={t('admin.members.removeNamed', { name: m.name })}
                    onClick={() => setRemoving(m)}
                  >
                    {t('admin.members.remove')}
                  </Button>
                ) : null}
              </li>
            );
          })}
          {rows.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-fg-muted">
              {t('admin.members.empty')}
            </li>
          ) : null}
        </ul>
      )}
      {members.hasNextPage ? (
        <Button
          variant="secondary"
          className="w-fit"
          loading={members.isFetchingNextPage}
          onClick={() => void members.fetchNextPage()}
        >
          {t('admin.common.loadMore')}
        </Button>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => {
          if (!o) {
            setRemoving(null);
            remove.reset();
          }
        }}
        title={
          removing?.userId === user?.id
            ? t('admin.members.leaveTitle', { team: team.name })
            : t('admin.members.removeTitle', { name: removing?.name ?? '', team: team.name })
        }
        body={
          removing?.userId !== user?.id
            ? t('admin.members.removeBody')
            : keepsAccess
              ? t('admin.members.leaveBody')
              : team.visibility === 'private'
                ? t('admin.members.leaveBodyPrivate')
                : t('admin.members.leaveBodyLoseAccess')
        }
        confirmLabel={
          removing?.userId === user?.id ? t('admin.members.leave') : t('admin.members.remove')
        }
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.userId)}
      >
        <FormError message={remove.error ? errorMessage(remove.error, t) : null} />
      </ConfirmDialog>
    </div>
  );
}

function AddMemberForm({
  team,
  existing,
  onAdded,
}: {
  team: Team;
  existing: TeamMember[];
  onAdded: () => Promise<void>;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgMembers = useMembers();
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<TeamRole>('member');
  const inTeam = new Set(existing.map((m) => m.userId));
  const candidates = (orgMembers.data ?? []).filter((m) => !inTeam.has(m.userId));
  const selected = candidates.find((m) => m.userId === userId);
  const add = useMutation({
    mutationFn: () =>
      http.post(orgPath(org.organizationId, 'teams', team.id, 'members'), { userId, role }),
    onSuccess: async () => {
      toast.success(t('admin.members.added', { name: selected?.name ?? '' }));
      setUserId('');
      setRole('member');
      await onAdded();
    },
  });
  const { fields, form } = formErrors(add.error, t);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (userId) add.mutate();
  };
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3 sm:flex-row sm:items-end sm:p-4"
      aria-label={t('admin.members.add')}
      noValidate
    >
      <Field label={t('admin.members.person')} error={fields.userId} className="min-w-0 flex-1">
        <select
          className={nativeSelectClass}
          value={userId}
          onChange={(e) => {
            setUserId(e.target.value);
            const m = candidates.find((c) => c.userId === e.target.value);
            if (m && !canLeadTeam(m.role)) setRole('member');
          }}
        >
          <option value="">{t('admin.members.choosePerson')}</option>
          {candidates.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
              {m.email ? ` (${m.email})` : ''}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('admin.members.teamRole')} error={fields.role} className="sm:w-36">
        <select
          className={nativeSelectClass}
          value={role}
          onChange={(e) => setRole(e.target.value as TeamRole)}
        >
          {TEAM_ROLES.map((r) => (
            <option
              key={r}
              value={r}
              disabled={r === 'lead' && !!selected && !canLeadTeam(selected.role)}
            >
              {t(`admin.teams.roles.${r}`)}
            </option>
          ))}
        </select>
      </Field>
      <Button
        type="submit"
        variant="primary"
        loading={add.isPending}
        disabled={!userId}
        leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
      >
        {t('admin.members.add')}
      </Button>
      {form ? (
        <div className="sm:basis-full">
          <FormError message={form} />
        </div>
      ) : null}
    </form>
  );
}
