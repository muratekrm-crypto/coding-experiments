'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  ChevronRight,
  Copy,
  FolderInput,
  MoreHorizontal,
  Plus,
  Star,
  StarOff,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { Skeleton } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  docKeys,
  useChildren,
  useCreateDocument,
  useDocumentAction,
  useFavorites,
  useMoveDocument,
  useToggleFavorite,
} from '@/lib/api/docs';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { DocIcon } from './doc-icon';
import { MoveDialog } from './move-dialog';
import {
  canDrop,
  dropTarget,
  indexLists,
  isNoopMove,
  keyboardMove,
  listKeyOf,
  zoneFromOffset,
  type DocNode,
  type DropZone,
  type KeyboardMove,
  type ListKey,
  type MoveTarget,
} from './tree-model';

/** The page being dragged (module-level so drags work across trees, e.g. sidebar → page). */
let dragging: DocNode | null = null;
const DRAG_TYPE = 'application/x-nexus-page';

interface TreeContextValue {
  spaceId: string;
  canEdit: boolean;
  activeDocId: string | null;
  focusId: string | null;
  setFocusId: (id: string) => void;
  isExpanded: (id: string) => boolean;
  toggle: (id: string, open?: boolean) => void;
  drop: { id: string; zone: DropZone } | null;
  setDrop: (d: { id: string; zone: DropZone } | null) => void;
  menuFor: string | null;
  setMenuFor: (id: string | null) => void;
  onNavigate?: () => void;
  act: (action: TreeAction, doc: DocNode) => void;
  dropOn: (target: DocNode, zone: DropZone) => void;
  allowDrop: (target: DocNode, zone: DropZone) => boolean;
  compact: boolean;
  /** True (once) when `id` was just moved with the keyboard and should get focus back. */
  takePendingFocus: (id: string) => boolean;
}

type TreeAction = 'newChild' | 'move' | 'duplicate' | 'archive' | 'favorite' | 'unfavorite';

const TreeContext = createContext<TreeContextValue | null>(null);
function useTree(): TreeContextValue {
  const ctx = useContext(TreeContext);
  if (!ctx) throw new Error('useTree outside PageTree');
  return ctx;
}

function readExpanded(spaceId: string): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(`nx-tree:${spaceId}`);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}
function writeExpanded(spaceId: string, ids: Set<string>) {
  try {
    window.sessionStorage.setItem(`nx-tree:${spaceId}`, JSON.stringify([...ids].slice(-200)));
  } catch {
    /* storage unavailable */
  }
}

/** Every loaded children list of the given spaces, keyed like tree-model expects. */
export function loadedLists(
  qc: ReturnType<typeof useQueryClient>,
  orgId: string,
  spaceIds: readonly string[],
): Map<ListKey, DocNode[]> {
  const lists = new Map<ListKey, DocNode[]>();
  for (const spaceId of new Set(spaceIds)) {
    for (const [key, list] of qc.getQueriesData<DocNode[]>({
      queryKey: docKeys.tree(orgId, spaceId),
    })) {
      if (!list) continue;
      const parent = key[key.length - 1] as string;
      lists.set(listKeyOf(spaceId, parent === 'root' ? null : parent), list);
    }
  }
  return lists;
}

export interface PageTreeProps {
  spaceId: string;
  label: string;
  /** Space-level create permission (create, drag & drop, keyboard moves). */
  canEdit: boolean;
  activeDocId?: string | null;
  /** Ancestors to show expanded (e.g. the open page's breadcrumbs). */
  expandIds?: readonly string[];
  onNavigate?: () => void;
  compact?: boolean;
  emptyLabel?: string;
}

/**
 * Hierarchical page tree (WAI-ARIA tree pattern): roving focus, ↑/↓ move, →/← expand,
 * collapse or go to parent/child, Home/End, Enter opens, type-ahead; Alt+Shift+arrows reorder
 * and indent/outdent; Shift+F10 opens the page menu. Children load lazily on expand.
 * Mouse users drag rows (above / below / onto a page).
 */
