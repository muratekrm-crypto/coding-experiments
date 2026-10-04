'use client';

import { Bookmark, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { DropdownMenu as DM } from 'radix-ui';
import { useEffect, useId, useMemo, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { PageHeader } from '@/components/shell/page-header';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, EmptyState, Switch } from '@/components/ui/misc';
import { PageSpinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useTeams } from '@/lib/api/org-data';
import {
  useDeleteView,
  useSavedView,
  useUpdateView,
  useViewsRealtime,
  type SavedView,
} from '@/lib/api/views';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { IssuesView } from '../issues-view';
import { useIssueViewState } from '../use-view-state';
import { configToViewState, viewConfigDiffers, viewStateToConfig } from '../view-state';

/**
 * A saved view: its configuration is the page default; changes made with the filter bar /
 * display options live in the URL until "Save changes" (owner, or admins for shared views).
 */
export function SavedViewPage({ viewId }: { viewId: string }) {
  const t = useT();
  const view = useSavedView(viewId);
  useViewsRealtime(view.data?.teamId);
  if (view.isLoading) return <PageSpinner />;
  if (!view.data) {
    return (
      <div className="flex h-full flex-col">
        <PageHeader title={t('issues.views.notFound')} />
        <EmptyState
          icon={<Bookmark className="h-8 w-8" />}
          title={t('issues.views.notFound')}
          body={
            view.error instanceof ApiError && view.error.status !== 404
              ? view.error.message
              : t('issues.views.notFoundBody')
          }
        />
      </div>
    );
  }
  return <ViewContent view={view.data} />;
}

function ViewContent({ view }: { view: SavedView }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const { org, can } = useOrg();
  const teams = useTeams();
  const update = useUpdateView(view.id);
  const remove = useDeleteView(view.id);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const defaults = useMemo(() => configToViewState(view.config), [view.config]);
  const [state] = useIssueViewState(defaults);
  const dirty = viewConfigDiffers(state, defaults);
  const canEdit = can('update', { kind: 'savedView', isOwner: view.isOwner, shared: view.shared });
  const canDelete = can('delete', {
    kind: 'savedView',
    isOwner: view.isOwner,
    shared: view.shared,
  });
  const team = teams.data?.find((x) => x.id === view.teamId);
  const scope = useMemo(
    () => (view.projectId ? { projectId: view.projectId } : undefined),
    [view.projectId],
  );

  useEffect(() => {
    document.title = `${view.name} · ${org.name}`;
  }, [view.name, org.name]);

  const save = (patch: Parameters<typeof update.mutate>[0], after?: () => void) =>
    update.mutate(patch, {
      onSuccess: () => {
        toast.success(t('issues.views.updated'));
        after?.();
      },
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
    });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={view.name}
        icon={<Bookmark className="h-4 w-4" />}
        actions={
          <>
            {dirty && canEdit ? (
              <>
                <span className="hidden text-xs text-fg-muted sm:inline" role="status">
                  {t('issues.views.unsaved')}
                </span>
                <Button size="sm" variant="ghost" onClick={() => router.replace(pathname)}>
                  {t('issues.views.discard')}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  loading={update.isPending}
                  onClick={() =>
                    save({ config: viewStateToConfig(state) }, () => router.replace(pathname))
                  }
                >
                  {t('issues.views.saveChanges')}
                </Button>
              </>
            ) : null}
            {canEdit ? <ShareToggle view={view} onChange={(shared) => save({ shared })} /> : null}
            {canEdit || canDelete ? (
              <DM.Root>
                <DM.Trigger asChild>
                  <IconButton
                    label={t('issues.actions.menu')}
                    icon={<MoreHorizontal className="h-4 w-4" />}
                  />
                </DM.Trigger>
                <DM.Portal>
                  <DM.Content
                    align="end"
                    sideOffset={4}
                    className="z-50 min-w-44 rounded-lg border border-border bg-surface p-1 shadow-card"
                  >
                    {canEdit ? (
                      <DM.Item
                        onSelect={() => setRenaming(true)}
                        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-surface-hover"
                      >
                        <Pencil className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
                        {t('issues.views.rename')}
                      </DM.Item>
                    ) : null}
                    {canDelete ? (
                      <DM.Item
                        onSelect={() => setDeleting(true)}
                        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-danger outline-none data-[highlighted]:bg-surface-hover"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('issues.views.delete')}
                      </DM.Item>
                    ) : null}
                  </DM.Content>
                </DM.Portal>
              </DM.Root>
            ) : null}
          </>
        }
      >
        <Badge>
          {view.shared ? t('issues.views.sharedBadge') : t('issues.views.personalBadge')}
        </Badge>
        {team ? <Badge>{team.name}</Badge> : null}
        {!view.isOwner && view.owner ? (
          <span className="text-xs text-fg-muted">
            {t('issues.views.ownedBy', { name: view.owner.name })}
          </span>
        ) : null}
      </PageHeader>
      <IssuesView
        defaults={defaults}
        teamId={view.teamId}
        scope={scope}
        label={view.name}
        saveView={false}
      />
      <RenameDialog
        open={renaming}
        onOpenChange={setRenaming}
        name={view.name}
        pending={update.isPending}
        onSave={(name) => save({ name }, () => setRenaming(false))}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('issues.views.deleteTitle', { name: view.name })}
        body={view.shared ? t('issues.views.deleteBody') : t('issues.views.deleteBodyPersonal')}
        confirmLabel={t('issues.views.delete')}
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(t('issues.views.deleted'));
              router.replace(
                orgUrl(org.slug, team ? orgRoutes.team(team.key) : orgRoutes.myIssues()),
              );
            },
            onError: (err) =>
              toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
          })
        }
      />
    </div>
  );
}

function ShareToggle({ view, onChange }: { view: SavedView; onChange: (shared: boolean) => void }) {
  const t = useT();
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-xs text-fg-muted">
        {t('issues.views.share')}
      </label>
      <Switch id={id} checked={view.shared} onCheckedChange={onChange} />
    </div>
  );
}

function RenameDialog({
  open,
  onOpenChange,
  name,
  pending,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  pending: boolean;
  onSave: (name: string) => void;
}) {
  const t = useT();
  const [value, setValue] = useState(name);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setValue(name);
        onOpenChange(o);
      }}
      title={t('issues.views.renameTitle')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            loading={pending}
            disabled={!value.trim()}
            onClick={() => onSave(value.trim())}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onSave(value.trim());
        }}
      >
        <Field label={t('issues.views.name')} required>
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={120}
            autoFocus
          />
        </Field>
      </form>
    </Dialog>
  );
}
