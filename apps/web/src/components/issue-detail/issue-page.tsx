'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Archive, FileQuestion } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import type { Resource } from '@nexus/shared/authz';
import type { attachmentsContract } from '@nexus/shared/contracts';
import { formatRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { IssueTimeline } from '@/components/activity';
import {
  IssueActionsProvider,
  useIssueActionsController,
  type IssueDeleteHooks,
} from '@/components/issues';
import { useIssueShortcuts } from '@/components/issues/keyboard';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { ApiError } from '@/lib/api/client';
import {
  deletedIssuesFor,
  issueKeys,
  scheduleIssueRefresh,
  useIsIssueDeleted,
  useIssue,
  useIssueMutations,
  useIssueRealtime,
  type Issue,
} from '@/lib/api/issues';
import { useTeams } from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useRealtimeRoom, useRoomRevoked } from '@/lib/realtime/provider';
import { addIssueAttachment, removeIssueAttachment } from './api';
import { IssueAttachments } from './attachments';
import { IssueDescription } from './description';
import { IssueHeader } from './header';
import { IssueProperties } from './properties';
import { IssueRelations } from './relations';
import { SubIssues } from './sub-issues';
import { IssueTitle } from './title';

/** /[orgSlug]/issue/[identifier] — loads the issue (404 for unknown / foreign identifiers). */
export function IssuePage({ identifier }: { identifier: string }) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const { issue, isLoading, error, refetch } = useIssue(identifier);
  // Deleted by someone (issue/team room events): the team-room handler may already have removed
  // the issue from every cache, so the route identifier is checked too when nothing is shown.
  const shownDeleted = useIsIssueDeleted(issue?.id);
  const routeDeleted = useIsIssueDeleted(identifier);
  // The issue this user is deleting from its own page: while the request runs and until the
  // navigation lands, show a loading state instead of the (optimistically) missing issue.
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const shownId = issue?.id ?? null;
  const teamKey = issue?.team.key ?? null;

  const deleteHooks = useMemo<IssueDeleteHooks>(
    () => ({
      onStart: (deleting) => {
        if (deleting.id === shownId) setLeavingId(deleting.id);
      },
      onSuccess: (deleting) => {
        if (deleting.id !== shownId) return;
        // Back to the team's issue list (the issue may have moved: use its current team).
        router.replace(orgUrl(org.slug, orgRoutes.team(teamKey ?? deleting.team.key)));
      },
      onError: (deleting) => setLeavingId((id) => (id === deleting.id ? null : id)),
    }),
    [shownId, teamKey, router, org.slug],
  );

  useEffect(() => {
    if (issue) document.title = `${issue.identifier} ${issue.title} · ${org.name}`;
  }, [issue, org.name]);

  const deleted = issue ? shownDeleted : routeDeleted;
  let content: ReactNode;
  // The deleter leaves the page (no "deleted" or "not found" state in between).
  if (leavingId && (!issue || issue.id === leavingId))
    content = <IssueSkeleton label={t('issues.detail.deleting')} />;
  else if (isLoading && !deleted) content = <IssueSkeleton label={t('issues.detail.loading')} />;
  else if (!issue || deleted) {
    const notFound =
      deleted ||
      (error instanceof ApiError && (error.status === 404 || error.status === 400)) ||
      !error;
    content = (
      <div className="flex min-h-full flex-col">
        <PageHeader
          title={notFound ? t('issues.detail.notFound') : t('issues.detail.loadFailed')}
        />
        <EmptyState
          icon={<FileQuestion className="h-8 w-8" />}
          title={deleted ? t('issues.detail.deleted') : t('issues.detail.notFoundBody')}
          action={
            notFound ? (
              <Link
                href={orgUrl(org.slug, orgRoutes.myIssues())}
                className="text-sm text-accent underline"
              >
                {t('issues.detail.goToMyIssues')}
              </Link>
            ) : (
              <Button onClick={() => void refetch()}>{t('common.retry')}</Button>
            )
          }
        />
      </div>
    );
  } else {
    content = <IssueView key={issue.id} issue={issue} routeIdentifier={identifier} />;
  }
  // The provider wraps every state so its delete confirmation survives the issue disappearing.
  return <IssueActionsProvider deleteHooks={deleteHooks}>{content}</IssueActionsProvider>;
}

function IssueSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="flex min-h-full flex-col">
      <span className="sr-only">{label}</span>
      <div className="h-12 border-b border-border" />
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="flex flex-col gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

type IssueRoomData = {
  issue?: { id?: string; identifier?: string };
  attachment?: attachmentsContract.Attachment;
  attachmentId?: string;
  target?: { id?: string };
};

