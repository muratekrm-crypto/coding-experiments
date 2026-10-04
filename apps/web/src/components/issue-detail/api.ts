'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import type {
  attachmentsContract,
  issuesContract,
  teamsContract,
  UserSummary,
} from '@nexus/shared/contracts';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { issueKeys, scheduleIssueRefresh, type Issue, type IssueSummary } from '@/lib/api/issues';
import { dataKeys } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';

/** Issue page data: watchers, relations, issue-level attachments and custom field definitions. */

type Attachment = attachmentsContract.Attachment;
type RelationType = issuesContract.IssueRelationDirection;
export type CustomFieldDefinition = teamsContract.CustomField;

const detailKeys = {
  watchers: (orgId: string, issueId: string) =>
    [...issueKeys.all(orgId), 'watchers', issueId] as const,
  attachments: (orgId: string, issueId: string) =>
    [...issueKeys.all(orgId), 'attachments', issueId] as const,
  customFields: (orgId: string, teamId: string) =>
    [...dataKeys.customFields(orgId), 'issue', teamId] as const,
};

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

/**
 * Patch every cached detail copy of an issue (fields that do not bump the version). Fetches in
 * flight are cancelled first (awaited: a cancelled fetch reverts the cache asynchronously): a
 * response computed before this change must not land on top of it.
 */
async function patchIssueDetail(
  qc: QueryClient,
  orgId: string,
  issueId: string,
  fn: (issue: Issue) => Issue,
): Promise<void> {
  const prefix = [...issueKeys.all(orgId), 'detail'];
  await qc.cancelQueries({ queryKey: prefix });
  for (const [key, data] of qc.getQueriesData<Issue>({ queryKey: prefix })) {
    if (data && typeof data === 'object' && 'relations' in data && data.id === issueId)
      qc.setQueryData(key, fn(data));
  }
}

// ------------------------------------------------------------------------------ watchers

export function useWatchers(orgId: string, issueId: string, enabled = true) {
  return useQuery({
    queryKey: detailKeys.watchers(orgId, issueId),
    enabled,
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      http
        .get<{ data: UserSummary[] }>(
          orgPath(orgId, 'issues', issueId, 'watchers'),
          undefined,
          signal,
        )
        .then((r) => r.data),
  });
}

export function useToggleWatch(
  orgId: string,
  issue: Pick<Issue, 'id' | 'isWatching' | 'watcherCount'>,
) {
  const qc = useQueryClient();
  const t = useT();
  return useMutation({
    mutationFn: (watch: boolean) =>
      (watch
        ? http.put<{ data: { isWatching: boolean; watcherCount: number } }>(
            orgPath(orgId, 'issues', issue.id, 'watchers', 'me'),
          )
        : http.delete<{ data: { isWatching: boolean; watcherCount: number } }>(
            orgPath(orgId, 'issues', issue.id, 'watchers', 'me'),
          )
      ).then((r) => r.data),
    onMutate: async (watch) => {
      const before = { isWatching: issue.isWatching, watcherCount: issue.watcherCount };
      await patchIssueDetail(qc, orgId, issue.id, (i) => ({
        ...i,
        isWatching: watch,
        watcherCount: Math.max(0, i.watcherCount + (watch === i.isWatching ? 0 : watch ? 1 : -1)),
      }));
      return before;
    },
    onSuccess: (state) => {
      void patchIssueDetail(qc, orgId, issue.id, (i) => ({ ...i, ...state }));
      void qc.invalidateQueries({ queryKey: detailKeys.watchers(orgId, issue.id) });
    },
    onError: (err, _watch, before) => {
      if (before) void patchIssueDetail(qc, orgId, issue.id, (i) => ({ ...i, ...before }));
      toast.error(
        t('issues.detail.errors.watch', { message: messageOf(err, t('common.unknownError')) }),
      );
    },
  });
}

// ----------------------------------------------------------------------------- relations

