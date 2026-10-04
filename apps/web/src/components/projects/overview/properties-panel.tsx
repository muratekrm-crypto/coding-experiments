'use client';

import { Plus, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { orgRoutes, orgUrl, PROJECT_STATUSES } from '@nexus/shared';
import { PickerPopover, PickerTrigger } from '@/components/issues';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useMembers, useTeams } from '@/lib/api/org-data';
import { useProjectLinks, type ProjectStatus } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { DateField } from '../date-field';
import { HealthBadge, ProjectStatusBadge, StatusIconGlyph } from '../project-badges';
import { useCurrentProject } from '../project-shell';

function Property({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1">
      <span id={id} className="text-xs font-medium text-fg-muted">
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-1">{children}</div>
    </div>
  );
}

/** Status, health, lead, members, teams and dates of the project (editable with permission). */
export function PropertiesPanel() {
  const t = useT();
  const { org } = useOrg();
  const { project, canEdit, update } = useCurrentProject();
  const members = useMembers();
  const teams = useTeams();
  const links = useProjectLinks(project.id);
  const [unlinking, setUnlinking] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);

  const memberOptions = useMemo(
    () =>
      (members.data ?? []).map((m) => ({
        value: m.userId,
        label: m.name,
        keywords: m.email ? [m.email] : [],
        icon: <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={18} decorative />,
      })),
    [members.data],
  );
  const memberIds = project.members.map((m) => m.id);
  const teamOptions = useMemo(
    () =>
      (teams.data ?? [])
        .filter((x) => !x.archivedAt && !project.teamIds.includes(x.id))
        .map((x) => ({ value: x.id, label: x.name, keywords: [x.key] })),
    [teams.data, project.teamIds],
  );
  const NONE = '__none__';

  return (
    <div className="flex flex-col gap-4">
      <h2 id="project-properties" className="text-sm font-semibold">
        {t('projects.overview.properties')}
      </h2>
      <Property label={t('projects.status.label')}>
        {canEdit ? (
          <PickerPopover
            label={t('projects.overview.statusPicker')}
            options={PROJECT_STATUSES.map((s) => ({
              value: s,
              label: t(`projects.status.${s}`),
              icon: <StatusIconGlyph status={s} />,
            }))}
            selected={[project.status]}
            onSelect={(v) => void update({ status: v as ProjectStatus })}
            trigger={
              <PickerTrigger
                field={t('projects.status.label')}
                valueLabel={t(`projects.status.${project.status}`)}
                icon={<StatusIconGlyph status={project.status} />}
              />
            }
          />
        ) : (
          <ProjectStatusBadge status={project.status} />
        )}
      </Property>
      <Property label={t('projects.health.label')}>
        <HealthBadge health={project.health} />
        <Link
          href={orgUrl(org.slug, orgRoutes.project(project.id, 'updates'))}
          className="text-xs text-accent hover:underline"
        >
          {t('projects.overview.postUpdate')}
        </Link>
      </Property>
      <Property label={t('projects.fields.lead')}>
        {canEdit ? (
          <PickerPopover
            label={t('projects.overview.leadPicker')}
            options={[
              {
                value: NONE,
                label: t('projects.none.lead'),
                icon: <UserRound className="h-3.5 w-3.5" />,
              },
              ...memberOptions,
            ]}
            selected={[project.leadId ?? NONE]}
            onSelect={(v) => void update({ leadId: v === NONE ? null : v })}
            trigger={
              <PickerTrigger
                field={t('projects.fields.lead')}
                valueLabel={project.lead?.name ?? t('projects.none.lead')}
                icon={
                  project.lead ? (
                    <Avatar
                      name={project.lead.name}
                      src={project.lead.avatarUrl}
                      id={project.lead.id}
                      size={18}
                      decorative
                    />
                  ) : (
                    <UserRound className="h-3.5 w-3.5" />
                  )
                }
              />
            }
          />
        ) : (
          <span className="text-sm">{project.lead?.name ?? t('projects.none.lead')}</span>
        )}
      </Property>
      <Property label={t('projects.fields.startDate')}>
        <DateField
          label={t('projects.fields.startDate')}
          value={project.startDate}
          max={project.targetDate}
          disabled={!canEdit}
          onChange={(startDate) => void update({ startDate })}
        />
      </Property>
      <Property label={t('projects.fields.targetDate')}>
        <DateField
          label={t('projects.fields.targetDate')}
          value={project.targetDate}
          min={project.startDate}
          disabled={!canEdit}
          onChange={(targetDate) => void update({ targetDate })}
        />
      </Property>
      <Property label={t('projects.fields.teams')}>
        {project.teams.length === 0 ? (
          <span className="text-sm text-fg-muted">{t('projects.none.teams')}</span>
        ) : (
          <ul className="flex flex-wrap gap-1">
            {project.teams.map((team) => (
              <li
                key={team.id}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 py-0.5 pl-2 pr-0.5 text-xs"
              >
                <Link href={orgUrl(org.slug, orgRoutes.team(team.key))} className="hover:underline">
                  {team.name}
                </Link>
                {canEdit ? (
                  <IconButton
                    size="icon-sm"
                    className="h-5 w-5"
                    label={t('projects.overview.removeTeam', { name: team.name })}
                    icon={<X className="h-3 w-3" />}
                    onClick={() => setUnlinking({ id: team.id, name: team.name })}
                  />
                ) : (
                  <span className="pr-1.5" />
                )}
              </li>
            ))}
          </ul>
        )}
        {canEdit && teamOptions.length > 0 ? (
          <PickerPopover
            label={t('projects.overview.addTeam')}
            options={teamOptions}
            onSelect={(v) => links.addTeam.mutate(v)}
            trigger={
              <IconButton
                size="icon-sm"
                label={t('projects.overview.addTeam')}
                icon={<Plus className="h-3.5 w-3.5" />}
              />
            }
          />
        ) : null}
      </Property>
      <Property label={t('projects.fields.members')}>
        {project.members.length === 0 ? (
          <span className="text-sm text-fg-muted">{t('projects.none.members')}</span>
        ) : (
          <ul className="flex w-full flex-col gap-1">
            {project.members.map((m) => (
              <li key={m.id} className="flex items-center gap-2 text-sm">
                <Avatar name={m.name} src={m.avatarUrl} id={m.id} size={20} decorative />
                <Link
                  href={orgUrl(org.slug, orgRoutes.person(m.id))}
                  className="min-w-0 flex-1 truncate hover:underline"
                >
                  {m.name}
                </Link>
                {canEdit ? (
                  <IconButton
                    size="icon-sm"
                    className="h-6 w-6"
                    label={t('projects.overview.removeMember', { name: m.name })}
                    icon={<X className="h-3 w-3" />}
                    onClick={() => setRemoving({ id: m.id, name: m.name })}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canEdit ? (
          <PickerPopover
            label={t('projects.overview.memberPicker')}
            options={memberOptions.filter((o) => !memberIds.includes(o.value))}
            onSelect={(v) => links.addMember.mutate(v)}
            trigger={
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t('projects.overview.addMember')}
              </Button>
            }
          />
        ) : null}
      </Property>
      <ConfirmDialog
        open={unlinking !== null}
        onOpenChange={(o) => !o && setUnlinking(null)}
        title={t('projects.overview.unlinkTeamTitle', { name: unlinking?.name ?? '' })}
        body={
          project.teams.length === 1
            ? t('projects.overview.unlinkLastTeamBody', { name: unlinking?.name ?? '' })
            : t('projects.overview.unlinkTeamBody', { name: unlinking?.name ?? '' })
        }
        confirmLabel={t('projects.overview.unlinkTeamConfirm')}
        destructive={false}
        onConfirm={() => {
          if (unlinking) links.removeTeam.mutate(unlinking.id);
          setUnlinking(null);
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t('projects.overview.removeMemberTitle', { name: removing?.name ?? '' })}
        body={t('projects.overview.removeMemberBody')}
        confirmLabel={t('projects.overview.removeMemberConfirm')}
        destructive={false}
        onConfirm={() => {
          if (removing) links.removeMember.mutate(removing.id);
          setRemoving(null);
        }}
      />
    </div>
  );
}