export function PageTree({
  spaceId,
  label,
  canEdit,
  activeDocId = null,
  expandIds = [],
  onNavigate,
  compact = false,
  emptyLabel,
}: PageTreeProps) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const qc = useQueryClient();
  const root = useChildren(spaceId, null);
  const move = useMoveDocument();
  const create = useCreateDocument();
  const action = useDocumentAction();
  const favorite = useToggleFavorite();
  const treeRef = useRef<HTMLUListElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [opened, setOpened] = useState<Set<string>>(() =>
    typeof window === 'undefined' ? new Set() : readExpanded(spaceId),
  );
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const [drop, setDrop] = useState<{ id: string; zone: DropZone } | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [moving, setMoving] = useState<DocNode | null>(null);
  const pendingFocus = useRef<string | null>(null);
  const takePendingFocus = useCallback((id: string) => {
    if (pendingFocus.current !== id) return false;
    pendingFocus.current = null;
    return true;
  }, []);
  const forced = useMemo(() => new Set(expandIds), [expandIds]);

  const isExpanded = useCallback(
    (id: string) => !closed.has(id) && (opened.has(id) || forced.has(id)),
    [opened, closed, forced],
  );
  const toggle = useCallback(
    (id: string, open?: boolean) => {
      const next = open ?? !isExpanded(id);
      setOpened((prev) => {
        const s = new Set(prev);
        if (next) s.add(id);
        else s.delete(id);
        writeExpanded(spaceId, s);
        return s;
      });
      setClosed((prev) => {
        const s = new Set(prev);
        if (next) s.delete(id);
        else s.add(id);
        return s;
      });
    },
    [isExpanded, spaceId],
  );

  const focusItem = useCallback((id: string) => {
    setFocusId(id);
    requestAnimationFrame(() => {
      treeRef.current?.querySelector<HTMLElement>(`[data-tree-id="${id}"]`)?.focus();
    });
  }, []);

  const runMove = useCallback(
    (doc: DocNode, target: MoveTarget, refocus = false) => {
      move.mutate(
        {
          doc,
          toSpaceId: target.spaceId,
          toParentId: target.parentId,
          afterId: target.afterId,
        },
        {
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : t('docs.tree.moveFailed')),
        },
      );
      if (target.parentId) toggle(target.parentId, true);
      if (refocus) {
        pendingFocus.current = doc.id;
        setTimeout(() => {
          if (pendingFocus.current === doc.id) pendingFocus.current = null;
        }, 3000);
        focusItem(doc.id);
      }
    },
    [move, toggle, focusItem, t],
  );

  const allowDrop = useCallback(
    (target: DocNode, zone: DropZone) => {
      if (!canEdit || !dragging) return false;
      const lists = loadedLists(qc, orgId, [target.spaceId]);
      return canDrop(dragging, target, zone, indexLists(lists));
    },
    [canEdit, qc, orgId],
  );

  const dropOn = useCallback(
    (target: DocNode, zone: DropZone) => {
      const doc = dragging;
      dragging = null;
      setDrop(null);
      if (!doc || !canEdit) return;
      const lists = loadedLists(qc, orgId, [doc.spaceId, target.spaceId]);
      if (!canDrop(doc, target, zone, indexLists(lists))) {
        toast.error(t('docs.tree.cycle'));
        return;
      }
      const siblings = lists.get(listKeyOf(target.spaceId, target.parentId)) ?? [];
      const dest = dropTarget(doc.id, target, zone, siblings);
      const destSiblings = lists.get(listKeyOf(dest.spaceId, dest.parentId)) ?? [];
      if (isNoopMove(doc, dest, destSiblings)) return;
      runMove(doc, dest);
    },
    [canEdit, qc, orgId, runMove, t],
  );

  const keyboardMoveDoc = useCallback(
    (doc: DocNode, kind: KeyboardMove) => {
      const lists = loadedLists(qc, orgId, [doc.spaceId]);
      const siblings = lists.get(listKeyOf(doc.spaceId, doc.parentId)) ?? [];
      const parent = doc.parentId ? (indexLists(lists).get(doc.parentId) ?? null) : null;
      const target = keyboardMove(doc, kind, siblings, parent);
      if (!target) return;
      runMove(doc, target, true);
    },
    [qc, orgId, runMove],
  );

  const act = useCallback(
    (kind: TreeAction, doc: DocNode) => {
      switch (kind) {
        case 'newChild':
          create.mutate(
            { spaceId: doc.spaceId, parentId: doc.id },
            {
              onSuccess: (created) => {
                toggle(doc.id, true);
                onNavigate?.();
                router.push(orgUrl(org.slug, orgRoutes.doc(created.id)));
              },
              onError: (err) =>
                toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
            },
          );
          break;
        case 'move':
          setMoving(doc);
          break;
        case 'duplicate':
          action.mutate(
            { doc, action: 'duplicate' },
            {
              onSuccess: () => toast.success(t('docs.page.duplicated')),
              onError: (err) =>
                toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
            },
          );
          break;
        case 'archive':
          action.mutate(
            { doc, action: 'archive' },
            {
              onSuccess: () =>
                toast.success(t('docs.page.archived'), {
                  action: {
                    label: t('docs.page.undo'),
                    onClick: () => action.mutate({ doc, action: 'restore' }),
                  },
                }),
              onError: (err) =>
                toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
            },
          );
          break;
        case 'favorite':
        case 'unfavorite':
          favorite.mutate({ docId: doc.id, favorite: kind === 'favorite' });
          break;
      }
    },
    [create, action, favorite, toggle, onNavigate, router, org.slug, t],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const item = e.target as HTMLElement;
    if (item.getAttribute('role') !== 'treeitem') return;
    const items = Array.from(
      treeRef.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [],
    );
    const idx = items.indexOf(item);
    const id = item.dataset.treeId!;
    const doc = findDoc(id);
    const focusAt = (i: number) => {
      const el = items[Math.max(0, Math.min(items.length - 1, i))];
      if (el) focusItem(el.dataset.treeId!);
    };
    if (e.altKey && e.shiftKey && canEdit && doc) {
      const kind: KeyboardMove | null =
        e.key === 'ArrowUp'
          ? 'up'
          : e.key === 'ArrowDown'
            ? 'down'
            : e.key === 'ArrowRight'
              ? 'indent'
              : e.key === 'ArrowLeft'
                ? 'outdent'
                : null;
      if (kind) {
        e.preventDefault();
        keyboardMoveDoc(doc, kind);
        return;
      }
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        focusAt(idx + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        focusAt(idx - 1);
        break;
      case 'Home':
        e.preventDefault();
        focusAt(0);
        break;
      case 'End':
        e.preventDefault();
        focusAt(items.length - 1);
        break;
      case 'ArrowRight': {
        e.preventDefault();
        if (item.getAttribute('aria-expanded') === 'false') toggle(id, true);
        else if (item.getAttribute('aria-expanded') === 'true') {
          const child = item.querySelector<HTMLElement>('[role="group"] [role="treeitem"]');
          if (child) focusItem(child.dataset.treeId!);
        }
        break;
      }
      case 'ArrowLeft': {
        e.preventDefault();
        if (item.getAttribute('aria-expanded') === 'true') toggle(id, false);
        else {
          const parent = item.parentElement?.closest<HTMLElement>('[role="treeitem"]');
          if (parent) focusItem(parent.dataset.treeId!);
        }
        break;
      }
      case 'Enter':
      case ' ':
        e.preventDefault();
        onNavigate?.();
        router.push(orgUrl(org.slug, orgRoutes.doc(id)));
        break;
      case 'F10':
        if (e.shiftKey) {
          e.preventDefault();
          setMenuFor(id);
        }
        break;
      case 'ContextMenu':
        e.preventDefault();
        setMenuFor(id);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && /\S/.test(e.key)) {
          const ch = e.key.toLowerCase();
          const order = [...items.slice(idx + 1), ...items.slice(0, idx + 1)];
          const hit = order.find((el) => (el.dataset.treeTitle ?? '').toLowerCase().startsWith(ch));
          if (hit) focusItem(hit.dataset.treeId!);
        }
    }
  };

  function findDoc(id: string): DocNode | undefined {
    return indexLists(loadedLists(qc, orgId, [spaceId])).get(id);
  }

  const ctx: TreeContextValue = {
    spaceId,
    canEdit,
    activeDocId,
    focusId,
    setFocusId,
    isExpanded,
    toggle,
    drop,
    setDrop,
    menuFor,
    setMenuFor,
    onNavigate,
    act,
    dropOn,
    allowDrop,
    compact,
    takePendingFocus,
  };

  if (root.isLoading) {
    return (
      <div className="flex flex-col gap-1 px-2 py-1" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-6 w-3/5" />
      </div>
    );
  }
  const list = root.data ?? [];
  const focusTarget = focusId && list.length ? focusId : (activeDocId ?? list[0]?.id ?? null);

  return (
    <TreeContext.Provider value={{ ...ctx, focusId: focusTarget }}>
      {list.length === 0 ? (
        <p className="px-2 py-1.5 text-xs text-fg-subtle">{emptyLabel ?? t('docs.tree.empty')}</p>
      ) : (
        <ul
          ref={treeRef}
          role="tree"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="flex flex-col"
        >
          {list.map((doc, i) => (
            <TreeItem key={doc.id} doc={doc} level={1} posInSet={i + 1} setSize={list.length} />
          ))}
        </ul>
      )}
      {moving ? (
        <MoveDialog
          doc={moving}
          open
          onOpenChange={(o) => {
            if (!o) setMoving(null);
          }}
          onMove={(target) => {
            runMove(moving, target);
            setMoving(null);
          }}
        />
      ) : null}
    </TreeContext.Provider>
  );
}

