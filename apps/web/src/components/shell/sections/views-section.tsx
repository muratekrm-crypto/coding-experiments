'use client';

import { Bookmark, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { useSavedViews, useViewsRealtime } from '@/lib/api/views';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';

/** Views listed before "Show all". */
export const SIDEBAR_VIEWS_LIMIT = 6;

/**
 * Sidebar "Saved views": every view the user saved or that is shared with them, wherever it
 * was created (team pages, project Issues tabs, My issues). Hidden while there are none.
 */
export function ViewsSection() {
  const t = useT();
  const { org } = useOrg();
  const pathname = usePathname() ?? '';
  const headingId = useId();
  const listId = useId();
  const [showAll, setShowAll] = useState(false);
  useViewsRealtime();
  const views = useSavedViews();
  const list = views.data ?? [];
  if (list.length === 0) return null;
  const visible = showAll ? list : list.slice(0, SIDEBAR_VIEWS_LIMIT);
  return (
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-0.5">
      <h2
        id={headingId}
        className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle"
      >
        {t('issues.views.sidebarTitle')}
      </h2>
      <ul id={listId} className="flex flex-col gap-0.5">
        {visible.map((v) => {
          const href = orgUrl(org.slug, orgRoutes.view(v.id));
          const active = pathname === href;
          return (
            <li key={v.id}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1 text-sm',
                  active
                    ? 'bg-surface-hover font-medium text-fg'
                    : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                )}
              >
                <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{v.name}</span>
                {v.shared ? (
                  <>
                    <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="sr-only">{t('issues.views.sharedBadge')}</span>
                  </>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {list.length > SIDEBAR_VIEWS_LIMIT ? (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={listId}
          onClick={() => setShowAll((s) => !s)}
          className="rounded-md px-2 py-1 text-left text-xs text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          {showAll
            ? t('issues.views.showFewer')
            : t('issues.views.showAll', { count: list.length })}
        </button>
      ) : null}
    </div>
  );
}
