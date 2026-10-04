'use client';

import { useIsMutating } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  Check,
  CloudOff,
  Copy,
  FolderInput,
  History,
  Link2,
  ListTree,
  Loader2,
  MoreHorizontal,
  Star,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { Badge } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  titleMutationKey,
  useDocumentAction,
  useMoveDocument,
  useSpace,
  useToggleFavorite,
  type DocumentDetail,
} from '@/lib/api/docs';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import type { ProviderSnapshot, YjsDocProvider } from '@/lib/realtime/yjs-provider';
import { cn } from '@/lib/utils/cn';
import { DocIcon } from './doc-icon';
import { MoveDialog } from './move-dialog';
import { PageTree } from './page-tree';
import { PresenceAvatars } from './presence';
import { VersionsPanel } from './versions-panel';

export type SaveState = 'saved' | 'saving' | 'offline' | 'offlinePending' | 'connecting';

/** What the "Saving…/Saved/Offline" indicator shows (pure; unit tested). */
export function saveStateOf(state: ProviderSnapshot | null, titleSaving: boolean): SaveState {
  if (!state) return titleSaving ? 'saving' : 'saved';
  if (state.status === 'offline') return state.unsaved ? 'offlinePending' : 'offline';
  if (state.status !== 'synced') return state.hasSynced && state.unsaved ? 'saving' : 'connecting';
  return state.unsaved || titleSaving ? 'saving' : 'saved';
}

function SaveIndicator({ state }: { state: SaveState }) {
  const t = useT();
  const offline = state === 'offline' || state === 'offlinePending';
  return (
    <span
      data-testid="save-state"
      data-state={state}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap text-xs',
        offline ? 'text-warning' : 'text-fg-subtle',
      )}
    >
      {offline ? (
        <CloudOff aria-hidden="true" className="h-3.5 w-3.5" />
      ) : state === 'saved' ? (
        <Check aria-hidden="true" className="h-3.5 w-3.5" />
      ) : (
        <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
      )}
      {t(`docs.save.${state}`)}
      {/* Connectivity changes are announced; routine saving is not (too chatty). */}
      <span className="sr-only" role="status">
        {offline ? t('docs.save.offlineAnnouncement') : ''}
      </span>
    </span>
  );
}

export function Breadcrumbs({
  doc,
}: {
  doc: Pick<DocumentDetail, 'spaceId' | 'breadcrumbs' | 'title' | 'icon' | 'kind'>;
}) {
  const t = useT();
  const { org } = useOrg();
  const space = useSpace(doc.spaceId);
  return (
    <nav aria-label={t('docs.page.breadcrumbs')} className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-1 text-sm text-fg-muted">
        <li className="flex min-w-0 shrink items-center">
          <Link
            href={orgUrl(org.slug, orgRoutes.space(doc.spaceId))}
            className="truncate rounded px-1 hover:bg-surface-hover hover:text-fg"
          >
            {space.data
              ? `${space.data.icon ? `${space.data.icon} ` : ''}${space.data.name}`
              : t('docs.space.label')}
          </Link>
        </li>
        {doc.breadcrumbs.map((b) => (
          <li key={b.id} className="hidden min-w-0 shrink items-center sm:flex">
            <span aria-hidden="true" className="px-0.5 text-fg-subtle">
              /
            </span>
            <Link
              href={orgUrl(org.slug, orgRoutes.doc(b.id))}
              className="truncate rounded px-1 hover:bg-surface-hover hover:text-fg"
            >
              {b.icon ? `${b.icon} ` : ''}
              {b.title || t('docs.untitled')}
            </Link>
          </li>
        ))}
        <li className="flex min-w-0 shrink items-center">
          <span aria-hidden="true" className="px-0.5 text-fg-subtle">
            /
          </span>
          <span
            aria-current="page"
            className="flex min-w-0 items-center gap-1 truncate px-1 text-fg"
          >
            <DocIcon icon={doc.icon} kind={doc.kind} />
            <span className="truncate">{doc.title || t('docs.untitled')}</span>
          </span>
        </li>
      </ol>
    </nav>
  );
}

/**
 * Top bar of a page or database: breadcrumbs, presence, save state and page actions
 * (favorite, history, copy link, duplicate, move, archive/restore, delete).
 */
