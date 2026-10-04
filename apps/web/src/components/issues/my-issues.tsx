'use client';

import { CircleDot, Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/misc';
import type { IssueFilterValues } from '@/lib/api/issues';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { IssuesView } from './issues-view';
import { openQuickCreate } from './quick-create-bus';
import { BASE_VIEW_STATE, type IssueViewState } from './view-state';

type Tab = 'assigned' | 'created';
const SCOPES: Record<Tab, IssueFilterValues> = {
  assigned: { assigneeId: 'me' },
  created: { creatorId: 'me' },
};
const LOCKED: Record<Tab, Array<keyof IssueFilterValues>> = {
  assigned: ['assigneeId'],
  created: ['creatorId'],
};
const DEFAULTS: IssueViewState = {
  ...BASE_VIEW_STATE,
  group: 'stateType',
  sort: 'priority',
  order: 'asc',
  columns: [...BASE_VIEW_STATE.columns, 'team'],
};

/**
 * My issues: Assigned / Created tabs (the issues API has no "subscribed" filter). Tabs are
 * links (`?tab=created`) so the URL stays shareable; switching tabs resets the filters.
 */
export function MyIssues() {
  const t = useT();
  const { org } = useOrg();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab: Tab = params.get('tab') === 'created' ? 'created' : 'assigned';

  useEffect(() => {
    document.title = `${t('issues.myIssues.title')} · ${org.name}`;
  }, [t, org.name]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={t('issues.myIssues.title')}
        icon={<CircleDot className="h-4 w-4" />}
        actions={
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => openQuickCreate()}
          >
            {t('issues.newIssue')}
          </Button>
        }
      />
      <nav
        aria-label={t('issues.myIssues.tabsLabel')}
        className="border-b border-border px-2 sm:px-4"
      >
        <ul className="flex gap-1">
          {(['assigned', 'created'] as const).map((key) => (
            <li key={key}>
              <Link
                href={key === 'assigned' ? pathname : `${pathname}?tab=created`}
                aria-current={tab === key ? 'page' : undefined}
                className={cn(
                  '-mb-px inline-block border-b-2 px-3 py-2 text-sm font-medium',
                  tab === key
                    ? 'border-accent text-fg'
                    : 'border-transparent text-fg-muted hover:text-fg',
                )}
              >
                {t(`issues.myIssues.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <IssuesView
        key={tab}
        defaults={DEFAULTS}
        scope={SCOPES[tab]}
        locked={LOCKED[tab]}
        label={`${t('issues.myIssues.title')}: ${t(`issues.myIssues.${tab}`)}`}
        empty={
          <EmptyState
            icon={<CircleDot className="h-8 w-8" />}
            title={
              tab === 'assigned'
                ? t('issues.myIssues.emptyAssigned')
                : t('issues.myIssues.emptyCreated')
            }
          />
        }
      />
    </div>
  );
}
