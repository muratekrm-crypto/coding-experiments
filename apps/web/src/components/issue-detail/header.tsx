'use client';

import { Bell, BellOff, ChevronRight, Link2 } from 'lucide-react';
import Link from 'next/link';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { AvatarStack } from '@/components/conversation';
import { IssueActionsMenu, StatusIcon } from '@/components/issues';
import { Button, IconButton } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import type { Issue } from '@/lib/api/issues';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useToggleWatch, useWatchers } from './api';

/**
 * Top bar of the issue page: breadcrumbs (team › parent › identifier), copy link, the watch
 * toggle with watcher avatars and count, and the issue actions menu.
 */
export function IssueHeader({ orgId, issue }: { orgId: string; issue: Issue }) {
  const t = useT();
  const { org } = useOrg();
  const watchers = useWatchers(orgId, issue.id, issue.watcherCount > 0);
  const toggle = useToggleWatch(orgId, issue);
  const href = orgUrl(org.slug, orgRoutes.issue(issue.identifier));

  const copyLink = () => {
    void navigator.clipboard
      .writeText(window.location.origin + href)
      .then(() => toast.success(t('issues.detail.linkCopied')))
      .catch(() => toast.error(t('issues.actions.copyFailed')));
  };

  return (
    <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-border px-4 py-2 sm:px-6">
      <nav aria-label={t('issues.detail.breadcrumb')} className="min-w-0 flex-1">
        <ol className="flex min-w-0 flex-wrap items-center gap-1 text-sm text-fg-muted">
          <li className="flex min-w-0 items-center gap-1">
            <Link
              href={orgUrl(org.slug, orgRoutes.team(issue.team.key))}
              className="truncate hover:text-fg hover:underline"
            >
              {issue.team.name}
            </Link>
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          </li>
          {issue.parent ? (
            <li className="flex min-w-0 items-center gap-1">
              <Link
                href={orgUrl(org.slug, orgRoutes.issue(issue.parent.identifier))}
                className="flex min-w-0 items-center gap-1 hover:text-fg hover:underline"
                title={issue.parent.title}
              >
                <StatusIcon
                  type={issue.parent.state.type}
                  color={issue.parent.state.color}
                  decorative
                />
                <span className="font-mono text-xs">{issue.parent.identifier}</span>
                <span className="hidden max-w-[12rem] truncate sm:inline">
                  {issue.parent.title}
                </span>
              </Link>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            </li>
          ) : null}
          <li>
            <span aria-current="page" className="font-mono text-xs text-fg">
              {issue.identifier}
            </span>
          </li>
        </ol>
      </nav>
      <div className="flex items-center gap-1">
        {issue.watcherCount > 0 && watchers.data?.length ? (
          <AvatarStack users={watchers.data} max={3} size={20} className="mr-1" />
        ) : null}
        <Button
          size="sm"
          variant={issue.isWatching ? 'secondary' : 'ghost'}
          aria-pressed={issue.isWatching}
          aria-label={`${t('issues.detail.watchLabel')} (${t('issues.detail.watchers', { count: issue.watcherCount })})`}
          leftIcon={
            issue.isWatching ? (
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
            )
          }
          disabled={toggle.isPending}
          onClick={() => toggle.mutate(!issue.isWatching)}
        >
          <span aria-hidden="true">
            {issue.isWatching ? t('issues.detail.watching') : t('issues.detail.watch')}
            <span className="ml-1 tabular-nums text-fg-muted">{issue.watcherCount}</span>
          </span>
        </Button>
        <IconButton
          size="icon-sm"
          label={t('issues.detail.copyLink')}
          icon={<Link2 className="h-4 w-4" />}
          onClick={copyLink}
        />
        <IssueActionsMenu issue={issue} tabIndex={0} />
      </div>
    </div>
  );
}
