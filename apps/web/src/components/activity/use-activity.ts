'use client';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { orgUrl } from '@nexus/shared';
import type {
  activityContract,
  projectsContract,
  teamsContract,
  workflowsContract,
} from '@nexus/shared/contracts';
import { formatRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { http, orgPath } from '@/lib/api/client';
import { findCachedIssue } from '@/lib/api/issues';
import { dataKeys, useLabels, useMembers, useProjectOptions, useTeams } from '@/lib/api/org-data';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useRealtimeRoom } from '@/lib/realtime/provider';
import type { Activity, ActivityLookups } from './format';

export type ActivityEntityType = activityContract.ActivityFeedEntityType;

export const activityKeys = {
  all: (orgId: string) => ['org', orgId, 'activity'] as const,
  entity: (orgId: string, entityType: ActivityEntityType, entityId: string) =>
    ['org', orgId, 'activity', entityType, entityId] as const,
};

export const ACTIVITY_PAGE_SIZE = 50;

interface Page {
  data: Activity[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

/** History of an issue / project / document, newest first, one page at a time. */
export function useActivity(orgId: string, entityType: ActivityEntityType, entityId: string) {
  const query = useInfiniteQuery({
    queryKey: activityKeys.entity(orgId, entityType, entityId),
    initialPageParam: undefined as string | undefined,
    staleTime: 30_000,
    queryFn: ({ pageParam, signal }) =>
      http.get<Page>(
        orgPath(orgId, 'activity'),
        { entityType, entityId, limit: ACTIVITY_PAGE_SIZE, cursor: pageParam },
        signal,
      ),
    getNextPageParam: (last) =>
      last.pageInfo.hasMore ? (last.pageInfo.nextCursor ?? undefined) : undefined,
  });
  const entries = useMemo(() => query.data?.pages.flatMap((p) => p.data) ?? [], [query.data]);
  return { ...query, entries };
}

/** Realtime room whose events change an entity's history. */
export function activityRoom(entityType: ActivityEntityType, entityId: string): string {
  return formatRoom(entityType === 'document' ? 'doc' : entityType, entityId);
}

/** Events that never change history (reactions, typing). */
const IGNORED = /^comment\.reaction_|^typing$|^presence/;

/** Refetch an entity's history (debounced) when its room reports a change. */
export function useActivityRealtime(
  orgId: string,
  entityType: ActivityEntityType,
  entityId: string,
  room: string | null = activityRoom(entityType, entityId),
  options: { ignoreComments?: boolean } = {},
): void {
  const ignoreComments = !!options.ignoreComments;
  const qc = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useRealtimeRoom(room, (event: RealtimeEvent) => {
    if (IGNORED.test(event.type)) return;
    // Views that show comments themselves do not show "commented" history entries.
    if (ignoreComments && event.type.startsWith('comment.')) return;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      void qc.invalidateQueries({ queryKey: activityKeys.entity(orgId, entityType, entityId) });
    }, 400);
  });
}

type IssueRef = { identifier: string; title?: string };

/**
 * Name lookups for activity sentences from the shared reference data (members, labels,
 * projects, teams) and whatever else is cached (workflow states, milestones, custom fields,
 * issues). `issueRefs` adds issues the caller knows (parent, relations, sub-issues).
 */
export function useActivityLookups(issueRefs?: ReadonlyMap<string, IssueRef>): ActivityLookups {
  const qc = useQueryClient();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const { formatCalendarDate } = useI18n();
  const members = useMembers();
  const labels = useLabels();
  const projects = useProjectOptions();
  const teams = useTeams({ includeArchived: true });

  return useMemo<ActivityLookups>(() => {
    const byId = <T extends { id: string }>(
      list: readonly T[] | undefined,
      name: (x: T) => string,
    ) => new Map((list ?? []).map((x) => [x.id, name(x)]));
    const memberNames = new Map((members.data ?? []).map((m) => [m.userId, m.name]));
    const labelNames = byId(labels.data, (l) => l.name);
    const projectNames = byId(projects.data, (p) => p.name);
    const teamNames = byId(teams.data, (t) => t.name);

    /** Search cached arrays under a key prefix for an item with this id. */
    function cached<T extends { id: string }>(
      prefix: readonly unknown[],
      id: string,
      is: (x: unknown) => x is T,
    ): T | undefined {
      for (const [, data] of qc.getQueriesData({ queryKey: prefix })) {
        if (!Array.isArray(data)) continue;
        const hit = data.find((x) => is(x) && x.id === id);
        if (hit) return hit as T;
      }
      return undefined;
    }
    const isState = (x: unknown): x is workflowsContract.WorkflowState =>
      typeof x === 'object' && x !== null && 'teamId' in x && 'type' in x && 'position' in x;
    const isMilestone = (x: unknown): x is projectsContract.Milestone =>
      typeof x === 'object' && x !== null && 'projectId' in x && 'name' in x;
    const isCustomField = (x: unknown): x is teamsContract.CustomField =>
      typeof x === 'object' && x !== null && 'options' in x && 'type' in x;

    return {
      user: (id) => memberNames.get(id),
      label: (id) => labelNames.get(id),
      project: (id) => projectNames.get(id),
      team: (id) => teamNames.get(id),
      state: (id) => cached(dataKeys.teams(orgId), id, isState)?.name,
      milestone: (id) => cached(dataKeys.projects(orgId), id, isMilestone)?.name,
      customField: (id) => cached(dataKeys.customFields(orgId), id, isCustomField),
      issue: (id) => {
        const known = issueRefs?.get(id);
        if (known) return known;
        const issue = findCachedIssue(qc, orgId, id);
        return issue ? { identifier: issue.identifier, title: issue.title } : undefined;
      },
      formatDate: (d) => formatCalendarDate(d),
      href: (path) => orgUrl(org.slug, path),
    };
  }, [
    qc,
    orgId,
    org.slug,
    formatCalendarDate,
    members.data,
    labels.data,
    projects.data,
    teams.data,
    issueRefs,
  ]);
}