/** Live updates from the issue room: issue fields, moves (new identifier), deletion, files. */
function useIssueRoom(issue: Issue, routeIdentifier: string) {
  const qc = useQueryClient();
  const router = useRouter();
  const { org } = useOrg();
  const orgId = org.organizationId;
  // Opened through a former identifier (renamed team, moved issue) or the uuid: show the
  // current identifier in the address bar.
  useEffect(() => {
    if (issue.identifier.toLowerCase() !== routeIdentifier.toLowerCase())
      router.replace(orgUrl(org.slug, orgRoutes.issue(issue.identifier)) + window.location.hash);
  }, [issue.identifier, routeIdentifier, org.slug, router]);
  // Access lost (e.g. the issue moved into a team this person cannot see): drop the copy on
  // screen; the refetch answers 404 and the page shows "not found".
  useRoomRevoked(formatRoom('issue', issue.id), () => {
    void qc.resetQueries({ queryKey: issueKeys.detail(orgId, routeIdentifier) });
  });
  useRealtimeRoom(formatRoom('issue', issue.id), (event: RealtimeEvent) => {
    const data = (event.data ?? {}) as IssueRoomData;
    switch (event.type) {
      case 'issue.updated':
      case 'issue.archived':
      case 'issue.restored': {
        scheduleIssueRefresh(qc, orgId, 150);
        const next = data.issue?.identifier;
        if (next && next.toLowerCase() !== routeIdentifier.toLowerCase()) {
          // Moved to another team: follow it (the copy shows until the refetch lands).
          qc.setQueryData(issueKeys.detail(orgId, next), { ...issue, identifier: next });
          router.replace(orgUrl(org.slug, orgRoutes.issue(next)) + window.location.hash);
        }
        return;
      }
      case 'issue.deleted':
        deletedIssuesFor(qc).add({ id: issue.id, identifier: issue.identifier });
        return;
      case 'attachment.created':
        if (data.attachment && (!data.attachment.target || data.attachment.target.id === issue.id))
          void addIssueAttachment(qc, orgId, issue.id, data.attachment);
        return;
      case 'attachment.deleted':
        if (data.attachmentId && (!data.target?.id || data.target.id === issue.id))
          void removeIssueAttachment(qc, orgId, issue.id, data.attachmentId);
        return;
    }
  });
}

function IssueView({ issue, routeIdentifier }: { issue: Issue; routeIdentifier: string }) {
  const t = useT();
  const { org, can } = useOrg();
  const orgId = org.organizationId;
  const { user } = useAuth();
  const teams = useTeams({ includeArchived: true });
  const controller = useIssueActionsController();
  const m = useIssueMutations();
  const team = teams.data?.find((x) => x.id === issue.team.id);

  const resource: Resource = {
    kind: 'issue',
    team: {
      visibility: team?.visibility ?? 'public',
      teamRole: team?.myRole ?? null,
      archived: !!team?.archivedAt,
    },
    isCreator: !!user && issue.creator?.id === user.id,
    isAssignee: !!user && issue.assignee?.id === user.id,
  };
  const archived = issue.archivedAt !== null;
  const mayUpdate = can('update', resource);
  const canEdit = mayUpdate && !archived;
  const canComment = can('comment', resource);
  const readOnly = archived || !!team?.archivedAt;

  useIssueRealtime([issue.team.id]);
  useIssueRoom(issue, routeIdentifier);

  const open = (kind: 'status' | 'assignee' | 'priority' | 'labels') => () => {
    controller.openPicker(kind, [issue]);
    return true;
  };
  useIssueShortcuts(
    { s: open('status'), a: open('assignee'), p: open('priority'), l: open('labels') },
    canEdit,
  );

  const issueRefs = useMemo(() => {
    const map = new Map<string, { identifier: string; title?: string }>();
    if (issue.parent)
      map.set(issue.parent.id, { identifier: issue.parent.identifier, title: issue.parent.title });
    for (const r of issue.relations)
      map.set(r.issue.id, { identifier: r.issue.identifier, title: r.issue.title });
    return map;
  }, [issue.parent, issue.relations]);
  const excludeParentIds = useMemo(() => [issue.id], [issue.id]);

  return (
    <div className="flex min-h-full flex-col">
      <IssueHeader orgId={orgId} issue={issue} />
      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 content-start gap-x-10 gap-y-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
          {archived ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-3 rounded-md border border-warning/50 bg-warning-soft px-3 py-2 text-sm"
            >
              <Archive aria-hidden="true" className="h-4 w-4 shrink-0 text-warning" />
              <p className="min-w-0 flex-1">
                <span className="font-medium text-fg">{t('issues.detail.archived.title')}</span>{' '}
                <span className="text-fg-muted">{t('issues.detail.archived.body')}</span>
              </p>
              {mayUpdate ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void m.setArchived(issue, false).catch(() => undefined)}
                >
                  {t('issues.detail.archived.restore')}
                </Button>
              ) : null}
            </div>
          ) : null}
          <IssueTitle issue={issue} canEdit={canEdit} />
          <IssueDescription orgId={orgId} issue={issue} canEdit={canEdit} />
          <SubIssues issue={issue} canEdit={canEdit} />
          <IssueRelations orgId={orgId} issue={issue} canEdit={canEdit} />
          <IssueAttachments orgId={orgId} issueId={issue.id} canEdit={canEdit && canComment} />
        </div>
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="flex flex-col gap-3 lg:sticky lg:top-4">
            <IssueProperties
              orgId={orgId}
              issue={issue}
              canEdit={canEdit}
              excludeParentIds={excludeParentIds}
            />
            {canEdit ? (
              <p className="hidden text-xs text-fg-subtle lg:block">
                {t('issues.detail.shortcutsHint')}
              </p>
            ) : null}
          </div>
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <IssueTimeline
            orgId={orgId}
            issueId={issue.id}
            canComment={canComment}
            readOnly={readOnly}
            commentLink={(commentId) =>
              orgUrl(org.slug, orgRoutes.issue(issue.identifier, { commentId }))
            }
            issueRefs={issueRefs}
          />
        </div>
      </div>
    </div>
  );
}
