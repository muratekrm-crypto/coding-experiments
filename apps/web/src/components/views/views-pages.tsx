'use client';

import { Globe, Lock, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTeams } from '@/lib/api/hooks/org';
import { useSavedViewActions, useSavedViews } from '@/lib/api/hooks/issues';
import { toastError } from '@/lib/errors';
import { formatRelative } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { IssuesView } from '../issues/issues-view';
import { PageHeader } from '../shell/page-header';
import { IconButton } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { EmptyState, Skeleton } from '../ui/misc';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../ui/menu';
import { configToParams } from './save-view-dialog';

export function ViewsListPage() {
  const { t, locale } = useI18n();
  const orgPath = useOrgPath();
  const views = useSavedViews();
  return (
    <>
      <PageHeader title={t('nav.views')} />
      <div className="mx-auto max-w-3xl p-6">
        {views.isPending ? (
          <Skeleton className="h-24" />
        ) : (views.data ?? []).length === 0 ? (
          <EmptyState title={t('views.emptyTitle')} description={t('views.emptyDescription')} />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {(views.data ?? []).map((v) => (
              <li key={v.id}>
                <Link
                  href={orgPath(`/views/${v.id}`)}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-surface"
                >
                  {v.shared ? (
                    <Globe className="h-4 w-4 text-subtle" aria-label={t('views.shared')} />
                  ) : (
                    <Lock className="h-4 w-4 text-subtle" aria-label={t('views.private')} />
                  )}
                  <span className="flex-1 font-medium">{v.name}</span>
                  <span className="text-xs text-subtle">{formatRelative(v.updatedAt, locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function SavedViewPage({ viewId }: { viewId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const orgPath = useOrgPath();
  const { me } = useOrgContext();
  const confirm = useConfirm();
  const views = useSavedViews();
  const teams = useTeams();
  const actions = useSavedViewActions();
  const view = views.data?.find((v) => v.id === viewId);
  if (views.isPending) return <Skeleton className="m-6 h-24" />;
  if (!view)
    return (
      <EmptyState title={t('common.notFound')} description={t('common.notFoundDescription')} />
    );
  const team = view.teamId ? teams.data?.find((x) => x.id === view.teamId) : undefined;
  const teamIds = view.teamId ? [view.teamId] : (teams.data ?? []).map((x) => x.id);
  const mine = view.ownerId === me.id;
  return (
    <>
      <PageHeader
        title={view.name}
        crumbs={[{ label: t('nav.views'), href: orgPath('/views') }]}
        actions={
          mine ? (
            <Menu>
              <MenuTrigger asChild>
                <IconButton label={t('common.more')}>
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </MenuTrigger>
              <MenuContent align="end">
                <MenuItem
                  onSelect={() =>
                    actions.update.mutate(
                      { id: view.id, shared: !view.shared },
                      { onError: (e) => toastError(e, t) },
                    )
                  }
                >
                  {view.shared ? t('views.makePrivate') : t('views.shareWithOrg')}
                </MenuItem>
                <MenuItem
                  danger
                  onSelect={async () => {
                    if (
                      !(await confirm({
                        title: t('views.deleteTitle', { name: view.name }),
                        danger: true,
                        confirmLabel: t('common.delete'),
                      }))
                    )
                      return;
                    actions.remove.mutate(view.id, {
                      onSuccess: () => router.push(orgPath('/views')),
                      onError: (e) => toastError(e, t),
                    });
                  }}
                >
                  {t('common.delete')}
                </MenuItem>
              </MenuContent>
            </Menu>
          ) : null
        }
      />
      <IssuesView
        key={view.id}
        fixed={configToParams(view.config)}
        teamIds={teamIds}
        defaultLayout={view.config.layout}
        allowSaveView={false}
        {...(team ? { team } : {})}
      />
    </>
  );
}
