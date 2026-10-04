'use client';

import { FolderKanban, Milestone as MilestoneIcon, Triangle, Users } from 'lucide-react';
import { useMemo } from 'react';
import type {
  labelsContract,
  Member,
  projectsContract,
  teamsContract,
} from '@nexus/shared/contracts';
import { useLabels, useMembers, useProjectOptions, useTeams } from '@/lib/api/org-data';
import { useMilestones, useTeamsStates } from '@/lib/api/issues';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { Avatar } from '@/components/ui/avatar';
import { PriorityIcon, StatusIcon } from '../display';
import { PRIORITY_PICKER_ORDER, priorityKey } from '../issue-model';
import type { PickerOption } from './picker-list';
import { buildStatusChoices } from './status-choices';

/**
 * Option sources for the issue pickers, built from the shared (cached, realtime-refreshed)
 * reference data. Each hook returns PickerOption[] plus the domain objects to resolve picks.
 */

export const NONE = '__none__';

export function useStatusOptions(teamIds: readonly string[]) {
  const { byTeam, isLoading } = useTeamsStates(teamIds);
  const signature = [...new Set(teamIds)].sort().join(',');
  return useMemo(() => {
    const ids = signature ? signature.split(',') : [];
    const choices = buildStatusChoices(byTeam, ids);
    const options: PickerOption[] = choices.map((c, i) => ({
      value: c.value,
      label: c.name,
      icon: <StatusIcon type={c.type} color={c.color} decorative />,
      shortcut: i < 9 ? String(i + 1) : undefined,
    }));
    return { options, choices, byTeam, multiTeam: ids.length > 1, isLoading };
  }, [byTeam, signature, isLoading]);
}

export function usePriorityOptions(): PickerOption[] {
  const t = useT();
  return useMemo(
    () =>
      PRIORITY_PICKER_ORDER.map((p) => ({
        value: String(p),
        label: t(`issues.priorities.${priorityKey(p)}`),
        icon: <PriorityIcon priority={p} />,
        shortcut: String(p),
      })),
    [t],
  );
}

export function useAssigneeOptions() {
  const t = useT();
  const { user } = useAuth();
  const members = useMembers();
  const options = useMemo(() => {
    const list = [...(members.data ?? [])].sort((a, b) => {
      if (a.userId === user?.id) return -1;
      if (b.userId === user?.id) return 1;
      return a.name.localeCompare(b.name);
    });
    const opts: PickerOption[] = [
      {
        value: NONE,
        label: t('issues.none.assignee'),
        icon: (
          <span className="inline-block h-4 w-4 rounded-full border border-dashed border-border-strong" />
        ),
      },
      ...list.map((m) => ({
        value: m.userId,
        label: m.userId === user?.id ? `${m.name} (${t('common.you')})` : m.name,
        keywords: [m.email ?? '', m.userId === user?.id ? 'me' : ''],
        icon: <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={16} decorative />,
      })),
    ];
    return opts;
  }, [members.data, user?.id, t]);
  const byId = useMemo(
    () => new Map<string, Member>((members.data ?? []).map((m) => [m.userId, m])),
    [members.data],
  );
  return { options, byId, isLoading: members.isLoading };
}

export function useLabelOptions(teamIds: readonly string[]) {
  const labels = useLabels();
  const teams = useTeams();
  const signature = [...new Set(teamIds)].sort().join(',');
  return useMemo(() => {
    const ids = new Set(signature ? signature.split(',') : []);
    const teamName = new Map((teams.data ?? []).map((t) => [t.id, t.name]));
    const usable = (labels.data ?? []).filter(
      (l) => !l.archivedAt && (l.teamId === null || ids.has(l.teamId)),
    );
    const options: PickerOption[] = usable
      .sort(
        (a, b) =>
          Number(a.teamId !== null) - Number(b.teamId !== null) || a.name.localeCompare(b.name),
      )
      .map((l) => ({
        value: l.id,
        label: l.name,
        group: l.teamId ? (teamName.get(l.teamId) ?? undefined) : undefined,
        icon: (
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
        ),
      }));
    const byId = new Map<string, labelsContract.Label>(usable.map((l) => [l.id, l]));
    return { options, byId, isLoading: labels.isLoading };
  }, [labels.data, labels.isLoading, teams.data, signature]);
}

