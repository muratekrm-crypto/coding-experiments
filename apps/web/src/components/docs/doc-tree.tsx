'use client';

import type { DocumentSummary, SpaceDto } from '@nexus/shared/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, ChevronRight, Lock, MoreHorizontal, Plus } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { createContext, useContext, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  restoreFromTrash,
  useArchivedDocuments,
  useDocActions,
  useDocument,
  useDocumentChildren,
  useSpaces,
} from '@/lib/api/hooks/docs';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { useConfirm } from '../ui/confirm';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '../ui/menu';
import { Skeleton } from '../ui/misc';
import { canCreateSpace, canManageSpace, canWriteInSpace, DocIcon } from './doc-meta';
import { MoveDocumentDialog } from './move-dialog';
import { CreateSpaceDialog, SpaceSettingsDialog } from './space-dialogs';

/*
 * The page tree: spaces at level 1, pages below, children loaded when a node opens.
 *
 * Keyboard model (WAI-ARIA tree with aria-activedescendant): the tree is one tab stop;
 * Up/Down move, Right opens or enters, Left closes or goes to the parent, Home/End,
 * Enter opens the page, Shift+F10 or the context-menu key opens the actions menu, and
 * typing a letter jumps to the next item starting with it.
 */

interface TreeState {
  isOpen: (id: string) => boolean;
  toggle: (id: string, open: boolean) => void;
  cursor: string | null;
  setCursor: (id: string) => void;
  menuFor: string | null;
  setMenuFor: (id: string | null) => void;
  activeId: string | null;
  focusTree: () => void;
  navigate: (href: string) => void;
  showArchived: (spaceId: string) => boolean;
  setShowArchived: (spaceId: string, show: boolean) => void;
  openMove: (doc: DocumentSummary) => void;
  openSpaceSettings: (space: SpaceDto) => void;
  /** One set of mutations for the whole tree (not one per node). */
  actions: ReturnType<typeof useDocActions>;
  createIn: (space: SpaceDto, parentId: string | null, kind: 'page' | 'database') => void;
}

const TreeContext = createContext<TreeState | null>(null);

function useTree(): TreeState {
  const ctx = useContext(TreeContext);
  if (!ctx) throw new Error('useTree outside DocsTree');
  return ctx;
}

const indent = (level: number) => ({ paddingLeft: `${4 + (level - 1) * 14}px` });

