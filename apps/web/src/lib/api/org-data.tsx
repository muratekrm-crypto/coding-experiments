'use client';

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { Member } from '@nexus/shared/contracts';
import type {
  labelsContract,
  projectsContract,
  teamsContract,
  workflowsContract,
} from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { useInvalidateOn, useRealtimeRoom } from '../realtime/provider';
import { orgKeys, useOrgId } from '../org/org-provider';
import { http, orgPath } from './client';

/**
 * Shared, cached reference data used across features (pickers, filters, avatars): members,
 * teams, workflow states, labels, projects and custom fields. Every feature reads these through
 * the hooks below so the cache (and realtime invalidation) is shared.
 *
 * Query keys all start with ['org', orgId] so leaving/switching an org can drop them at once.
 */
export const dataKeys = {
  members: (orgId: string) => [...orgKeys.members(orgId), 'all'] as const,
  teams: (orgId: string) => ['org', orgId, 'teams'] as const,
  states: (orgId: string, teamId: string) => ['org', orgId, 'teams', teamId, 'states'] as const,
  labels: (orgId: string) => ['org', orgId, 'labels'] as const,
  projects: (orgId: string) => ['org', orgId, 'projects'] as const,
  customFields: (orgId: string) => ['org', orgId, 'custom-fields'] as const,
};

const STALE = 60_000;

/** All org members (up to 100 per page; pages are followed). Emails hidden for guests/viewers. */
export function useMembers() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dataKeys.members(orgId),
    staleTime: STALE,
    queryFn: async () => {
      const all: Member[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < 50; i++) {
        const res = await http.get<{ data: Member[]; pageInfo?: { nextCursor: string | null } }>(
          orgPath(orgId, 'members'),
          { limit: 100, cursor },
        );
        all.push(...res.data);
        cursor = res.pageInfo?.nextCursor ?? undefined;
        if (!cursor) break;
      }
      return all;
    },
  });
}

/** Lookup map userId → member for avatars and names. */
export function useMemberMap(): Map<string, Member> {
  const { data } = useMembers();
  const map = new Map<string, Member>();
  for (const m of data ?? []) map.set(m.userId, m);
  return map;
}

export function useTeams(options: { includeArchived?: boolean } = {}) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: [...dataKeys.teams(orgId), { includeArchived: !!options.includeArchived }],
    staleTime: STALE,
    queryFn: () =>
      http
        .get<{ data: teamsContract.Team[] }>(orgPath(orgId, 'teams'), {
          includeArchived: options.includeArchived ? 'true' : undefined,
        })
        .then((r) => r.data),
  });
}

/** Team by key (case-insensitive) from the cached team list. */
export function useTeamByKey(key: string | undefined) {
  const teams = useTeams();
  const team = key ? teams.data?.find((t) => t.key.toLowerCase() === key.toLowerCase()) : undefined;
  return { ...teams, team };
}

export function useWorkflowStates(teamId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dataKeys.states(orgId, teamId ?? 'none'),
    enabled: !!teamId,
    staleTime: STALE,
    queryFn: () =>
      http
        .get<{
          data: workflowsContract.WorkflowState[];
        }>(orgPath(orgId, 'teams', teamId!, 'states'))
        .then((r) => r.data),
  });
}

/** Org-wide labels plus labels of every readable team (filter by teamId client-side). */
export function useLabels() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dataKeys.labels(orgId),
    staleTime: STALE,
    queryFn: () =>
      http.get<{ data: labelsContract.Label[] }>(orgPath(orgId, 'labels')).then((r) => r.data),
  });
}

/** Labels usable on an issue of `teamId`: org-wide ones plus that team's. */
export function useTeamLabels(teamId: string | null | undefined) {
  const labels = useLabels();
  return {
    ...labels,
    data: labels.data?.filter((l) => !l.archivedAt && (l.teamId === null || l.teamId === teamId)),
  };
}

/** Active projects (first 100, most recently updated) for pickers. */
export function useProjectOptions() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: [...dataKeys.projects(orgId), 'options'],
    staleTime: STALE,
    queryFn: () =>
      http
        .get<{ data: projectsContract.Project[] }>(orgPath(orgId, 'projects'), { limit: 100 })
        .then((r) => r.data),
  });
}

