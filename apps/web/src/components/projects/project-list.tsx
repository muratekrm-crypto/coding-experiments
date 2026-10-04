'use client';

import type { ProjectDto } from '@nexus/shared/schemas';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMembers, useTeams } from '@/lib/api/hooks/org';
import { useProjectActions, useProjects } from '@/lib/api/hooks/projects';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/errors';
import { formatDateOnly } from '@/lib/format';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useOrgPath } from '@/lib/org-context';
import { PageHeader } from '../shell/page-header';
import { Avatar } from '../ui/avatar';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '../ui/dialog';
import { Field, FormError, Input } from '../ui/field';
import { Badge, EmptyState, Skeleton } from '../ui/misc';
import { Picker } from '../ui/picker';

export const PROJECT_STATUSES = [
  'BACKLOG',
  'PLANNED',
  'IN_PROGRESS',
  'PAUSED',
  'COMPLETED',
  'CANCELED',
] as const;
const PROJECT_COLORS = [
  '#5b5bd6',
  '#0d7d6c',
  '#b0450e',
  '#a3366f',
  '#1f6fb5',
  '#2f7d32',
  '#9a5b00',
  '#6e56cf',
];

export function HealthBadge({ health }: { health: ProjectDto['health'] }) {
  const { t } = useI18n();
  if (!health) return null;
  const tone = health === 'ON_TRACK' ? 'success' : health === 'AT_RISK' ? 'warning' : 'danger';
  return (
    <Badge tone={tone}>
      <span aria-hidden="true">
        {health === 'ON_TRACK' ? '●' : health === 'AT_RISK' ? '▲' : '■'}
      </span>
      {t(`projects.healthValues.${health}` as MessageKey)}
    </Badge>
  );
}

/** Progress as a labelled meter: completed share of scope, never color alone. */
export function ProgressMeter({ progress }: { progress: ProjectDto['progress'] }) {
  const { t } = useI18n();
  const pct = Math.round(progress.percent);
  return (
    <div className="flex items-center gap-2">
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={t('projects.progress')}
        className="h-1.5 w-24 overflow-hidden rounded-full bg-accent-soft"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted">{pct}%</span>
    </div>
  );
}

function CreateProjectDialog() {
  const { t } = useI18n();
  const router = useRouter();
  const orgPath = useOrgPath();
  const teams = useTeams();
  const members = useMembers();
  const { create } = useProjectActions();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [targetDate, setTargetDate] = useState('');
  const [color] = useState(
    () => PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)] as string,
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary" size="sm">
          {t('projects.newProject')}
        </Button>
      </DialogTrigger>
      <DialogContent title={t('projects.newProject')}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            create.mutate(
              {
                name: name.trim(),
                color,
                teamIds,
                leadId,
                ...(targetDate ? { targetDate } : {}),
                status: 'PLANNED',
              },
              {
                onSuccess: (p) => {
                  setOpen(false);
                  router.push(orgPath(`/project/${p.id}`));
                },
              },
            );
          }}
        >
          <FormError message={create.error ? errorMessage(create.error, t) : null} />
          <Field label={t('projects.name')} required>
            {(p) => (
              <Input
                {...p}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                data-autofocus
              />
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t('nav.teams')}</span>
              <Picker
                multiple
                label={t('nav.teams')}
                options={(teams.data ?? [])
                  .filter((x) => !x.archivedAt)
                  .map((x) => ({ value: x.id, label: x.name, hint: x.key }))}
                value={teamIds}
                onChange={setTeamIds}
                trigger={
                  <Button variant="outline" className="justify-start">
                    {teamIds.length
                      ? teamIds.map((id) => teams.data?.find((x) => x.id === id)?.key).join(', ')
                      : t('common.none')}
                  </Button>
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t('projects.lead')}</span>
              <Picker
                label={t('projects.lead')}
                options={(members.data ?? []).map((m) => ({ value: m.userId, label: m.name }))}
                value={leadId}
                onChange={setLeadId}
                trigger={
                  <Button variant="outline" className="justify-start">
                    {members.data?.find((m) => m.userId === leadId)?.name ?? t('common.none')}
                  </Button>
                }
              />
            </div>
          </div>
          <Field label={t('projects.targetDate')}>
            {(p) => (
              <Input
                {...p}
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            )}
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={create.isPending}
              disabled={!name.trim()}
            >
              {t('common.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProjectListPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const orgPath = useOrgPath();
  const [statuses, setStatuses] = useState<string[]>([]);
  const projects = useProjects(statuses.length ? { statuses } : {});
  const teams = useTeams();
  return (
    <>
      <PageHeader title={t('nav.projects')} actions={<CreateProjectDialog />} />
      <div className="flex items-center gap-2 border-b border-border px-4 py-2">
        <Picker
          multiple
          label={t('projects.statusLabel')}
          options={PROJECT_STATUSES.map((s) => ({
            value: s,
            label: t(`projects.status.${s}` as MessageKey),
          }))}
          value={statuses}
          onChange={setStatuses}
          trigger={
            <Button size="sm" variant={statuses.length ? 'secondary' : 'ghost'}>
              {t('projects.statusLabel')}
              {statuses.length ? (
                <span className="rounded-full bg-accent px-1.5 text-[11px] text-accent-fg">
                  {statuses.length}
                </span>
              ) : null}
            </Button>
          }
        />
      </div>
      {projects.isPending ? (
        <div className="p-4">
          <Skeleton className="h-40" />
        </div>
      ) : (projects.data ?? []).length === 0 ? (
        <EmptyState title={t('projects.emptyTitle')} description={t('projects.emptyDescription')} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <caption className="sr-only">{t('nav.projects')}</caption>
            <thead className="border-b border-border text-left text-xs text-subtle">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  {t('projects.name')}
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  {t('projects.health')}
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  {t('projects.statusLabel')}
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  {t('projects.lead')}
                </th>
                <th scope="col" className="px-2 py-2 font-medium">
                  {t('projects.targetDate')}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {t('projects.progress')}
                </th>
              </tr>
            </thead>
            <tbody>
              {(projects.data ?? []).map((p) => (
                <tr
                  key={p.id}
                  className="cursor-pointer border-b border-border/60 hover:bg-surface"
                  onClick={() => router.push(orgPath(`/project/${p.id}`))}
                >
                  <td className="px-4 py-2.5">
                    <a
                      href={orgPath(`/project/${p.id}`)}
                      className="flex items-center gap-2 font-medium hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      />
                      {p.name}
                    </a>
                    <div className="mt-0.5 pl-4 text-xs text-subtle">
                      {p.teamIds
                        .map((id) => teams.data?.find((x) => x.id === id)?.key)
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </td>
                  <td className="px-2">
                    <HealthBadge health={p.health} />
                  </td>
                  <td
                    className={cn('px-2', p.status === 'COMPLETED' ? 'text-success' : 'text-muted')}
                  >
                    {t(`projects.status.${p.status}` as MessageKey)}
                  </td>
                  <td className="px-2">
                    {p.lead ? (
                      <span className="flex items-center gap-1.5">
                        <Avatar user={p.lead} size="xs" decorative />
                        {p.lead.name}
                      </span>
                    ) : (
                      <span className="text-subtle">—</span>
                    )}
                  </td>
                  <td className="px-2 text-muted">
                    {p.targetDate ? formatDateOnly(p.targetDate, locale) : '—'}
                  </td>
                  <td className="px-4">
                    <ProgressMeter progress={p.progress} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
