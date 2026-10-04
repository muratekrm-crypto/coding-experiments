'use client';

import { isUuid, orgRoutes, orgUrl } from '@nexus/shared';
import { dashboardsContract } from '@nexus/shared/contracts';
import { ArrowLeft, LayoutDashboard, Pencil, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useDashboard,
  useDashboardsRealtime,
  useTeamDataInvalidation,
  useUpdateDashboard,
  type Dashboard,
  type Widget,
} from '@/lib/api/dashboards';
import { useTeams } from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import { useRegisterCommands } from '@/lib/hooks/use-commands';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { DashboardGrid } from './dashboard-grid';
import { appendItem, compact } from './grid';
import { WidgetDialog } from './widget-dialog';
import {
  DEFAULT_SIZES,
  applyGrid,
  newWidgetId,
  sameLayout,
  toGrid,
  toInput,
  widgetTitle,
} from './widget-model';

function TeamDataListener({ teamId }: { teamId: string }) {
  useTeamDataInvalidation(teamId);
  return null;
}

/** Keep widget data fresh: issue events in the viewer's teams invalidate it. */
export function DashboardDataRealtime() {
  const teams = useTeams();
  return (
    <>
      {(teams.data ?? [])
        .filter((team) => team.myRole !== null)
        .map((team) => (
          <TeamDataListener key={team.id} teamId={team.id} />
        ))}
    </>
  );
}

