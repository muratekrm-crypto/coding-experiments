'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { LayoutDashboard, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { Badge, EmptyState, Skeleton, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useCreateDashboard,
  useDashboards,
  useDashboardsRealtime,
  useDeleteDashboard,
  useUpdateDashboard,
  type Dashboard,
} from '@/lib/api/dashboards';
import { useAuth } from '@/lib/auth/auth-provider';
import { useRegisterCommands } from '@/lib/hooks/use-commands';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { OverviewTiles } from './overview-tiles';

export function DashboardList() {
  const { t, formatRelative } = useI18n();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const list = useDashboards();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Dashboard | null>(null);
  const [deleting, setDeleting] = useState<Dashboard | null>(null);
  const remove = useDeleteDashboard();
  useDashboardsRealtime(user?.id);
  const canCreate = can('create', { kind: 'dashboard', isOwner: true, shared: false });

  useEffect(() => {
    document.title = `${t('dashboards.title')} · ${t('common.appName')}`;
  }, [t]);

  useRegisterCommands(
    canCreate
      ? [
          {
            id: 'dashboards:new',
            title: t('dashboards.new'),
            group: t('dashboards.title'),
            icon: <Plus className="h-4 w-4" />,
            run: () => setCreating(true),
          },
        ]
      : [],
  );

  const items = list.data ?? [];
  return (
    <div className="flex flex-col">
      <PageHeader
        title={t('dashboards.title')}
        icon={<LayoutDashboard className="h-4 w-4" />}
        actions={
          canCreate ? (
            <Button
              size="sm"
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreating(true)}
            >
              {t('dashboards.new')}
            </Button>
          ) : null
        }
      />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-4 sm:p-6">
        <OverviewTiles />
        <section aria-labelledby="dashboards-heading" className="flex flex-col gap-3">
          <h2 id="dashboards-heading" className="text-sm font-semibold">
            {t('dashboards.title')}
          </h2>
          {list.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          ) : list.isError ? (
            <EmptyState
              title={t('dashboards.loadError')}
              action={
                <Button variant="secondary" onClick={() => void list.refetch()}>
                  {t('common.retry')}
                </Button>
              }
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<LayoutDashboard className="h-8 w-8" />}
              title={t('dashboards.emptyTitle')}
              body={t('dashboards.emptyBody')}
              action={
                canCreate ? (
                  <Button
                    variant="primary"
                    leftIcon={<Plus className="h-4 w-4" />}
                    onClick={() => setCreating(true)}
                  >
                    {t('dashboards.new')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((d) => {
                const resource = {
                  kind: 'dashboard' as const,
                  isOwner: d.isOwner,
                  shared: d.shared,
                };
                const canUpdate = can('update', resource);
                const canDelete = can('delete', resource);
                return (
                  <li
                    key={d.id}
                    className="relative flex flex-col gap-2 rounded-xl border border-border bg-surface p-4 hover:border-border-strong"
                  >
                    <div className="flex items-start gap-2">
                      <Link
                        href={orgUrl(org.slug, orgRoutes.dashboard(d.id))}
                        className="min-w-0 flex-1 truncate font-medium after:absolute after:inset-0 after:rounded-xl hover:underline"
                      >
                        {d.name}
                      </Link>
                      {canUpdate || canDelete ? (
                        <Menu>
                          <MenuTrigger asChild>
                            <IconButton
                              size="icon-sm"
                              className="relative z-10"
                              label={t('dashboards.actionsFor', { name: d.name })}
                              icon={<MoreHorizontal className="h-4 w-4" />}
                            />
                          </MenuTrigger>
                          <MenuContent align="end">
                            {canUpdate ? (
                              <MenuItem
                                icon={<Pencil className="h-4 w-4" />}
                                onSelect={() => setRenaming(d)}
                              >
                                {t('dashboards.rename')}
                              </MenuItem>
                            ) : null}
                            {canDelete ? (
                              <MenuItem
                                destructive
                                icon={<Trash2 className="h-4 w-4" />}
                                onSelect={() => setDeleting(d)}
                              >
                                {t('dashboards.delete')}
                              </MenuItem>
                            ) : null}
                          </MenuContent>
                        </Menu>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                      <Badge tone={d.shared ? 'accent' : 'neutral'}>
                        {d.shared ? t('dashboards.sharedBadge') : t('dashboards.personalBadge')}
                      </Badge>
                      <span>{t('dashboards.widgetCount', { count: d.widgets.length })}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-fg-subtle">
                      {d.owner ? (
                        <>
                          <Avatar
                            name={d.owner.name}
                            src={d.owner.avatarUrl}
                            id={d.owner.id}
                            size={18}
                            decorative
                          />
                          <span className="truncate">
                            {t('dashboards.ownedBy', { name: d.owner.name })}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      ) : null}
                      <time dateTime={d.updatedAt}>
                        {t('dashboards.updated', { when: formatRelative(d.updatedAt) })}
                      </time>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {creating ? <CreateDialog onClose={() => setCreating(false)} /> : null}
      {renaming ? <RenameDialog dashboard={renaming} onClose={() => setRenaming(null)} /> : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('dashboards.deleteTitle', { name: deleting?.name ?? '' })}
        body={t('dashboards.deleteBody')}
        confirmLabel={t('dashboards.delete')}
        pending={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              toast.success(t('dashboards.deleted'));
            },
            onError: (err) =>
              toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
          })
        }
      />
    </div>
  );
}

function CreateDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { org, can } = useOrg();
  const router = useRouter();
  const formId = useId();
  const create = useCreateDashboard();
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canShare = can('create', { kind: 'dashboard', isOwner: true, shared: true });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t('common.required'));
      return;
    }
    create.mutate(
      { name: name.trim(), shared },
      {
        onSuccess: (d) => {
          toast.success(t('dashboards.created'));
          onClose();
          router.push(`${orgUrl(org.slug, orgRoutes.dashboard(d.id))}?edit=1`);
        },
        onError: (err) =>
          setError(
            err instanceof ApiError
              ? (err.fieldErrors().name ?? err.message)
              : t('common.unknownError'),
          ),
      },
    );
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t('dashboards.new')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={create.isPending}>
            {t('common.create')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t('dashboards.name')} required error={error}>
          <Input
            value={name}
            autoFocus
            maxLength={120}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </Field>
        {canShare ? (
          <div className="flex items-start gap-3">
            <Switch id={`${formId}-shared`} checked={shared} onCheckedChange={setShared} />
            <div className="flex flex-col">
              <label htmlFor={`${formId}-shared`} className="text-sm font-medium">
                {t('dashboards.shared')}
              </label>
              <p className="text-xs text-fg-muted">{t('dashboards.sharedHint')}</p>
            </div>
          </div>
        ) : null}
      </form>
    </Dialog>
  );
}

function RenameDialog({ dashboard, onClose }: { dashboard: Dashboard; onClose: () => void }) {
  const { t } = useI18n();
  const formId = useId();
  const update = useUpdateDashboard(dashboard.id);
  const [name, setName] = useState(dashboard.name);
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t('common.required'));
      return;
    }
    update.mutate(
      { name: name.trim() },
      {
        onSuccess: () => {
          toast.success(t('dashboards.saved'));
          onClose();
        },
        onError: (err) =>
          setError(err instanceof ApiError ? err.message : t('common.unknownError')),
      },
    );
  };
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t('dashboards.renameTitle')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={update.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit}>
        <Field label={t('dashboards.name')} required error={error}>
          <Input
            value={name}
            autoFocus
            maxLength={120}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </Field>
      </form>
    </Dialog>
  );
}
