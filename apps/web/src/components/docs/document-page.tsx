'use client';

import type { AttachmentDto, DocumentDetail } from '@nexus/shared/schemas';
import { useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  History,
  ImagePlus,
  MessageSquare,
  MoreHorizontal,
  SmilePlus,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api/client';
import {
  restoreFromTrash,
  useDocActions,
  useDocument,
  useDocumentComments,
  useFavoriteToggle,
  useSpaces,
} from '@/lib/api/hooks/docs';
import { qk } from '@/lib/api/keys';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { useTopic } from '@/lib/realtime/react';
import { CommentThread } from '../comments/comment-thread';
import { DatabaseView } from '../databases/database-view';
import { CollaborativeEditor } from '../editor/collaborative-editor';
import { PageHeader } from '../shell/page-header';
import { Button, IconButton } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '../ui/menu';
import { EmptyState, Skeleton } from '../ui/misc';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { COVER_GRADIENTS, coverStyle, PAGE_EMOJI, type CoverGradient } from './doc-meta';
import { DocsTreeButton } from './docs-layout';
import { MoveDocumentDialog } from './move-dialog';
import { VersionsPanel } from './versions-panel';

type Panel = 'comments' | 'history' | null;

const TITLE_SAVE_DELAY_MS = 600;

/** Page title: saved shortly after typing stops and on blur; Enter moves into the body. */
function DocTitle({ doc, editable }: { doc: DocumentDetail; editable: boolean }) {
  const { t } = useI18n();
  const { slug } = useOrgContext();
  const qc = useQueryClient();
  const { update } = useDocActions();
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = draft ?? doc.title;

  const save = (title: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (title === doc.title) return;
    update.mutate({ id: doc.id, title }, { onError: (err) => toast.error(errorMessage(err, t)) });
  };
  // Grow with the text (one row per wrapped line).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      readOnly={!editable}
      placeholder={t('docs.untitled')}
      aria-label={t('docs.titleLabel')}
      maxLength={500}
      onFocus={() => setDraft(doc.title)}
      onChange={(e) => {
        const next = e.target.value.replace(/\n/g, ' ');
        setDraft(next);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => save(next), TITLE_SAVE_DELAY_MS);
      }}
      onBlur={() => {
        if (draft !== null) {
          // Show the new title right away; the request confirms it.
          qc.setQueryData<DocumentDetail>(qk.document(slug, doc.id), (d) =>
            d ? { ...d, title: draft } : d,
          );
          save(draft);
        }
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          const body = e.currentTarget
            .closest('[data-doc-root]')
            ?.querySelector<HTMLElement>('.ProseMirror');
          body?.focus();
        }
      }}
      className="w-full resize-none overflow-hidden bg-transparent text-3xl font-bold leading-tight tracking-tight text-fg outline-none placeholder:text-subtle/70 sm:text-4xl"
    />
  );
}