export function useProjectPickerOptions() {
  const t = useT();
  const projects = useProjectOptions();
  return useMemo(() => {
    const list = (projects.data ?? []).filter((p) => !p.archivedAt);
    const options: PickerOption[] = [
      {
        value: NONE,
        label: t('issues.none.project'),
        icon: <FolderKanban className="h-3.5 w-3.5 text-fg-subtle" />,
      },
      ...list.map((p) => ({
        value: p.id,
        label: p.name,
        icon: p.icon ? (
          <span className="text-sm leading-none">{p.icon}</span>
        ) : (
          <FolderKanban className="h-3.5 w-3.5" style={p.color ? { color: p.color } : undefined} />
        ),
      })),
    ];
    const byId = new Map<string, projectsContract.Project>(list.map((p) => [p.id, p]));
    return { options, byId, isLoading: projects.isLoading };
  }, [projects.data, projects.isLoading, t]);
}

export function useMilestoneOptions(projectId: string | null | undefined) {
  const t = useT();
  const milestones = useMilestones(projectId);
  return useMemo(() => {
    const list = milestones.data ?? [];
    const options: PickerOption[] = [
      {
        value: NONE,
        label: t('issues.none.milestone'),
        icon: <MilestoneIcon className="h-3.5 w-3.5 text-fg-subtle" />,
      },
      ...list.map((m) => ({
        value: m.id,
        label: m.name,
        icon: <MilestoneIcon className="h-3.5 w-3.5" />,
      })),
    ];
    const byId = new Map<string, projectsContract.Milestone>(list.map((m) => [m.id, m]));
    return { options, byId, isLoading: milestones.isLoading };
  }, [milestones.data, milestones.isLoading, t]);
}

export const ESTIMATE_PRESETS = [0, 1, 2, 3, 5, 8, 13, 21] as const;

export function useEstimateOptions(): PickerOption[] {
  const t = useT();
  return useMemo(
    () => [
      {
        value: NONE,
        label: t('issues.none.estimate'),
        icon: <Triangle className="h-3.5 w-3.5 text-fg-subtle" />,
      },
      ...ESTIMATE_PRESETS.map((n) => ({
        value: String(n),
        label: t('issues.estimatePoints', { count: n }),
        keywords: [String(n)],
        icon: <Triangle className="h-3.5 w-3.5" />,
      })),
    ],
    [t],
  );
}

/** "Set estimate to N" entry for a typed number not among the presets. */
export function customEstimateOption(query: string, t: ReturnType<typeof useT>): PickerOption[] {
  const n = Number(query.trim().replace(',', '.'));
  if (!query.trim() || !Number.isFinite(n) || n < 0 || n > 1000) return [];
  if ((ESTIMATE_PRESETS as readonly number[]).includes(n)) return [];
  return [
    {
      value: String(n),
      label: `${t('issues.pickers.customEstimate')}: ${t('issues.estimatePoints', { count: n })}`,
      icon: <Triangle className="h-3.5 w-3.5" />,
    },
  ];
}

/** Teams an issue can be created in / moved to (not archived; members, or admins anywhere). */
export function useTeamPickerOptions() {
  const teams = useTeams();
  return useMemo(() => {
    const list = (teams.data ?? []).filter((t) => !t.archivedAt);
    const options: PickerOption[] = list
      .sort(
        (a, b) =>
          Number(b.myRole !== null) - Number(a.myRole !== null) || a.name.localeCompare(b.name),
      )
      .map((team) => ({
        value: team.id,
        label: team.name,
        keywords: [team.key],
        icon: team.icon ? (
          <span className="text-sm leading-none">{team.icon}</span>
        ) : (
          <Users className="h-3.5 w-3.5" style={team.color ? { color: team.color } : undefined} />
        ),
      }));
    const byId = new Map<string, teamsContract.Team>(list.map((x) => [x.id, x]));
    return { options, byId, isLoading: teams.isLoading };
  }, [teams.data, teams.isLoading]);
}