function TreeGroup({ parentId, level }: { parentId: string; level: number }) {
  const t = useT();
  const { spaceId } = useTree();
  const q = useChildren(spaceId, parentId);
  const list = q.data ?? [];
  if (q.isLoading) {
    return (
      <ul role="group" aria-busy="true">
        <li role="none" className="py-1" style={{ paddingLeft: level * 12 + 8 }}>
          <Spinner className="h-3.5 w-3.5 text-fg-subtle" label={t('common.loading')} />
        </li>
      </ul>
    );
  }
  if (list.length === 0) return null;
  return (
    <ul role="group">
      {list.map((doc, i) => (
        <TreeItem key={doc.id} doc={doc} level={level} posInSet={i + 1} setSize={list.length} />
      ))}
    </ul>
  );
}

function TreeItem({
  doc,
  level,
  posInSet,
  setSize,
}: {
  doc: DocNode;
  level: number;
  posInSet: number;
  setSize: number;
}) {
  const t = useT();
  const { org } = useOrg();
  const tree = useTree();
  const favorites = useFavorites();
  const expanded = doc.hasChildren && tree.isExpanded(doc.id);
  const active = tree.activeDocId === doc.id;
  const isFavorite = favorites.data?.some((f) => f.documentId === doc.id) ?? false;
  const title = doc.title || t('docs.untitled');
  const indicator = tree.drop?.id === doc.id ? tree.drop.zone : null;
  const href = orgUrl(org.slug, orgRoutes.doc(doc.id));
  const itemRef = useRef<HTMLLIElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { takePendingFocus } = tree;
  useEffect(() => {
    // Re-parenting re-mounts the item elsewhere in the tree; keep keyboard focus on it.
    if (takePendingFocus(doc.id)) itemRef.current?.focus();
  }, [takePendingFocus, doc.id]);

  const onDragStart = (e: DragEvent) => {
    dragging = doc;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(DRAG_TYPE, doc.id);
    e.dataTransfer.setData('text/plain', title);
  };
  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const zone = zoneFromOffset(e.clientY - rect.top, rect.height);
    if (!tree.allowDrop(doc, zone)) {
      if (indicator) tree.setDrop(null);
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (indicator !== zone) tree.setDrop({ id: doc.id, zone });
  };
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    tree.dropOn(doc, zoneFromOffset(e.clientY - rect.top, rect.height));
  };

  return (
    <li
      ref={itemRef}
      role="treeitem"
      aria-level={level}
      aria-setsize={setSize}
      aria-posinset={posInSet}
      aria-expanded={doc.hasChildren ? expanded : undefined}
      aria-selected={active}
      aria-label={title}
      tabIndex={tree.focusId === doc.id ? 0 : -1}
      data-tree-id={doc.id}
      data-tree-title={title}
      onFocus={(e) => {
        if (e.target === e.currentTarget) tree.setFocusId(doc.id);
      }}
      className="outline-none [&:focus-visible>div:first-child]:ring-2 [&:focus-visible>div:first-child]:ring-ring"
    >
      <div
        draggable={tree.canEdit}
        onDragStart={onDragStart}
        onDragEnd={() => {
          dragging = null;
          tree.setDrop(null);
        }}
        onDragOver={onDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null) && indicator)
            tree.setDrop(null);
        }}
        onDrop={onDrop}
        style={{ paddingLeft: (level - 1) * 12 + 2 }}
        className={cn(
          'group relative flex min-h-7 items-center gap-1 rounded-md pr-1 text-sm',
          active ? 'bg-surface-hover font-medium text-fg' : 'text-fg-muted hover:bg-surface-hover',
          indicator === 'inside' && 'bg-accent-soft ring-1 ring-accent',
        )}
      >
        {indicator === 'before' || indicator === 'after' ? (
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute left-2 right-0 h-0.5 rounded bg-accent',
              indicator === 'before' ? '-top-px' : '-bottom-px',
            )}
          />
        ) : null}
        <button
          type="button"
          tabIndex={-1}
          aria-label={expanded ? t('docs.tree.collapse') : t('docs.tree.expand')}
          disabled={!doc.hasChildren}
          onClick={() => tree.toggle(doc.id)}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-fg-subtle hover:bg-surface-2 disabled:invisible"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-90')}
          />
        </button>
        <Link
          href={href}
          tabIndex={-1}
          draggable={false}
          onClick={() => tree.onNavigate?.()}
          className="flex min-w-0 flex-1 items-center gap-1.5 py-1"
        >
          <DocIcon icon={doc.icon} kind={doc.kind} />
          <span className="truncate">{title}</span>
        </Link>
        <Menu
          modal={false}
          open={tree.menuFor === doc.id}
          onOpenChange={(o) => {
            tree.setMenuFor(o ? doc.id : null);
            if (!o) {
              // Back to the tree item (not the hidden trigger) unless an action took focus.
              setTimeout(() => {
                const active = document.activeElement;
                if (!active || active === document.body || active === triggerRef.current)
                  itemRef.current?.focus();
              }, 0);
            }
          }}
        >
          <MenuTrigger asChild>
            <button
              ref={triggerRef}
              type="button"
              tabIndex={-1}
              aria-label={t('docs.tree.actionsFor', { title })}
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-fg-subtle opacity-0 hover:bg-surface-2 focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
            >
              <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
            </button>
          </MenuTrigger>
          <MenuContent align="start">
            {tree.canEdit ? (
              <MenuItem
                icon={<Plus className="h-4 w-4" />}
                onSelect={() => tree.act('newChild', doc)}
              >
                {t('docs.tree.newSubpage')}
              </MenuItem>
            ) : null}
            <MenuItem
              icon={isFavorite ? <StarOff className="h-4 w-4" /> : <Star className="h-4 w-4" />}
              onSelect={() => tree.act(isFavorite ? 'unfavorite' : 'favorite', doc)}
            >
              {isFavorite ? t('docs.page.unfavorite') : t('docs.page.favorite')}
            </MenuItem>
            {tree.canEdit ? (
              <>
                <MenuItem
                  icon={<FolderInput className="h-4 w-4" />}
                  onSelect={() => tree.act('move', doc)}
                >
                  {t('docs.page.moveTo')}
                </MenuItem>
                <MenuItem
                  icon={<Copy className="h-4 w-4" />}
                  onSelect={() => tree.act('duplicate', doc)}
                >
                  {t('docs.page.duplicate')}
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  destructive
                  icon={<Trash2 className="h-4 w-4" />}
                  onSelect={() => tree.act('archive', doc)}
                >
                  {t('docs.page.archive')}
                </MenuItem>
              </>
            ) : null}
          </MenuContent>
        </Menu>
        {tree.canEdit ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={t('docs.tree.newSubpageIn', { title })}
            onClick={() => tree.act('newChild', doc)}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-fg-subtle opacity-0 hover:bg-surface-2 focus:opacity-100 group-hover:opacity-100"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {expanded ? <TreeGroup parentId={doc.id} level={level + 1} /> : null}
    </li>
  );
}