function IconPicker({ doc, editable }: { doc: DocumentDetail; editable: boolean }) {
  const { t } = useI18n();
  const { update } = useDocActions();
  const [open, setOpen] = useState(false);
  const setIcon = (icon: string | null) =>
    update.mutate(
      { id: doc.id, icon },
      {
        onSuccess: () => setOpen(false),
        onError: (err) => toast.error(errorMessage(err, t)),
      },
    );
  const emoji = doc.icon && !doc.icon.startsWith('lucide:') ? doc.icon : null;
  if (!editable) {
    return emoji ? (
      <span aria-hidden="true" className="text-5xl leading-none">
        {emoji}
      </span>
    ) : null;
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {emoji ? (
          <button
            type="button"
            aria-label={t('docs.changeIcon')}
            className="rounded-lg p-1 text-5xl leading-none hover:bg-surface-2"
          >
            {emoji}
          </button>
        ) : (
          <Button variant="ghost" size="sm" className="text-subtle">
            <SmilePlus className="h-4 w-4" aria-hidden="true" />
            {t('docs.addIcon')}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2">
        <div role="group" aria-label={t('docs.chooseIcon')} className="grid grid-cols-8 gap-0.5">
          {PAGE_EMOJI.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setIcon(e)}
              aria-pressed={emoji === e}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-md text-lg hover:bg-surface-2',
                emoji === e && 'bg-accent-soft',
              )}
            >
              {e}
            </button>
          ))}
        </div>
        {emoji ? (
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full justify-center"
            onClick={() => setIcon(null)}
          >
            {t('docs.removeIcon')}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function CoverPicker({ doc, trigger }: { doc: DocumentDetail; trigger: React.ReactNode }) {
  const { t } = useI18n();
  const { slug } = useOrgContext();
  const { update } = useDocActions();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const setCover = (cover: DocumentDetail['cover']) =>
    update.mutate(
      { id: doc.id, cover },
      {
        onSuccess: () => setOpen(false),
        onError: (err) => toast.error(errorMessage(err, t)),
      },
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="end">
        <p className="mb-2 text-xs font-medium text-subtle">{t('docs.gradients')}</p>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(COVER_GRADIENTS) as CoverGradient[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setCover({ type: 'gradient', value: g })}
              aria-label={t(`docs.coverNames.${g}`)}
              aria-pressed={doc.cover?.type === 'gradient' && doc.cover.value === g}
              className="h-10 rounded-md ring-offset-2 ring-offset-canvas aria-pressed:ring-2 aria-pressed:ring-accent"
              style={{ backgroundImage: COVER_GRADIENTS[g] }}
            />
          ))}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setUploading(true);
            try {
              const form = new FormData();
              form.append('file', file);
              const att = await api.upload<AttachmentDto>(`/orgs/${slug}/attachments`, form, {
                targetType: 'DOCUMENT',
                targetId: doc.id,
              });
              setCover({ type: 'attachment', attachmentId: att.id });
            } catch (err) {
              toast.error(errorMessage(err, t));
            } finally {
              setUploading(false);
            }
          }}
        />
        <div className="mt-3 flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            loading={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('docs.uploadCover')}
          </Button>
          {doc.cover ? (
            <Button size="sm" variant="ghost" onClick={() => setCover(null)}>
              {t('docs.removeCover')}
            </Button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CommentsPanel({ doc }: { doc: DocumentDetail }) {
  const { slug } = useOrgContext();
  const comments = useDocumentComments(doc.id, true);
  return (
    <div className="p-4">
      {comments.isPending ? (
        <Skeleton className="h-20" />
      ) : (
        <CommentThread
          comments={comments.data ?? []}
          target={{ kind: 'document', id: doc.id }}
          cacheKey={qk.documentComments(slug, doc.id)}
          canComment={doc.viewerPermissions.comment}
        />
      )}
    </div>
  );
}

function DocMenu({
  doc,
  canWrite,
  onMove,
}: {
  doc: DocumentDetail;
  canWrite: boolean;
  onMove: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const orgPath = useOrgPath();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const { slug } = useOrgContext();
  const { createPage, duplicate, archive, remove } = useDocActions();
  const onError = (err: unknown) => toast.error(errorMessage(err, t));
  const title = doc.title || t('docs.untitled');
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton label={t('docs.pageActions')} size="icon-sm" variant="ghost">
          <MoreHorizontal className="h-4 w-4" />
        </IconButton>
      </MenuTrigger>
      <MenuContent align="end">
        {canWrite && doc.kind === 'PAGE' && !doc.archivedAt ? (
          <MenuItem
            onSelect={() =>
              createPage.mutate(
                { spaceId: doc.spaceId, parentId: doc.id },
                { onSuccess: (d) => router.push(orgPath(`/docs/${d.id}`)), onError },
              )
            }
          >
            {t('docs.addSubpage')}
          </MenuItem>
        ) : null}
        {canWrite && !doc.archivedAt ? (
          <>
            <MenuItem
              onSelect={() =>
                duplicate.mutate(doc.id, {
                  onSuccess: (copy) => {
                    toast.success(t('docs.duplicated'));
                    router.push(orgPath(`/docs/${copy.id}`));
                  },
                  onError,
                })
              }
            >
              {t('docs.duplicate')}
            </MenuItem>
            <MenuItem onSelect={onMove}>{t('docs.move')}…</MenuItem>
          </>
        ) : null}
        <MenuItem
          onSelect={() => {
            void navigator.clipboard
              .writeText(window.location.href)
              .then(() => toast.success(t('docs.linkCopied')));
          }}
        >
          {t('docs.copyLink')}
        </MenuItem>
        {canWrite ? (
          <MenuItem
            onSelect={() =>
              archive.mutate(
                { id: doc.id, archived: !doc.archivedAt },
                {
                  onSuccess: () =>
                    toast.success(doc.archivedAt ? t('docs.unarchived') : t('docs.archivedToast')),
                  onError,
                },
              )
            }
          >
            {doc.archivedAt ? t('docs.unarchive') : t('common.archive')}
          </MenuItem>
        ) : null}
        {doc.viewerPermissions.delete ? (
          <>
            <MenuSeparator />
            <MenuItem
              danger
              onSelect={async () => {
                const ok = await confirm({
                  title: t('docs.deleteTitle', { title }),
                  description: t('docs.deleteBody'),
                  confirmLabel: t('docs.delete'),
                  danger: true,
                });
                if (!ok) return;
                remove.mutate(doc.id, {
                  onSuccess: () => {
                    router.push(orgPath('/docs'));
                    toast.success(t('docs.deleted'), {
                      action: {
                        label: t('docs.undo'),
                        onClick: () => {
                          restoreFromTrash(qc, slug, doc.id).then(
                            () => router.push(orgPath(`/docs/${doc.id}`)),
                            onError,
                          );
                        },
                      },
                    });
                  },
                  onError,
                });
              }}
            >
              {t('docs.delete')}
            </MenuItem>
          </>
        ) : null}
      </MenuContent>
    </Menu>
  );
}

export function DocumentPage({ documentId }: { documentId: string }) {
  const { t, locale } = useI18n();
  const { slug, me } = useOrgContext();
  const orgPath = useOrgPath();
  const qc = useQueryClient();
  const doc = useDocument(documentId);
  const spaces = useSpaces();
  const favorite = useFavoriteToggle();
  const { archive } = useDocActions();
  const [panel, setPanel] = useState<Panel>(null);
  const [moving, setMoving] = useState(false);

  useTopic(`document:${documentId}`, (event) => {
    if (event.type.startsWith('comment.') && event.actorId !== me.id) {
      void qc.invalidateQueries({ queryKey: qk.documentComments(slug, documentId) });
    } else if (event.type === 'document.deleted') {
      void qc.invalidateQueries({ queryKey: qk.document(slug, documentId), exact: true });
    }
  });

  if (doc.isPending) {
    return (
      <>
        <PageHeader title={t('nav.docs')} actions={<DocsTreeButton />} />
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 pt-12">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </>
    );
  }
  if (doc.error || !doc.data) {
    const notFound = doc.error instanceof ApiError && doc.error.status === 404;
    return (
      <>
        <PageHeader title={t('nav.docs')} actions={<DocsTreeButton />} />
        <EmptyState
          title={notFound ? t('common.notFound') : t('common.unknownError')}
          description={notFound ? t('docs.notFound') : errorMessage(doc.error, t)}
          action={
            <Button asChild variant="secondary">
              <Link href={orgPath('/docs')}>{t('docs.backToDocs')}</Link>
            </Button>
          }
        />
      </>
    );
  }

  const d = doc.data;
  const space = spaces.data?.find((s) => s.id === d.spaceId);
  const title = d.title || t('docs.untitled');
  const canWrite = d.viewerPermissions.update;
  const editable = canWrite && !d.archivedAt;
  const crumbs = [
    { label: t('nav.docs'), href: orgPath('/docs') },
    ...(space ? [{ label: space.name }] : []),
    ...d.breadcrumbs.map((b) => ({
      label: b.title || t('docs.untitled'),
      href: orgPath(`/docs/${b.id}`),
    })),
  ];
  const togglePanel = (p: Exclude<Panel, null>) => setPanel((cur) => (cur === p ? null : p));

  return (
    <>
      <PageHeader
        title={title}
        crumbs={crumbs}
        actions={
          <>
            <DocsTreeButton />
            <IconButton
              label={d.isFavorite ? t('docs.unfavorite') : t('docs.favorite')}
              size="icon-sm"
              variant="ghost"
              aria-pressed={d.isFavorite}
              onClick={() => favorite.mutate({ documentId: d.id, favorite: !d.isFavorite })}
            >
              <Star className={cn('h-4 w-4', d.isFavorite && 'fill-current text-warning')} />
            </IconButton>
            <IconButton
              label={t('docs.comments')}
              size="icon-sm"
              variant="ghost"
              aria-pressed={panel === 'comments'}
              onClick={() => togglePanel('comments')}
            >
              <MessageSquare className="h-4 w-4" />
            </IconButton>
            {d.kind === 'PAGE' ? (
              <IconButton
                label={t('docs.history')}
                size="icon-sm"
                variant="ghost"
                aria-pressed={panel === 'history'}
                onClick={() => togglePanel('history')}
              >
                <History className="h-4 w-4" />
              </IconButton>
            ) : null}
            <DocMenu doc={d} canWrite={canWrite} onMove={() => setMoving(true)} />
          </>
        }
      />
      <div className="flex min-h-0 flex-col xl:flex-row">
        <article data-doc-root className="min-w-0 flex-1">
          {d.cover ? (
            <div className="group relative h-44 w-full" style={coverStyle(d.cover, slug)}>
              {editable ? (
                <div className="absolute bottom-3 right-4 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                  <CoverPicker
                    doc={d}
                    trigger={
                      <Button size="sm" variant="secondary">
                        {t('docs.changeCover')}
                      </Button>
                    }
                  />
                </div>
              ) : null}
            </div>
          ) : null}
          <div
            className={cn(
              'mx-auto px-4 pb-24 sm:px-8',
              d.kind === 'DATABASE' ? 'max-w-none' : 'max-w-3xl',
              d.cover ? 'pt-6' : 'pt-10',
            )}
          >
            {d.archivedAt ? (
              <div
                role="status"
                className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-warning/40 bg-warning-soft px-4 py-2.5 text-sm text-warning"
              >
                <Archive className="h-4 w-4" aria-hidden="true" />
                <span className="flex-1">{t('docs.archivedBanner')}</span>
                {canWrite ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={archive.isPending}
                    onClick={() =>
                      archive.mutate(
                        { id: d.id, archived: false },
                        {
                          onSuccess: () => toast.success(t('docs.unarchived')),
                          onError: (err) => toast.error(errorMessage(err, t)),
                        },
                      )
                    }
                  >
                    {t('docs.unarchive')}
                  </Button>
                ) : null}
              </div>
            ) : null}
            <div className="group/head flex flex-col gap-2">
              <div className="flex min-h-8 items-end gap-2">
                <IconPicker doc={d} editable={editable} />
                {editable && !d.cover ? (
                  <span className="opacity-0 transition-opacity group-focus-within/head:opacity-100 group-hover/head:opacity-100">
                    <CoverPicker
                      doc={d}
                      trigger={
                        <Button variant="ghost" size="sm" className="text-subtle">
                          <ImagePlus className="h-4 w-4" aria-hidden="true" />
                          {t('docs.addCover')}
                        </Button>
                      }
                    />
                  </span>
                ) : null}
              </div>
              <DocTitle key={d.id} doc={d} editable={editable} />
              <p className="text-xs text-subtle">
                {d.lastEditedBy
                  ? t('docs.lastEdited', {
                      name: d.lastEditedBy.name,
                      time: formatRelative(d.updatedAt, locale),
                    })
                  : null}
                <span className="sr-only">{formatDateTime(d.updatedAt, locale, me.timezone)}</span>
              </p>
            </div>
            <div className="mt-6">
              {d.kind === 'DATABASE' ? (
                <DatabaseView key={d.id} documentId={d.id} />
              ) : (
                <CollaborativeEditor
                  key={d.id}
                  documentId={d.id}
                  editable={editable}
                  placeholder={t('docs.bodyPlaceholder')}
                />
              )}
            </div>
          </div>
        </article>
        {panel ? (
          <aside
            aria-label={panel === 'comments' ? t('docs.comments') : t('docs.history')}
            className="w-full shrink-0 border-t border-border xl:sticky xl:top-12 xl:h-[calc(100dvh-3rem)] xl:w-80 xl:overflow-y-auto xl:border-l xl:border-t-0"
          >
            <div className="flex h-10 items-center justify-between border-b border-border px-4">
              <h2 className="text-sm font-semibold">
                {panel === 'comments' ? t('docs.comments') : t('docs.history')}
              </h2>
              <Button size="sm" variant="ghost" onClick={() => setPanel(null)}>
                {t('common.close')}
              </Button>
            </div>
            {panel === 'comments' ? (
              <CommentsPanel doc={d} />
            ) : (
              <VersionsPanel documentId={d.id} canRestore={editable} />
            )}
          </aside>
        ) : null}
      </div>
      {moving ? (
        <MoveDocumentDialog doc={d} open onOpenChange={(o) => !o && setMoving(false)} />
      ) : null}
    </>
  );
}
