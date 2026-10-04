'use client';

import { isUuid } from '@nexus/shared';
import type {
  activityContract,
  issuesContract,
  Member,
  teamsContract,
} from '@nexus/shared/contracts';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useOrgId } from '../org/org-provider';
import { http, orgPath } from './client';
import { useMembers, useTeams } from './org-data';

/**
 * People profiles. The member itself comes from the shared (cached, realtime-refreshed) member
 * list; teams, assigned issues and recent activity are fetched per profile with the viewer's
 * permissions (private teams the viewer cannot read never appear).
 */
export const peopleKeys = {
  all: (orgId: string) => ['org', orgId, 'people'] as const,
  person: (orgId: string, userId: string) => ['org', orgId, 'people', userId] as const,
  issues: (orgId: string, userId: string) => ['org', orgId, 'people', userId, 'issues'] as const,
  activity: (orgId: string, userId: string) =>
    ['org', orgId, 'people', userId, 'activity'] as const,
  teamMembers: (orgId: string, teamId: string) =>
    ['org', orgId, 'people', 'team-members', teamId] as const,
};

interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

export type PersonTeam = teamsContract.Team & { teamRole: teamsContract.TeamMember['role'] };

/** The member with `userId`, or `notFound` once the member list has loaded without them. */
export function usePerson(userId: string): {
  member: Member | undefined;
  isLoading: boolean;
  isError: boolean;
  notFound: boolean;
} {
  const members = useMembers();
  const valid = isUuid(userId);
  const member = valid ? members.data?.find((m) => m.userId === userId) : undefined;
  return {
    member,
    isLoading: valid && members.isLoading,
    isError: members.isError,
    notFound: !valid || (members.isSuccess && !member),
  };
}

/** Readable teams the person belongs to (one members request per team, cached). */
export function usePersonTeams(userId: string, enabled = true) {
  const orgId = useOrgId();
  const teams = useTeams();
  const list = teams.data ?? [];
  const results = useQueries({
    queries: list.map((team) => ({
      queryKey: peopleKeys.teamMembers(orgId, team.id),
      enabled,
      staleTime: 60_000,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        http
          .get<Page<teamsContract.TeamMember>>(
            orgPath(orgId, 'teams', team.id, 'members'),
            { limit: 100 },
            signal,
          )
          .then((r) => r.data),
    })),
  });
  const data: PersonTeam[] = [];
  list.forEach((team, i) => {
    const m = results[i]?.data?.find((x) => x.userId === userId);
    if (m) data.push({ ...team, teamRole: m.role });
  });
  return {
    data,
    isLoading: teams.isLoading || results.some((r) => r.isLoading),
  };
}

export function usePersonIssues(userId: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: peopleKeys.issues(orgId, userId),
    enabled,
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      http.get<Page<issuesContract.IssueSummary>>(
        orgPath(orgId, 'issues'),
        {
          assigneeId: userId,
          stateTypes: ['backlog', 'unstarted', 'started'],
          sort: 'updatedAt',
          order: 'desc',
          limit: 25,
        },
        signal,
      ),
  });
}

/** The person's recent actions among the org's recent activity the viewer can read. */
export function usePersonActivity(userId: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: peopleKeys.activity(orgId, userId),
    enabled,
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      http
        .get<Page<activityContract.Activity>>(
          orgPath(orgId, 'activity', 'recent'),
          { limit: 100 },
          signal,
        )
        .then((r) => r.data.filter((a) => a.actor?.id === userId).slice(0, 15)),
  });
}

/** "14:05" in `timeZone` (null for an unknown zone). */
export function localTime(timeZone: string, locale: string, now: Date = new Date()): string | null {
  try {
    return new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone }).format(now);
  } catch {
    return null;
  }
}