/** Key segments (after ['org', orgId, 'projects']) of list-like caches pickers and pages read. */
const PROJECT_LIST_SEGMENTS = new Set(['options', 'list', 'team', 'calendar']);

/**
 * Refresh project pickers and lists (options, lists, team projects, calendar) — not the
 * per-project caches (detail, updates, analytics…), which their own room keeps fresh.
 */
export function invalidateProjectLists(qc: QueryClient, orgId: string): Promise<void> {
  return qc.invalidateQueries({
    queryKey: dataKeys.projects(orgId),
    predicate: (q) => PROJECT_LIST_SEGMENTS.has(String(q.queryKey[3])),
  });
}

const projectRefreshTimers = new WeakMap<QueryClient, ReturnType<typeof setTimeout>>();
/** One list refresh per burst (an event reaches every reader room the client listens to). */
function scheduleProjectListRefresh(qc: QueryClient, orgId: string): void {
  if (projectRefreshTimers.has(qc)) return;
  projectRefreshTimers.set(
    qc,
    setTimeout(() => {
      projectRefreshTimers.delete(qc);
      void invalidateProjectLists(qc, orgId);
    }, 300),
  );
}

/** Events (any room) that make the shared reference data stale. */
const TEAM_EVENTS = ['team.created', 'team.updated', 'team.member_added', 'team.member_removed'];
const CONFIG_EVENTS = [
  'label.created',
  'label.updated',
  'label.deleted',
  'workflow.updated',
  'custom_field.created',
  'custom_field.updated',
  'custom_field.deleted',
];
/**
 * Project changes announced outside the project's own room: creation, and renames / status
 * changes / archive / restore / deletion are published to the linked teams' rooms and the
 * explicit members' user rooms (never to the org room).
 */
const PROJECT_EVENTS: ReadonlySet<string> = new Set([
  'project.created',
  'project.updated',
  'project.archived',
  'project.unarchived',
  'project.deleted',
]);

/** Keep project pickers fresh from a team or user room. */
function useProjectListRefresh(room: string | null): void {
  const orgId = useOrgId();
  const qc = useQueryClient();
  useRealtimeRoom(room, (event) => {
    // User rooms carry events of every organization the user belongs to.
    if (event.orgId !== orgId || !PROJECT_EVENTS.has(event.type)) return;
    scheduleProjectListRefresh(qc, orgId);
  });
}

function useReferenceInvalidation(room: string | null): void {
  const orgId = useOrgId();
  useInvalidateOn(room, TEAM_EVENTS, [dataKeys.teams(orgId)]);
  useInvalidateOn(room, CONFIG_EVENTS, [
    dataKeys.labels(orgId),
    dataKeys.customFields(orgId),
    // workflow states live under each team key
    dataKeys.teams(orgId),
  ]);
  useInvalidateOn(
    room,
    ['member.joined', 'member.removed', 'member.role_changed'],
    [orgKeys.members(orgId)],
  );
}

function TeamRoomListener({ teamId }: { teamId: string }) {
  const room = formatRoom('team', teamId);
  useReferenceInvalidation(room);
  useProjectListRefresh(room);
  return null;
}

/**
 * Keeps the shared reference data fresh. Mounted once by the org shell. The server publishes
 * org-wide config to the org room, team-scoped config to team rooms (privacy: private team
 * names never reach non-members) and personal changes (team created, added to a project) to
 * the user room, so all three are listened to. Project changes are never published to the org
 * room (see PROJECT_EVENTS): pickers refresh from the team and user rooms.
 */
export function OrgDataRealtime({ userId }: { userId: string }) {
  const orgId = useOrgId();
  const teams = useTeams();
  const userRoom = formatRoom('user', userId);
  useReferenceInvalidation(formatRoom('org', orgId));
  useReferenceInvalidation(userRoom);
  useProjectListRefresh(userRoom);
  return (
    <>
      {(teams.data ?? [])
        .filter((t) => t.myRole !== null)
        .map((t) => (
          <TeamRoomListener key={t.id} teamId={t.id} />
        ))}
    </>
  );
}