export function useRelationMutations(orgId: string, issueId: string) {
  const qc = useQueryClient();
  const t = useT();
  return useMemo(
    () => ({
      async add(type: RelationType, related: IssueSummary): Promise<boolean> {
        const temp: Issue['relations'][number] = {
          id: crypto.randomUUID(),
          type,
          issue: {
            id: related.id,
            identifier: related.identifier,
            title: related.title,
            state: related.state,
          },
        };
        await patchIssueDetail(qc, orgId, issueId, (i) => ({
          ...i,
          relations: [...i.relations, temp],
        }));
        try {
          const res = await http.post<{ data: Issue['relations'][number] }>(
            orgPath(orgId, 'issues', issueId, 'relations'),
            { type, relatedIssueId: related.id },
          );
          await patchIssueDetail(qc, orgId, issueId, (i) => ({
            ...i,
            relations: i.relations.map((r) => (r.id === temp.id ? res.data : r)),
          }));
          return true;
        } catch (err) {
          await patchIssueDetail(qc, orgId, issueId, (i) => ({
            ...i,
            relations: i.relations.filter((r) => r.id !== temp.id),
          }));
          toast.error(
            t('issues.detail.errors.relation', {
              message: messageOf(err, t('common.unknownError')),
            }),
          );
          return false;
        } finally {
          scheduleIssueRefresh(qc, orgId, 300);
        }
      },
      async remove(relationId: string): Promise<boolean> {
        let removed: Issue['relations'] = [];
        await patchIssueDetail(qc, orgId, issueId, (i) => {
          removed = i.relations.filter((r) => r.id === relationId);
          return { ...i, relations: i.relations.filter((r) => r.id !== relationId) };
        });
        try {
          await http.delete(orgPath(orgId, 'issues', issueId, 'relations', relationId));
          return true;
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) return true;
          await patchIssueDetail(qc, orgId, issueId, (i) => ({
            ...i,
            relations: [...i.relations, ...removed],
          }));
          toast.error(
            t('issues.detail.errors.relation', {
              message: messageOf(err, t('common.unknownError')),
            }),
          );
          return false;
        } finally {
          scheduleIssueRefresh(qc, orgId, 300);
        }
      },
    }),
    [qc, orgId, issueId, t],
  );
}

// --------------------------------------------------------------------------- attachments

const ATTACHMENT_PAGES_MAX = 10;

export function useIssueAttachments(orgId: string, issueId: string) {
  return useQuery({
    queryKey: detailKeys.attachments(orgId, issueId),
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const all: Attachment[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < ATTACHMENT_PAGES_MAX; i++) {
        const res = await http.get<{
          data: Attachment[];
          pageInfo: { nextCursor: string | null; hasMore: boolean };
        }>(orgPath(orgId, 'issues', issueId, 'attachments'), { limit: 100, cursor }, signal);
        all.push(...res.data);
        if (!res.pageInfo.hasMore || !res.pageInfo.nextCursor) break;
        cursor = res.pageInfo.nextCursor;
      }
      return all;
    },
  });
}

/**
 * Add (or replace) an attachment in the issue's cached list. A list fetch already in flight
 * may predate the upload: it is cancelled (awaited) so it cannot drop the new file.
 */
export async function addIssueAttachment(
  qc: QueryClient,
  orgId: string,
  issueId: string,
  attachment: Attachment,
): Promise<void> {
  await qc.cancelQueries({ queryKey: detailKeys.attachments(orgId, issueId) });
  qc.setQueryData<Attachment[]>(detailKeys.attachments(orgId, issueId), (list) =>
    list
      ? list.some((a) => a.id === attachment.id)
        ? list.map((a) => (a.id === attachment.id ? attachment : a))
        : [...list, attachment]
      : list,
  );
}

export async function removeIssueAttachment(
  qc: QueryClient,
  orgId: string,
  issueId: string,
  attachmentId: string,
): Promise<void> {
  await qc.cancelQueries({ queryKey: detailKeys.attachments(orgId, issueId) });
  qc.setQueryData<Attachment[]>(detailKeys.attachments(orgId, issueId), (list) =>
    list?.filter((a) => a.id !== attachmentId),
  );
}

// ------------------------------------------------------------------------- custom fields

/** Org-wide custom fields plus the team's, in display order. */
export function useIssueCustomFields(orgId: string, teamId: string) {
  return useQuery({
    queryKey: detailKeys.customFields(orgId, teamId),
    staleTime: 60_000,
    queryFn: ({ signal }) =>
      http
        .get<{ data: CustomFieldDefinition[] }>(orgPath(orgId, 'custom-fields'), { teamId }, signal)
        .then((r) =>
          r.data
            .filter((f) => f.teamId === null || f.teamId === teamId)
            .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
        ),
  });
}