function PageMenu({
  doc,
  space,
  canWrite,
}: {
  doc: DocumentSummary;
  space: SpaceDto;
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const tree = useTree();
  const router = useRouter();
  const orgPath = useOrgPath();
  const confirm = useConfirm();
  const { duplicate, archive, remove } = tree.actions;
  const qc = useQueryClient();
  const { slug } = useOrgContext();
  const onError = (err: unknown) => toast.error(errorMessage(err, t));
  const title = doc.title || t('docs.untitled');
  return (
    <Menu open={tree.menuFor === doc.id} onOpenChange={(o) => tree.setMenuFor(o ? doc.id : null)}>
      <MenuTrigger asChild>
        <button
          type="button"
          tabIndex={-1}
          aria-label={t('docs.pageActionsFor', { title })}
          className="inline-flex h-5 w-5 items-center justify-center rounded text-subtle opacity-0 hover:bg-surface-2 hover:text-fg group-hover:opacity-100 data-[state=open]:opacity-100"
        >
          <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </MenuTrigger>
      <MenuContent
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          tree.focusTree();
        }}
      >
        {canWrite && doc.kind === 'PAGE' && !doc.archivedAt ? (
          <>
            <MenuItem onSelect={() => tree.createIn(space, doc.id, 'page')}>
              {t('docs.addSubpage')}
            </MenuItem>
            <MenuItem onSelect={() => tree.createIn(space, doc.id, 'database')}>
              {t('docs.addSubdatabase')}
            </MenuItem>
            <MenuSeparator />
          </>
        ) : null}
        {canWrite && !doc.archivedAt ? (
          <>
            <MenuItem
              onSelect={() =>
                duplicate.mutate(doc.id, {
                  onSuccess: (copy) => {
                    toast.success(t('docs.duplicated'));
                    tree.navigate(orgPath(`/docs/${copy.id}`));
                  },
                  onError,
                })
              }
            >
              {t('docs.duplicate')}
            </MenuItem>
            <MenuItem onSelect={() => tree.openMove(doc)}>{t('docs.move')}…</MenuItem>
          </>
        ) : null}
        <MenuItem
          onSelect={() => {
            void navigator.clipboard
              .writeText(`${window.location.origin}${orgPath(`/docs/${doc.id}`)}`)
              .then(() => toast.success(t('docs.linkCopied')));
          }}
        >
          {t('docs.copyLink')}
        </MenuItem>
        {canWrite ? (
          <>
            <MenuSeparator />
            <MenuItem
              onSelect={() =>
                archive.mutate(
                  { id: doc.id, archived: !doc.archivedAt },
                  {
                    onSuccess: () =>
                      toast.success(
                        doc.archivedAt ? t('docs.unarchived') : t('docs.archivedToast'),
                      ),
                    onError,
                  },
                )
              }
            >
              {doc.archivedAt ? t('docs.unarchive') : t('common.archive')}
            </MenuItem>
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
                const wasOpen = tree.activeId === doc.id;
                remove.mutate(doc.id, {
                  onSuccess: () => {
                    if (wasOpen) router.push(orgPath('/docs'));
                    toast.success(t('docs.deleted'), {
                      action: {
                        label: t('docs.undo'),
                        onClick: () => {
                          restoreFromTrash(qc, slug, doc.id).then(() => {
                            toast.success(t('docs.restored'));
                            if (wasOpen) router.push(orgPath(`/docs/${doc.id}`));
                          }, onError);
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

function TreeRow({
  id,
  level,
  parent,
  posinset,
  setsize,
  href,
  label,
  icon,
  expandable,
  muted,
  actions,
}: {
  id: string;
  level: number;
  parent: string | null;
  posinset: number;
  setsize: number;
  href: string | null;
  label: string;
  icon: React.ReactNode;
  expandable: boolean;
  muted?: boolean;
  actions?: React.ReactNode;
}) {
  const { t } = useI18n();
  const tree = useTree();
  const open = expandable && tree.isOpen(id);
  const current = id === tree.activeId;
  const content = (
    <>
      {icon}
      <span className="min-w-0 truncate">{label}</span>
    </>
  );
  return (
    <div
      role="treeitem"
      id={`tree-${id}`}
      aria-level={level}
      aria-posinset={posinset}
      aria-setsize={setsize}
      aria-expanded={expandable ? open : undefined}
      aria-selected={current}
      aria-current={current ? 'page' : undefined}
      data-id={id}
      data-parent={parent ?? undefined}
      data-href={href ?? undefined}
      data-label={label}
      data-cursor={tree.cursor === id ? 'true' : undefined}
      className={cn(
        'group flex h-7 items-center gap-0.5 rounded-md pr-1 text-[13px]',
        current
          ? 'bg-surface-2 font-medium text-fg'
          : 'text-muted hover:bg-surface-2/70 hover:text-fg',
        muted && 'opacity-75',
        'group-focus-visible/tree:data-[cursor=true]:ring-2 group-focus-visible/tree:data-[cursor=true]:ring-ring',
      )}
      style={indent(level)}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={open ? t('docs.collapse') : t('docs.expand')}
        disabled={!expandable}
        onClick={(e) => {
          e.stopPropagation();
          tree.setCursor(id);
          tree.toggle(id, !open);
        }}
        className={cn(
          'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-subtle hover:bg-surface-2 hover:text-fg',
          !expandable && 'invisible',
        )}
      >
        <ChevronRight
          className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-90')}
          aria-hidden="true"
        />
      </button>
      {href ? (
        <Link
          href={href}
          tabIndex={-1}
          onClick={() => tree.navigate('')}
          className="flex h-full min-w-0 flex-1 items-center gap-1.5"
        >
          {content}
        </Link>
      ) : (
        <span className="flex h-full min-w-0 flex-1 cursor-default items-center gap-1.5 font-medium text-fg">
          {content}
        </span>
      )}
      {actions ? <span className="flex shrink-0 items-center gap-0.5">{actions}</span> : null}
    </div>
  );
}

function TreeChildren({
  space,
  parentId,
  level,
  canWrite,
}: {
  space: SpaceDto;
  parentId: string;
  level: number;
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const children = useDocumentChildren(space.id, parentId);
  if (children.isPending) {
    return (
      <div className="flex h-7 items-center" style={indent(level + 1)}>
        <Skeleton className="h-3 w-28" />
      </div>
    );
  }
  const docs = children.data ?? [];
  if (docs.length === 0) {
    return parentId === 'root' ? (
      <div className="flex h-7 items-center text-xs text-subtle" style={indent(level + 1)}>
        {t('docs.emptySpace')}
      </div>
    ) : null;
  }
  return docs.map((doc, i) => (
    <TreeNode
      key={doc.id}
      doc={doc}
      space={space}
      level={level}
      parent={parentId === 'root' ? space.id : parentId}
      posinset={i + 1}
      setsize={docs.length}
      canWrite={canWrite}
    />
  ));
}

function TreeNode({
  doc,
  space,
  level,
  parent,
  posinset,
  setsize,
  canWrite,
}: {
  doc: DocumentSummary;
  space: SpaceDto;
  level: number;
  parent: string;
  posinset: number;
  setsize: number;
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const tree = useTree();
  const orgPath = useOrgPath();
  const open = doc.hasChildren && tree.isOpen(doc.id);
  const title = doc.title || t('docs.untitled');
  return (
    <>
      <TreeRow
        id={doc.id}
        level={level}
        parent={parent}
        posinset={posinset}
        setsize={setsize}
        href={orgPath(`/docs/${doc.id}`)}
        label={title}
        icon={<DocIcon icon={doc.icon} kind={doc.kind} className="w-4" />}
        expandable={doc.hasChildren}
        actions={
          <>
            {canWrite && doc.kind === 'PAGE' ? (
              <button
                type="button"
                tabIndex={-1}
                aria-label={t('docs.addSubpageTo', { title })}
                onClick={(e) => {
                  e.stopPropagation();
                  tree.createIn(space, doc.id, 'page');
                }}
                className="inline-flex h-5 w-5 items-center justify-center rounded text-subtle opacity-0 hover:bg-surface-2 hover:text-fg group-hover:opacity-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
            <PageMenu doc={doc} space={space} canWrite={canWrite} />
          </>
        }
      />
      {open ? (
        <TreeChildren space={space} parentId={doc.id} level={level + 1} canWrite={canWrite} />
      ) : null}
    </>
  );
}

function ArchivedPages({ space, canWrite }: { space: SpaceDto; canWrite: boolean }) {
  const { t } = useI18n();
  const orgPath = useOrgPath();
  const archived = useArchivedDocuments(space.id, true);
  const docs = archived.data ?? [];
  return (
    <>
      <div
        className="flex h-7 items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-subtle"
        style={indent(2)}
      >
        <Archive className="h-3 w-3" aria-hidden="true" />
        {t('docs.archivedPages')}
      </div>
      {archived.isPending ? (
        <div className="flex h-7 items-center" style={indent(3)}>
          <Skeleton className="h-3 w-24" />
        </div>
      ) : docs.length === 0 ? (
        <div className="flex h-7 items-center text-xs text-subtle" style={indent(3)}>
          {t('common.empty')}
        </div>
      ) : (
        docs.map((doc, i) => (
          <TreeRow
            key={doc.id}
            id={doc.id}
            level={2}
            parent={space.id}
            posinset={i + 1}
            setsize={docs.length}
            href={orgPath(`/docs/${doc.id}`)}
            label={doc.title || t('docs.untitled')}
            icon={<DocIcon icon={doc.icon} kind={doc.kind} className="w-4" />}
            expandable={false}
            muted
            actions={<PageMenu doc={doc} space={space} canWrite={canWrite} />}
          />
        ))
      )}
    </>
  );
}

function SpaceNode({
  space,
  posinset,
  setsize,
}: {
  space: SpaceDto;
  posinset: number;
  setsize: number;
}) {
  const { t } = useI18n();
  const { org } = useOrgContext();
  const tree = useTree();
  const canWrite = canWriteInSpace(org.viewerRole, space);
  const open = tree.isOpen(space.id);
  const archived = tree.showArchived(space.id);
  return (
    <>
      <TreeRow
        id={space.id}
        level={1}
        parent={null}
        posinset={posinset}
        setsize={setsize}
        href={null}
        label={space.name}
        icon={
          space.icon && !space.icon.startsWith('lucide:') ? (
            <span aria-hidden="true">{space.icon}</span>
          ) : null
        }
        expandable
        actions={
          <>
            {space.visibility === 'PRIVATE' ? (
              <Lock className="h-3 w-3 text-subtle" aria-label={t('docs.private')} />
            ) : null}
            {canWrite ? (
              <button
                type="button"
                tabIndex={-1}
                aria-label={t('docs.newPageIn', { space: space.name })}
                onClick={(e) => {
                  e.stopPropagation();
                  tree.toggle(space.id, true);
                  tree.createIn(space, null, 'page');
                }}
                className="inline-flex h-5 w-5 items-center justify-center rounded text-subtle opacity-0 hover:bg-surface-2 hover:text-fg group-hover:opacity-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
            <Menu
              open={tree.menuFor === space.id}
              onOpenChange={(o) => tree.setMenuFor(o ? space.id : null)}
            >
              <MenuTrigger asChild>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={t('docs.spaceActionsFor', { space: space.name })}
                  className="inline-flex h-5 w-5 items-center justify-center rounded text-subtle opacity-0 hover:bg-surface-2 hover:text-fg group-hover:opacity-100 data-[state=open]:opacity-100"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </MenuTrigger>
              <MenuContent
                onCloseAutoFocus={(e) => {
                  e.preventDefault();
                  tree.focusTree();
                }}
              >
                {canWrite ? (
                  <>
                    <MenuItem onSelect={() => tree.createIn(space, null, 'page')}>
                      {t('docs.newPage')}
                    </MenuItem>
                    <MenuItem onSelect={() => tree.createIn(space, null, 'database')}>
                      {t('docs.newDatabase')}
                    </MenuItem>
                    <MenuSeparator />
                  </>
                ) : null}
                <MenuItem
                  onSelect={() => {
                    tree.toggle(space.id, true);
                    tree.setShowArchived(space.id, !archived);
                  }}
                >
                  {archived ? t('docs.hideArchived') : t('docs.showArchived')}
                </MenuItem>
                {canManageSpace(org.viewerRole, space) ? (
                  <MenuItem onSelect={() => tree.openSpaceSettings(space)}>
                    {t('docs.spaceSettings')}
                  </MenuItem>
                ) : null}
              </MenuContent>
            </Menu>
          </>
        }
      />
      {open ? (
        <>
          <TreeChildren space={space} parentId="root" level={2} canWrite={canWrite} />
          {archived ? <ArchivedPages space={space} canWrite={canWrite} /> : null}
        </>
      ) : null}
    </>
  );
}

export function DocsTree({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const { org } = useOrgContext();
  const router = useRouter();
  const orgPath = useOrgPath();
  const params = useParams<{ documentId?: string }>();
  const activeId = params.documentId ?? null;
  const spaces = useSpaces();
  const activeDoc = useDocument(activeId);
  const treeRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [cursor, setCursor] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [archivedShown, setArchivedShown] = useState<ReadonlySet<string>>(new Set());
  const [moveDoc, setMoveDoc] = useState<DocumentSummary | null>(null);
  const [settingsFor, setSettingsFor] = useState<SpaceDto | null>(null);
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);
  const typeahead = useRef({ text: '', at: 0 });
  const actions = useDocActions();

  // Ancestors of the open page are expanded automatically (unless the user closed them).
  const auto = new Set<string>(
    activeDoc.data ? [activeDoc.data.spaceId, ...activeDoc.data.breadcrumbs.map((b) => b.id)] : [],
  );
  const spaceIds = new Set((spaces.data ?? []).map((s) => s.id));
  const isOpen = (id: string) =>
    !collapsed.has(id) && (spaceIds.has(id) || expanded.has(id) || auto.has(id));
  const toggle = (id: string, open: boolean) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (open) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const effectiveCursor = cursor ?? activeId;
  const state: TreeState = {
    isOpen,
    toggle,
    cursor: effectiveCursor,
    setCursor,
    menuFor,
    setMenuFor,
    activeId,
    focusTree: () => treeRef.current?.focus(),
    navigate: (href) => {
      if (href) router.push(href);
      onNavigate?.();
    },
    showArchived: (id) => archivedShown.has(id),
    setShowArchived: (id, show) =>
      setArchivedShown((prev) => {
        const next = new Set(prev);
        if (show) next.add(id);
        else next.delete(id);
        return next;
      }),
    openMove: setMoveDoc,
    openSpaceSettings: setSettingsFor,
    actions,
    createIn: (space, parentId, kind) => {
      if (actions.createPage.isPending || actions.createDatabase.isPending) return;
      const opened = (documentId: string) => {
        if (parentId) toggle(parentId, true);
        state.navigate(orgPath(`/docs/${documentId}`));
      };
      const onError = (err: unknown) => toast.error(errorMessage(err, t));
      const body = { spaceId: space.id, parentId };
      if (kind === 'page')
        actions.createPage.mutate(body, { onSuccess: (d) => opened(d.id), onError });
      else
        actions.createDatabase.mutate(body, {
          onSuccess: (db) => opened(db.documentId),
          onError,
        });
    },
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const items = [...(treeRef.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])];
    if (items.length === 0) return;
    let index = items.findIndex((el) => el.dataset.id === effectiveCursor);
    if (index < 0) index = 0;
    const el = items[index] as HTMLElement;
    const id = el.dataset.id as string;
    const moveTo = (i: number) => {
      const target = items[Math.max(0, Math.min(items.length - 1, i))] as HTMLElement;
      setCursor(target.dataset.id as string);
      target.scrollIntoView({ block: 'nearest' });
    };
    const expandable = el.hasAttribute('aria-expanded');
    const open = el.getAttribute('aria-expanded') === 'true';
    let handled = true;
    switch (e.key) {
      case 'ArrowDown':
        moveTo(index + 1);
        break;
      case 'ArrowUp':
        moveTo(index - 1);
        break;
      case 'Home':
        moveTo(0);
        break;
      case 'End':
        moveTo(items.length - 1);
        break;
      case 'ArrowRight':
        if (expandable && !open) toggle(id, true);
        else if (open) moveTo(index + 1);
        break;
      case 'ArrowLeft':
        if (open) toggle(id, false);
        else if (el.dataset.parent) {
          const parentIndex = items.findIndex((x) => x.dataset.id === el.dataset.parent);
          if (parentIndex >= 0) moveTo(parentIndex);
        }
        break;
      case 'Enter':
        if (el.dataset.href) state.navigate(el.dataset.href);
        else if (expandable) toggle(id, !open);
        break;
      case 'ContextMenu':
        setMenuFor(id);
        break;
      case 'F10':
        if (e.shiftKey) setMenuFor(id);
        else handled = false;
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const now = Date.now();
          const ta = typeahead.current;
          ta.text = now - ta.at < 700 ? ta.text + e.key.toLowerCase() : e.key.toLowerCase();
          ta.at = now;
          const order = [...items.slice(index + 1), ...items.slice(0, index + 1)];
          const match =
            order.find((x) => (x.dataset.label ?? '').toLowerCase().startsWith(ta.text)) ??
            undefined;
          if (match) moveTo(items.indexOf(match));
        } else handled = false;
    }
    if (handled) e.preventDefault();
  };

  const activeSpaces = spaces.data ?? [];
  return (
    <TreeContext.Provider value={state}>
      <div className="flex h-full flex-col">
        <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border px-3">
          <Link
            href={orgPath('/docs')}
            onClick={() => onNavigate?.()}
            className="text-sm font-semibold hover:underline"
          >
            {t('nav.docs')}
          </Link>
          {canCreateSpace(org.viewerRole) ? (
            <button
              type="button"
              onClick={() => setCreateSpaceOpen(true)}
              aria-label={t('docs.newSpace')}
              title={t('docs.newSpace')}
              className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {spaces.isPending ? (
            <div className="flex flex-col gap-2 p-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-24" />
            </div>
          ) : activeSpaces.length === 0 ? (
            <p className="px-2 py-3 text-xs text-subtle">{t('docs.noSpaces')}</p>
          ) : (
            <div
              ref={treeRef}
              role="tree"
              aria-label={t('docs.pages')}
              tabIndex={0}
              aria-activedescendant={effectiveCursor ? `tree-${effectiveCursor}` : undefined}
              onKeyDown={onKeyDown}
              onClick={(e) => {
                // A click anywhere on a row moves the tree's cursor to it.
                const row = (e.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]');
                if (row?.dataset.id) setCursor(row.dataset.id);
              }}
              onFocus={(e) => {
                if (e.target !== e.currentTarget || effectiveCursor) return;
                const first = treeRef.current?.querySelector<HTMLElement>('[role="treeitem"]');
                if (first?.dataset.id) setCursor(first.dataset.id);
              }}
              className="group/tree flex flex-col gap-px rounded-md focus:outline-none"
            >
              {activeSpaces.map((space, i) => (
                <SpaceNode
                  key={space.id}
                  space={space}
                  posinset={i + 1}
                  setsize={activeSpaces.length}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      {moveDoc ? (
        <MoveDocumentDialog
          doc={moveDoc}
          open
          onOpenChange={(o) => {
            if (!o) setMoveDoc(null);
          }}
        />
      ) : null}
      {settingsFor ? (
        <SpaceSettingsDialog
          key={settingsFor.id}
          space={settingsFor}
          open
          onOpenChange={(o) => {
            if (!o) setSettingsFor(null);
          }}
        />
      ) : null}
      <CreateSpaceDialog open={createSpaceOpen} onOpenChange={setCreateSpaceOpen} />
    </TreeContext.Provider>
  );
}
