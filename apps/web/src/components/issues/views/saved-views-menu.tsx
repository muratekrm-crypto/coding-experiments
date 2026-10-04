'use client';

import { Bookmark, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu as DM } from 'radix-ui';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { useSavedViews, useViewsRealtime, type SavedView } from '@/lib/api/views';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';

/** Where a view was saved: a team, a project, or org-wide (My issues and other unscoped lists). */
export type SavedViewsScope = { teamId: string } | { projectId: string } | { orgWide: true };

/** Views saved in `scope` (the API filters team / project; org-wide = neither set). */
export function viewsInScope(views: readonly SavedView[], scope: SavedViewsScope): SavedView[] {
  if ('teamId' in scope) return views.filter((v) => v.teamId === scope.teamId);
  if ('projectId' in scope) return views.filter((v) => v.projectId === scope.projectId);
  return views.filter((v) => v.teamId === null && v.projectId === null);
}

/**
 * "Views" menu listing the saved views of a surface, so a view is found where it was saved:
 * the team header, a project's Issues tab, My issues. Own and shared views both appear.
 */
export function SavedViewsMenu({ scope }: { scope: SavedViewsScope }) {
  const t = useT();
  const { org } = useOrg();
  const teamId = 'teamId' in scope ? scope.teamId : undefined;
  const projectId = 'projectId' in scope ? scope.projectId : undefined;
  useViewsRealtime(teamId);
  const query = useSavedViews(teamId ? { teamId } : projectId ? { projectId } : {});
  const views = viewsInScope(query.data ?? [], scope);
  return (
    <DM.Root>
      <DM.Trigger asChild>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          <span className="hidden sm:inline">{t('issues.views.views')}</span>
          <span className="sr-only sm:hidden">{t('issues.team.viewsMenu')}</span>
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </Button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-50 max-h-80 min-w-56 overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-card"
        >
          {views.length === 0 ? (
            <p className="px-2 py-1.5 text-sm text-fg-muted">
              {query.isLoading ? t('common.loading') : t('issues.views.noViews')}
            </p>
          ) : (
            views.map((v) => (
              <DM.Item key={v.id} asChild>
                <Link
                  href={orgUrl(org.slug, orgRoutes.view(v.id))}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-surface-hover"
                >
                  <Bookmark className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
                  <span className="flex-1 truncate">{v.name}</span>
                  {v.shared ? (
                    <span className="text-xs text-fg-subtle">{t('issues.views.sharedBadge')}</span>
                  ) : null}
                </Link>
              </DM.Item>
            ))
          )}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}