export function DashboardView({ dashboardId }: { dashboardId: string }) {
  const { t } = useI18n();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = useDashboard(dashboardId);
  const update = useUpdateDashboard(dashboardId);
  const [draft, setDraft] = useState<Widget[] | null>(null);
  const [dialog, setDialog] = useState<{ widgetId?: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  useDashboardsRealtime(user?.id);

  const dashboard = q.data;
  const editing = draft !== null;
  const canEdit = dashboard
    ? can('update', { kind: 'dashboard', isOwner: dashboard.isOwner, shared: dashboard.shared })
    : false;

  useEffect(() => {
    if (dashboard)
      document.title = `${dashboard.name} · ${t('dashboards.title')} · ${t('common.appName')}`;
  }, [dashboard, t]);

  // ?edit=1 (after creating a dashboard) opens edit mode once the dashboard is loaded.
  const wantsEdit = searchParams.get('edit') === '1';
  const [autoEdited, setAutoEdited] = useState(false);
  if (wantsEdit && !autoEdited && dashboard && canEdit && draft === null) {
    setAutoEdited(true);
    setDraft(dashboard.widgets);
  }

  const startEdit = (d: Dashboard) => setDraft(d.widgets);
  const cancel = () => setDraft(null);

  const save = (d: Dashboard, widgets: Widget[]) =>
    update.mutate(
      { widgets: widgets.map(toInput), expectedUpdatedAt: d.updatedAt },
      {
        onSuccess: () => {
          setDraft(null);
          toast.success(t('dashboards.saved'));
          if (wantsEdit)
            router.replace(orgUrl(org.slug, orgRoutes.dashboard(d.id)), { scroll: false });
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 409) {
            toast.error(t('dashboards.edit.conflict'));
            setDraft(null);
            void q.refetch();
          } else {
            toast.error(err instanceof ApiError ? err.message : t('common.unknownError'));
          }
        },
      },
    );

  useRegisterCommands(
    dashboard && canEdit && !editing
      ? [
          {
            id: `dashboard:edit:${dashboard.id}`,
            title: t('dashboards.edit.start'),
            group: t('dashboards.title'),
            icon: <Pencil className="h-4 w-4" />,
            run: () => startEdit(dashboard),
          },
        ]
      : [],
  );

  if (q.isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:p-6" aria-busy="true">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-3 md:grid-cols-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }
  if (!dashboard) {
    const notFound =
      !isUuid(dashboardId) ||
      (q.error instanceof ApiError && [400, 403, 404].includes(q.error.status));
    return (
      <>
        <PageHeader title={notFound ? t('dashboards.notFoundTitle') : t('dashboards.loadError')} />
        <EmptyState
          icon={<LayoutDashboard className="h-8 w-8" />}
          title={notFound ? t('dashboards.notFoundTitle') : t('dashboards.loadError')}
          body={notFound ? t('dashboards.notFoundBody') : undefined}
          action={
            notFound ? (
              <Link
                href={orgUrl(org.slug, orgRoutes.dashboards())}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg"
              >
                {t('dashboards.back')}
              </Link>
            ) : (
              <Button variant="secondary" onClick={() => void q.refetch()}>
                {t('common.retry')}
              </Button>
            )
          }
        />
      </>
    );
  }

  const widgets = draft ?? dashboard.widgets;
  const dirty = draft !== null && !sameLayout(draft, dashboard.widgets);
  const editingWidget = dialog?.widgetId
    ? widgets.find((w) => w.id === dialog.widgetId)
    : undefined;

  const addOrUpdate = (value: Pick<Widget, 'type' | 'config'> & { title?: string }) => {
    if (!draft) return;
    if (editingWidget) {
      const next = draft.map((w) =>
        w.id === editingWidget.id ? ({ ...w, ...value, title: value.title ?? null } as Widget) : w,
      );
      setDraft(next);
    } else {
      if (draft.length >= dashboardsContract.DASHBOARD_WIDGETS_MAX) {
        toast.error(
          t('dashboards.edit.maxWidgets', { max: dashboardsContract.DASHBOARD_WIDGETS_MAX }),
        );
        return;
      }
      const id = newWidgetId();
      const size = DEFAULT_SIZES[value.type];
      const widget = { id, ...value, layout: { x: 0, y: 0, ...size } } as Widget;
      const items = appendItem(toGrid(draft), { id, x: 0, y: 0, ...size });
      const next = applyGrid([...draft, widget], items);
      setDraft(next);
      setAnnouncement(t('dashboards.edit.added', { title: widgetTitle(t, widget) }));
    }
    setDialog(null);
  };

  const remove = (id: string) => {
    if (!draft) return;
    const w = draft.find((x) => x.id === id);
    const rest = draft.filter((x) => x.id !== id);
    setDraft(applyGrid(rest, compact(toGrid(rest))));
    if (w) setAnnouncement(t('dashboards.edit.removed', { title: widgetTitle(t, w) }));
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        title={dashboard.name}
        icon={<LayoutDashboard className="h-4 w-4" />}
        actions={
          editing ? (
            <>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setDialog({})}
              >
                {t('dashboards.edit.addWidget')}
              </Button>
              <Button size="sm" variant="ghost" onClick={cancel} disabled={update.isPending}>
                {t('dashboards.edit.cancel')}
              </Button>
              <Button
                size="sm"
                variant="primary"
                loading={update.isPending}
                disabled={!dirty}
                onClick={() => save(dashboard, draft)}
              >
                {t('dashboards.edit.save')}
              </Button>
            </>
          ) : canEdit ? (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={() => startEdit(dashboard)}
            >
              {t('dashboards.edit.start')}
            </Button>
          ) : null
        }
      >
        <Link
          href={orgUrl(org.slug, orgRoutes.dashboards())}
          className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t('dashboards.back')}
        </Link>
        <Badge>
          {dashboard.shared ? t('dashboards.sharedBadge') : t('dashboards.personalBadge')}
        </Badge>
      </PageHeader>
      <DashboardDataRealtime />

      <div className="flex flex-col gap-3 p-4 sm:p-6">
        {editing ? (
          <p className="rounded-md border border-dashed border-border-strong bg-bg-subtle px-3 py-2 text-sm text-fg-muted">
            {t('dashboards.edit.editing')}
          </p>
        ) : null}
        {widgets.length === 0 ? (
          <EmptyState
            icon={<LayoutDashboard className="h-8 w-8" />}
            title={t('dashboards.noWidgetsTitle')}
            body={canEdit ? t('dashboards.noWidgetsBody') : undefined}
            action={
              canEdit ? (
                editing ? (
                  <Button
                    variant="primary"
                    leftIcon={<Plus className="h-4 w-4" />}
                    onClick={() => setDialog({})}
                  >
                    {t('dashboards.edit.addWidget')}
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    leftIcon={<Pencil className="h-4 w-4" />}
                    onClick={() => startEdit(dashboard)}
                  >
                    {t('dashboards.edit.start')}
                  </Button>
                )
              ) : undefined
            }
          />
        ) : (
          <DashboardGrid
            widgets={widgets}
            editing={editing}
            onChange={setDraft}
            onAnnounce={setAnnouncement}
            onConfigure={(id) => setDialog({ widgetId: id })}
            onRemove={remove}
          />
        )}
      </div>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {dialog ? (
        <WidgetDialog
          key={dialog.widgetId ?? 'new'}
          open
          onOpenChange={(o) => !o && setDialog(null)}
          widget={editingWidget}
          onSubmit={addOrUpdate}
        />
      ) : null}
    </div>
  );
}