export function DocTopBar({
  doc,
  provider = null,
  state = null,
  showVersions = true,
}: {
  doc: DocumentDetail;
  provider?: YjsDocProvider | null;
  state?: ProviderSnapshot | null;
  showVersions?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const favorite = useToggleFavorite();
  const action = useDocumentAction();
  const move = useMoveDocument();
  const space = useSpace(doc.spaceId);
  const titleSaving = useIsMutating({ mutationKey: titleMutationKey(doc.id) }) > 0;
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const archived = doc.archivedAt !== null;
  const canEdit = doc.permissions.canEdit;
  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('common.unknownError'));

  const copyLink = async () => {
    const url = `${window.location.origin}${orgUrl(org.slug, orgRoutes.doc(doc.id))}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('docs.page.linkCopied'));
    } catch {
      toast.error(t('docs.page.linkCopyFailed'));
    }
  };

  return (
    <header className="sticky top-0 z-10 flex min-h-12 items-center gap-2 border-b border-border bg-bg/95 px-3 py-1.5 backdrop-blur sm:px-4">
      <IconButton
        label={t('docs.page.showPages')}
        icon={<ListTree className="h-4 w-4" />}
        className="md:hidden"
        onClick={() => setPagesOpen(true)}
      />
      <Breadcrumbs doc={doc} />
      <div className="flex shrink-0 items-center gap-1.5">
        <PresenceAvatars provider={provider} />
        {!canEdit || archived ? (
          <Badge>{archived ? t('docs.page.archivedBadge') : t('docs.page.readOnly')}</Badge>
        ) : (
          <SaveIndicator state={saveStateOf(state, titleSaving)} />
        )}
        <IconButton
          label={doc.isFavorite ? t('docs.page.unfavorite') : t('docs.page.favorite')}
          aria-pressed={doc.isFavorite}
          icon={<Star className={cn('h-4 w-4', doc.isFavorite && 'fill-current text-warning')} />}
          onClick={() => favorite.mutate({ docId: doc.id, favorite: !doc.isFavorite })}
        />
        {showVersions ? (
          <IconButton
            label={t('docs.versions.title')}
            icon={<History className="h-4 w-4" />}
            className="hidden sm:inline-flex"
            onClick={() => setVersionsOpen(true)}
          />
        ) : null}
        <Menu modal={false}>
          <MenuTrigger asChild>
            <IconButton
              label={t('docs.page.actions')}
              icon={<MoreHorizontal className="h-4 w-4" />}
            />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem icon={<Link2 className="h-4 w-4" />} onSelect={() => void copyLink()}>
              {t('docs.page.copyLink')}
            </MenuItem>
            {showVersions ? (
              <MenuItem
                icon={<History className="h-4 w-4" />}
                onSelect={() => setVersionsOpen(true)}
              >
                {t('docs.versions.title')}
              </MenuItem>
            ) : null}
            {canEdit && !archived ? (
              <>
                {doc.kind === 'page' ? (
                  <MenuItem
                    icon={<Copy className="h-4 w-4" />}
                    onSelect={() =>
                      action.mutate(
                        { doc, action: 'duplicate' },
                        {
                          onSuccess: (copy) => {
                            toast.success(t('docs.page.duplicated'));
                            if (copy) router.push(orgUrl(org.slug, orgRoutes.doc(copy.id)));
                          },
                          onError: fail,
                        },
                      )
                    }
                  >
                    {t('docs.page.duplicate')}
                  </MenuItem>
                ) : null}
                <MenuItem
                  icon={<FolderInput className="h-4 w-4" />}
                  onSelect={() => setMoveOpen(true)}
                >
                  {t('docs.page.moveTo')}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  icon={<Archive className="h-4 w-4" />}
                  onSelect={() =>
                    action.mutate(
                      { doc, action: 'archive' },
                      { onSuccess: () => toast.success(t('docs.page.archived')), onError: fail },
                    )
                  }
                >
                  {t('docs.page.archive')}
                </MenuItem>
              </>
            ) : null}
            {archived && canEdit ? (
              <MenuItem
                icon={<ArchiveRestore className="h-4 w-4" />}
                onSelect={() =>
                  action.mutate(
                    { doc, action: 'restore' },
                    { onSuccess: () => toast.success(t('docs.page.restored')), onError: fail },
                  )
                }
              >
                {t('docs.page.restore')}
              </MenuItem>
            ) : null}
            {doc.permissions.canDelete ? (
              <MenuItem
                destructive
                icon={<Trash2 className="h-4 w-4" />}
                onSelect={() => setDeleteOpen(true)}
              >
                {t('docs.page.delete')}
              </MenuItem>
            ) : null}
          </MenuContent>
        </Menu>
      </div>

      {showVersions ? (
        <VersionsPanel
          docId={doc.id}
          open={versionsOpen}
          onOpenChange={setVersionsOpen}
          canEdit={canEdit && !archived}
        />
      ) : null}
      {moveOpen ? (
        <MoveDialog
          doc={doc}
          open
          onOpenChange={setMoveOpen}
          onMove={(target) => {
            setMoveOpen(false);
            move.mutate(
              {
                doc,
                toSpaceId: target.spaceId,
                toParentId: target.parentId,
                afterId: target.afterId,
              },
              { onSuccess: () => toast.success(t('docs.move.done')), onError: fail },
            );
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('docs.page.deleteTitle', { title: doc.title || t('docs.untitled') })}
        body={
          doc.kind === 'database' ? t('docs.page.deleteDatabaseBody') : t('docs.page.deleteBody')
        }
        confirmLabel={t('docs.page.deleteConfirm')}
        pending={action.isPending}
        onConfirm={() =>
          action.mutate(
            { doc, action: 'delete' },
            {
              onSuccess: () => {
                setDeleteOpen(false);
                toast.success(t('docs.page.deleted'));
                router.push(orgUrl(org.slug, orgRoutes.space(doc.spaceId)));
              },
              onError: fail,
            },
          )
        }
      />
      <Dialog
        open={pagesOpen}
        onOpenChange={setPagesOpen}
        title={space.data?.name ?? t('docs.space.label')}
      >
        <PageTree
          spaceId={doc.spaceId}
          label={t('docs.tree.label', { space: space.data?.name ?? '' })}
          canEdit={!!space.data?.permissions.canCreateDocuments && !space.data?.archivedAt}
          activeDocId={doc.id}
          expandIds={doc.breadcrumbs.map((b) => b.id)}
          onNavigate={() => setPagesOpen(false)}
        />
      </Dialog>
    </header>
  );
}
