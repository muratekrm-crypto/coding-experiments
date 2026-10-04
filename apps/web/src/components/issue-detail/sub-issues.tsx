'use client';

import { Link2, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import {
  AssigneeAvatar,
  IssueIdentifier,
  openQuickCreate,
  PickerPopover,
  StatePicker,
  StatusIcon,
} from '@/components/issues';
import { useIssueSearchOptions } from '@/components/issues/pickers/pickers';
import { Button, IconButton } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { useIssueList, useIssueMutations, type Issue, type IssueSummary } from '@/lib/api/issues';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';

/** Fraction of completed sub-issues, 0..1 (0 when there are none). */
export function progressOf(p: { completed: number; total: number }): number {
  if (p.total <= 0) return 0;
  return Math.min(1, Math.max(0, p.completed / p.total));
}

/**
 * Sub-issues with progress: create one (quick create pre-filled with parent + team), adopt an
 * existing issue (search), change a sub-issue's status, or detach one (unset its parent).
 */
export function SubIssues({ issue, canEdit }: { issue: Issue; canEdit: boolean }) {
  const t = useT();
  const { org } = useOrg();
  const m = useIssueMutations();
  const headingId = useId();
  const [query, setQuery] = useState('');
  const list = useIssueList({
    filters: { parentId: issue.id },
    sort: 'createdAt',
    order: 'asc',
  });
  const subs = list.issues;
  const exclude = useMemo(
    () => [issue.id, ...(issue.parent ? [issue.parent.id] : []), ...subs.map((s) => s.id)],
    [issue.id, issue.parent, subs],
  );
  const search = useIssueSearchOptions(query, exclude);
  const done = subs.filter((s) => s.state.type === 'completed' || s.state.type === 'canceled');
  // The live list once loaded (realtime-refreshed), the issue's counts until then.
  const progress = list.data
    ? { completed: done.length, total: subs.length }
    : { completed: issue.subIssues.completed, total: issue.subIssues.total };
  const parentRef = {
    id: issue.id,
    identifier: issue.identifier,
    title: issue.title,
    state: issue.state,
  };

  const adopt = (sub: IssueSummary) =>
    void m
      .update(sub, { parentId: issue.id }, { parent: parentRef })
      .then(() => toast.success(t('issues.detail.subIssues.added', { identifier: sub.identifier })))
      .catch(() => undefined);
  const detach = (sub: IssueSummary) =>
    void m
      .update(sub, { parentId: null })
      .then(() =>
        toast.success(t('issues.detail.subIssues.removed', { identifier: sub.identifier })),
      )
      .catch(() => undefined);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={headingId} className="text-sm font-medium">
          {t('issues.detail.subIssues.title')}
        </h2>
        {progress.total > 0 ? (
          <span className="flex items-center gap-2 text-xs text-fg-muted">
            <span
              role="progressbar"
              aria-label={t('issues.detail.subIssues.progressLabel')}
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.completed}
              aria-valuetext={t('issues.detail.subIssues.progress', progress)}
              className="h-1.5 w-20 overflow-hidden rounded-full bg-border"
            >
              <span
                className="block h-full rounded-full bg-success"
                style={{ width: `${Math.round(progressOf(progress) * 100)}%` }}
              />
            </span>
            {t('issues.detail.subIssues.progress', progress)}
          </span>
        ) : null}
        {canEdit ? (
          <span className="ml-auto flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => openQuickCreate({ parentId: issue.id, teamId: issue.team.id })}
            >
              {t('issues.detail.subIssues.add')}
            </Button>
            <PickerPopover
              label={t('issues.detail.subIssues.search')}
              options={search.options}
              loading={search.isLoading}
              filter={false}
              query={query}
              onQueryChange={setQuery}
              align="end"
              onSelect={(v) => {
                const picked = search.issues.find((i) => i.id === v);
                if (picked) adopt(picked);
              }}
              trigger={
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  {t('issues.detail.subIssues.addExisting')}
                </Button>
              }
            />
          </span>
        ) : null}
      </div>
      {list.isLoading ? (
        <Skeleton className="h-8 w-full" />
      ) : list.isError ? (
        <p role="alert" className="text-sm text-danger">
          {t('issues.detail.subIssues.loadFailed')}
        </p>
      ) : subs.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('issues.detail.subIssues.empty')}</p>
      ) : (
        <ul
          aria-label={t('issues.detail.subIssues.list', { identifier: issue.identifier })}
          className="flex flex-col divide-y divide-border rounded-lg border border-border"
        >
          {subs.map((sub) => (
            <li key={sub.id} className="flex min-w-0 items-center gap-2 px-2 py-1.5 text-sm">
              {canEdit ? (
                <StatePicker
                  compact
                  teamId={sub.team.id}
                  value={sub.state.id}
                  onChange={(s) =>
                    s.id !== sub.state.id &&
                    void m.update(sub, { stateId: s.id }).catch(() => undefined)
                  }
                  trigger={
                    <button
                      type="button"
                      aria-label={`${t('issues.fields.state')}: ${sub.state.name} (${sub.identifier})`}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-surface-hover"
                    >
                      <StatusIcon type={sub.state.type} color={sub.state.color} decorative />
                    </button>
                  }
                />
              ) : (
                <StatusIcon type={sub.state.type} color={sub.state.color} label={sub.state.name} />
              )}
              <IssueIdentifier identifier={sub.identifier} />
              <Link
                href={orgUrl(org.slug, orgRoutes.issue(sub.identifier))}
                className="min-w-0 flex-1 truncate hover:underline"
              >
                {sub.title}
              </Link>
              <AssigneeAvatar user={sub.assignee} size={18} />
              {canEdit ? (
                <IconButton
                  size="icon-sm"
                  label={t('issues.detail.subIssues.remove', { identifier: sub.identifier })}
                  icon={<X className="h-3.5 w-3.5" />}
                  onClick={() => detach(sub)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
