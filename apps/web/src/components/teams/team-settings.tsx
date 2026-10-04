'use client';

import type { LabelDto, TeamDto, TeamMemberDto, WorkflowStateDto } from '@nexus/shared/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { useLabels, useMembers, useTeams, useWorkflow } from '@/lib/api/hooks/org';
import { qk } from '@/lib/api/keys';
import { errorMessage, toastError } from '@/lib/errors';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useOrgContext, useOrgPath, useOrgSlug } from '@/lib/org-context';
import { StatusIcon } from '../issues/atoms';
import { PageHeader } from '../shell/page-header';
import { Avatar } from '../ui/avatar';
import { Button, IconButton } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { Field, FormError, Input, Textarea } from '../ui/field';
import { EmptyState, Skeleton } from '../ui/misc';
import { Picker } from '../ui/picker';

const STATE_TYPES = ['BACKLOG', 'UNSTARTED', 'STARTED', 'COMPLETED', 'CANCELED'] as const;

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {description ? <p className="mt-0.5 text-xs text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function General({ team, canEdit }: { team: TeamDto; canEdit: boolean }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const router = useRouter();
  const orgPath = useOrgPath();
  const qc = useQueryClient();
  const [name, setName] = useState(team.name);
  const [key, setKey] = useState(team.key);
  const [description, setDescription] = useState(team.description ?? '');
  const [color, setColor] = useState(team.color);
  const [visibility, setVisibility] = useState(team.visibility);
  const save = useMutation({
    mutationFn: () =>
      api.patch<TeamDto>(`/orgs/${org}/teams/${team.id}`, {
        name,
        key,
        description: description || null,
        color,
        visibility,
      }),
    onSuccess: async (updated) => {
      await qc.invalidateQueries({ queryKey: qk.teams(org) });
      toast.success(t('common.saved'));
      if (updated.key !== team.key) router.replace(orgPath(`/team/${updated.key}/settings`));
    },
  });
  return (
    <Section title={t('settings.general')}>
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <FormError message={save.error ? errorMessage(save.error, t) : null} />
        <Field label={t('teams.name')} required className="sm:col-span-2">
          {(p) => (
            <Input
              {...p}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!canEdit}
              maxLength={120}
            />
          )}
        </Field>
        <Field label={t('teams.key')} hint={t('teams.keyHint')}>
          {(p) => (
            <Input
              {...p}
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              disabled={!canEdit}
              maxLength={7}
            />
          )}
        </Field>
        <Field label={t('teams.color')}>
          {(p) => (
            <Input
              {...p}
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              disabled={!canEdit}
              className="h-9 w-20 p-1"
            />
          )}
        </Field>
        <Field label={t('issues.description')} className="sm:col-span-2">
          {(p) => (
            <Textarea
              {...p}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!canEdit}
              maxLength={2000}
            />
          )}
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-[13px] font-medium">{t('teams.visibility')}</legend>
          <div className="flex flex-col gap-1.5 text-sm">
            {(['PUBLIC', 'PRIVATE'] as const).map((v) => (
              <label key={v} className="flex items-start gap-2">
                <input
                  type="radio"
                  name="visibility"
                  value={v}
                  checked={visibility === v}
                  onChange={() => setVisibility(v)}
                  disabled={!canEdit}
                  className="mt-1"
                />
                <span className="font-medium">
                  {t(`teams.visibilityValues.${v}` as MessageKey)}
                </span>
                <span className="text-xs text-muted">
                  — {t(`teams.visibilityHelp.${v}` as MessageKey)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {canEdit ? (
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" loading={save.isPending}>
              {t('common.save')}
            </Button>
          </div>
        ) : null}
      </form>
    </Section>
  );
}

function Members({ team, canAdminister }: { team: TeamDto; canAdminister: boolean }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const { me } = useOrgContext();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const orgMembers = useMembers();
  const key = qk.teamMembers(org, team.id);
  const members = useQuery({
    queryKey: key,
    queryFn: () => api.get<TeamMemberDto[]>(`/orgs/${org}/teams/${team.id}/members`),
  });
  const onSuccess = (list: TeamMemberDto[] | void) => {
    if (list) qc.setQueryData(key, list);
    else void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: qk.teams(org) });
  };
  const add = useMutation({
    mutationFn: (userId: string) =>
      api.post<TeamMemberDto[]>(`/orgs/${org}/teams/${team.id}/members`, {
        userId,
        role: 'MEMBER',
      }),
    onSuccess,
  });
  const setRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: 'LEAD' | 'MEMBER' }) =>
      api.patch<TeamMemberDto[]>(`/orgs/${org}/teams/${team.id}/members/${userId}`, { role }),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: (userId: string) => api.delete(`/orgs/${org}/teams/${team.id}/members/${userId}`),
    onSuccess: () => onSuccess(),
  });
  const memberIds = new Set((members.data ?? []).map((m) => m.user.id));
  return (
    <Section title={t('projects.members')}>
      {members.isPending ? (
        <Skeleton className="h-20" />
      ) : (
        <ul className="divide-y divide-border">
          {(members.data ?? []).map((m) => (
            <li key={m.user.id} className="flex items-center gap-3 py-2 text-[13px]">
              <Avatar user={m.user} size="sm" decorative />
              <span className="flex-1 font-medium">
                {m.user.name}
                {m.user.id === me.id ? (
                  <span className="ml-1 text-xs text-subtle">({t('teams.you')})</span>
                ) : null}
              </span>
              {canAdminister ? (
                <select
                  aria-label={t('teams.roleFor', { name: m.user.name })}
                  value={m.role}
                  onChange={(e) =>
                    setRole.mutate(
                      { userId: m.user.id, role: e.target.value as 'LEAD' | 'MEMBER' },
                      { onError: (err) => toastError(err, t) },
                    )
                  }
                  className="h-7 rounded-md border border-border bg-canvas px-1.5 text-xs"
                >
                  <option value="LEAD">{t('teams.roles.LEAD')}</option>
                  <option value="MEMBER">{t('teams.roles.MEMBER')}</option>
                </select>
              ) : (
                <span className="text-xs text-muted">
                  {t(`teams.roles.${m.role}` as MessageKey)}
                </span>
              )}
              {canAdminister || m.user.id === me.id ? (
                <IconButton
                  label={
                    m.user.id === me.id
                      ? t('teams.leave')
                      : t('teams.removeMember', { name: m.user.name })
                  }
                  size="icon-sm"
                  onClick={async () => {
                    if (
                      !(await confirm({
                        title:
                          m.user.id === me.id
                            ? t('teams.leaveTitle', { team: team.name })
                            : t('teams.removeMemberTitle', { name: m.user.name }),
                        danger: true,
                        confirmLabel: t('common.confirm'),
                      }))
                    )
                      return;
                    remove.mutate(m.user.id, { onError: (err) => toastError(err, t) });
                  }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {canAdminister ? (
        <Picker
          label={t('teams.addMember')}
          options={(orgMembers.data ?? [])
            .filter((m) => !memberIds.has(m.userId))
            .map((m) => ({ value: m.userId, label: m.name, keywords: m.email ? [m.email] : [] }))}
          value={null}
          onChange={(id) => id && add.mutate(id, { onError: (err) => toastError(err, t) })}
          trigger={
            <Button size="sm" variant="ghost" className="mt-2">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('teams.addMember')}
            </Button>
          }
        />
      ) : null}
    </Section>
  );
}

interface DraftState {
  id?: string;
  key: string;
  name: string;
  type: WorkflowStateDto['type'];
  color: string;
  isDefault: boolean;
}

/** Workflow editor: rename, recolor, reorder, add and remove states (removed states hand their issues to a kept one). */
function WorkflowEditor({ team, canEdit }: { team: TeamDto; canEdit: boolean }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const qc = useQueryClient();
  const workflow = useWorkflow(team.id);
  const [draft, setDraft] = useState<DraftState[] | null>(null);
  const [replacements, setReplacements] = useState<Record<string, string>>({});
  const states: DraftState[] =
    draft ??
    (workflow.data?.states ?? []).map((s) => ({
      id: s.id,
      key: s.id,
      name: s.name,
      type: s.type,
      color: s.color,
      isDefault: s.isDefault,
    }));
  const removed = (workflow.data?.states ?? []).filter((s) => !states.some((d) => d.id === s.id));
  const kept = states.filter((s) => s.id);
  const save = useMutation({
    mutationFn: () =>
      api.put(`/orgs/${org}/teams/${team.id}/workflow`, {
        states: states.map(({ id, name, type, color, isDefault }) => ({
          ...(id ? { id } : {}),
          name,
          type,
          color,
          isDefault,
        })),
        replacements,
        transitions: workflow.data?.transitions ?? null,
      }),
    onSuccess: async () => {
      setDraft(null);
      setReplacements({});
      await qc.invalidateQueries({ queryKey: ['org', org] });
      toast.success(t('common.saved'));
    },
  });
  const edit = (next: DraftState[]) => setDraft(next);
  const update = (index: number, patch: Partial<DraftState>) =>
    edit(
      states.map((s, i) =>
        i === index ? { ...s, ...patch } : patch.isDefault ? { ...s, isDefault: false } : s,
      ),
    );
  const move = (index: number, delta: number) => {
    const next = [...states];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item!);
    edit(next);
  };
  const missingReplacement = removed.some((r) => !replacements[r.id]);
  if (workflow.isPending) return <Skeleton className="h-40" />;
  return (
    <Section title={t('settings.workflows')} description={t('teams.workflowHelp')}>
      <ol className="flex flex-col gap-1.5">
        {states.map((s, i) => (
          <li key={s.key} className="flex flex-wrap items-center gap-2">
            <StatusIcon type={s.type} color={s.color} />
            <input
              aria-label={t('teams.stateName')}
              value={s.name}
              onChange={(e) => update(i, { name: e.target.value })}
              disabled={!canEdit}
              maxLength={60}
              className="h-8 min-w-36 flex-1 rounded-md border border-border bg-canvas px-2 text-[13px] outline-none focus:border-accent"
            />
            <select
              aria-label={t('teams.stateType')}
              value={s.type}
              onChange={(e) => update(i, { type: e.target.value as DraftState['type'] })}
              disabled={!canEdit}
              className="h-8 rounded-md border border-border bg-canvas px-1.5 text-xs"
            >
              {STATE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`stateType.${type}` as MessageKey)}
                </option>
              ))}
            </select>
            <input
              type="color"
              aria-label={t('teams.color')}
              value={s.color}
              onChange={(e) => update(i, { color: e.target.value })}
              disabled={!canEdit}
              className="h-8 w-10 rounded-md border border-border bg-canvas p-0.5"
            />
            <label className="flex items-center gap-1 text-xs text-muted">
              <input
                type="radio"
                name="default-state"
                checked={s.isDefault}
                onChange={() => update(i, { isDefault: true })}
                disabled={!canEdit}
              />
              {t('teams.defaultState')}
            </label>
            {canEdit ? (
              <span className="flex">
                <IconButton
                  label={t('teams.moveUp')}
                  size="icon-sm"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={t('teams.moveDown')}
                  size="icon-sm"
                  disabled={i === states.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={t('teams.removeState', { name: s.name })}
                  size="icon-sm"
                  disabled={states.length <= 1}
                  onClick={() => edit(states.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
              </span>
            ) : null}
          </li>
        ))}
      </ol>
      {removed.length ? (
        <div className="mt-4 rounded-lg bg-warning-soft p-3 text-[13px]">
          <p className="mb-2 font-medium text-warning">{t('teams.replacementHelp')}</p>
          {removed.map((r) => (
            <label key={r.id} className="mb-1 flex items-center gap-2">
              <span className="w-32 truncate">{r.name}</span>
              <span aria-hidden="true">→</span>
              <select
                aria-label={t('teams.replacementFor', { name: r.name })}
                value={replacements[r.id] ?? ''}
                onChange={(e) => setReplacements({ ...replacements, [r.id]: e.target.value })}
                className="h-7 rounded-md border border-border bg-canvas px-1.5 text-xs"
              >
                <option value="">{t('teams.chooseState')}</option>
                {kept.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}
      {canEdit ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              edit([
                ...states,
                {
                  key: `new-${Date.now()}`,
                  name: t('teams.newState'),
                  type: 'UNSTARTED',
                  color: '#8a8a96',
                  isDefault: false,
                },
              ])
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('teams.addState')}
          </Button>
          {draft ? (
            <>
              <Button
                size="sm"
                variant="primary"
                loading={save.isPending}
                disabled={missingReplacement}
                onClick={() => save.mutate(undefined, { onError: (e) => toastError(e, t) })}
              >
                {t('common.save')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDraft(null);
                  setReplacements({});
                }}
              >
                {t('common.cancel')}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
    </Section>
  );
}

export function LabelManager({ teamId, canEdit }: { teamId: string | null; canEdit: boolean }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const labels = useLabels();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#5b5bd6');
  const refresh = () => qc.invalidateQueries({ queryKey: qk.labels(org) });
  const create = useMutation({
    mutationFn: () => api.post<LabelDto>(`/orgs/${org}/labels`, { name, color, teamId }),
    onSuccess: () => {
      setName('');
      void refresh();
    },
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; color?: string }) =>
      api.patch(`/orgs/${org}/labels/${id}`, body),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/orgs/${org}/labels/${id}`),
    onSuccess: refresh,
  });
  const visible = (labels.data ?? []).filter((l) => l.teamId === teamId);
  return (
    <Section
      title={t('settings.labels')}
      description={teamId ? t('teams.labelsHelp') : t('settings.labelsHelp')}
    >
      {visible.length === 0 ? <p className="text-xs text-muted">{t('common.empty')}</p> : null}
      <ul className="flex flex-col gap-1.5">
        {visible.map((l) => (
          <li key={l.id} className="flex items-center gap-2">
            <input
              type="color"
              aria-label={t('teams.labelColor', { name: l.name })}
              defaultValue={l.color}
              disabled={!canEdit}
              onBlur={(e) =>
                e.target.value !== l.color &&
                update.mutate(
                  { id: l.id, color: e.target.value },
                  { onError: (err) => toastError(err, t) },
                )
              }
              className="h-7 w-9 rounded border border-border bg-canvas p-0.5"
            />
            <input
              aria-label={t('teams.labelName')}
              defaultValue={l.name}
              disabled={!canEdit}
              onBlur={(e) =>
                e.target.value.trim() &&
                e.target.value !== l.name &&
                update.mutate(
                  { id: l.id, name: e.target.value.trim() },
                  { onError: (err) => toastError(err, t) },
                )
              }
              className="h-7 flex-1 rounded-md border border-border bg-canvas px-2 text-[13px] outline-none focus:border-accent"
            />
            {canEdit ? (
              <IconButton
                label={t('teams.deleteLabel', { name: l.name })}
                size="icon-sm"
                onClick={async () => {
                  if (
                    await confirm({
                      title: t('teams.deleteLabelTitle', { name: l.name }),
                      danger: true,
                      confirmLabel: t('common.delete'),
                    })
                  )
                    remove.mutate(l.id, { onError: (err) => toastError(err, t) });
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            ) : null}
          </li>
        ))}
      </ul>
      {canEdit ? (
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) create.mutate(undefined, { onError: (err) => toastError(err, t) });
          }}
        >
          <input
            type="color"
            aria-label={t('teams.color')}
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-8 w-10 rounded border border-border bg-canvas p-0.5"
          />
          <input
            aria-label={t('teams.labelName')}
            placeholder={t('teams.newLabel')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            className="h-8 flex-1 rounded-md border border-border bg-canvas px-2 text-[13px] outline-none focus:border-accent"
          />
          <Button type="submit" size="sm" loading={create.isPending} disabled={!name.trim()}>
            {t('common.create')}
          </Button>
        </form>
      ) : null}
    </Section>
  );
}

function DangerZone({ team }: { team: TeamDto }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const router = useRouter();
  const orgPath = useOrgPath();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [confirmKey, setConfirmKey] = useState('');
  const archive = useMutation({
    mutationFn: () =>
      api.post(`/orgs/${org}/teams/${team.id}/archive`, { archived: !team.archivedAt }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.teams(org) }),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/orgs/${org}/teams/${team.id}`, { confirmKey }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['org', org] });
      router.replace(orgPath('/my-issues'));
    },
  });
  return (
    <Section title={t('settings.dangerZone')}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[13px] text-muted">
            {team.archivedAt ? t('teams.unarchiveHelp') : t('teams.archiveHelp')}
          </p>
          <Button
            variant="outline"
            onClick={async () => {
              if (
                await confirm({
                  title: team.archivedAt
                    ? t('teams.unarchiveTitle')
                    : t('teams.archiveTitle', { team: team.name }),
                })
              )
                archive.mutate(undefined, { onError: (e) => toastError(e, t) });
            }}
          >
            {team.archivedAt ? t('common.restore') : t('common.archive')}
          </Button>
        </div>
        <form
          className="flex flex-col gap-2 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            remove.mutate(undefined, { onError: (err) => toastError(err, t) });
          }}
        >
          <p className="text-[13px] text-muted">{t('teams.deleteHelp', { key: team.key })}</p>
          <div className="flex gap-2">
            <Input
              aria-label={t('teams.typeKeyToConfirm', { key: team.key })}
              placeholder={team.key}
              value={confirmKey}
              onChange={(e) => setConfirmKey(e.target.value.toUpperCase())}
              className="w-40"
            />
            <Button
              type="submit"
              variant="danger"
              disabled={confirmKey !== team.key}
              loading={remove.isPending}
            >
              {t('teams.deleteTeam')}
            </Button>
          </div>
        </form>
      </div>
    </Section>
  );
}

export function TeamSettingsPage({ teamKey }: { teamKey: string }) {
  const { t } = useI18n();
  const orgPath = useOrgPath();
  const { org } = useOrgContext();
  const teams = useTeams();
  const team = teams.data?.find((x) => x.key.toLowerCase() === teamKey.toLowerCase());
  if (teams.isPending) return <Skeleton className="m-6 h-40" />;
  if (!team)
    return (
      <EmptyState title={t('common.notFound')} description={t('common.notFoundDescription')} />
    );
  const orgAdmin = org.viewerRole === 'OWNER' || org.viewerRole === 'ADMIN';
  const canAdminister = orgAdmin || team.viewerRole === 'LEAD';
  const canEdit = canAdminister;
  return (
    <>
      <PageHeader
        title={t('nav.teamSettings')}
        crumbs={[{ label: team.name, href: orgPath(`/team/${team.key}/issues`) }]}
      />
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
        <General key={team.id + team.key} team={team} canEdit={canEdit} />
        <Members team={team} canAdminister={canAdminister} />
        <WorkflowEditor team={team} canEdit={canEdit} />
        <LabelManager teamId={team.id} canEdit={team.viewerRole !== null || orgAdmin} />
        {canAdminister ? <DangerZone team={team} /> : null}
      </div>
    </>
  );
}
