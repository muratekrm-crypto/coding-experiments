'use client';

import { ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { DocIcon } from '@/components/docs/doc-icon';
import { PageTree } from '@/components/docs/page-tree';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useCreateDocument,
  useDocument,
  useFavorites,
  useSpaceRealtime,
  useSpaces,
  useUserDocsRealtime,
  type Space,
} from '@/lib/api/docs';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';

const OPEN_KEY = 'nx-sidebar-spaces';

function readOpen(): Set<string> {
  try {
    const raw = window.localStorage.getItem(OPEN_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

/** The open document (from the URL) and its ancestors, for highlighting / auto-expanding. */
function useActiveDoc(slug: string) {
  const pathname = usePathname();
  const prefix = `/${slug}/docs/`;
  const rest = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : '';
  const docId = rest && !rest.startsWith('space/') && !rest.includes('/') ? rest : null;
  const doc = useDocument(docId);
  return { docId, doc: doc.data };
}

/**
 * Sidebar: favorite pages and the spaces the user belongs to, each with a lazily loaded,
 * keyboard-navigable page tree and a "new page" button.
 */
export function SpacesSection({ onNavigate }: { onNavigate?: () => void } = {}) {
  const t = useT();
  const { org } = useOrg();
  const { user } = useAuth();
  const spaces = useSpaces();
  const favorites = useFavorites();
  useUserDocsRealtime(user?.id);
  const [open, setOpen] = useState<Set<string>>(() =>
    typeof window === 'undefined' ? new Set() : readOpen(),
  );
  const active = useActiveDoc(org.slug);

  const mine = (spaces.data ?? []).filter((s) => s.myRole !== null && !s.archivedAt);
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        window.localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
      } catch {
        /* storage unavailable */
      }
      return next;
    });

  const favList = favorites.data ?? [];
  return (
    <>
      {favList.length > 0 ? (
        <div role="group" aria-labelledby="sidebar-favorites" className="flex flex-col gap-0.5">
          <h2
            id="sidebar-favorites"
            className="px-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle"
          >
            {t('docs.favorites.title')}
          </h2>
          <ul className="flex flex-col gap-0.5">
            {favList.map((f) => (
              <li key={f.documentId}>
                <Link
                  href={orgUrl(org.slug, orgRoutes.doc(f.documentId))}
                  onClick={onNavigate}
                  aria-current={active.docId === f.documentId ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-1 text-sm',
                    active.docId === f.documentId
                      ? 'bg-surface-hover font-medium text-fg'
                      : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                  )}
                >
                  <DocIcon icon={f.document.icon} kind={f.document.kind} />
                  <span className="truncate">{f.document.title || t('docs.untitled')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div role="group" aria-labelledby="sidebar-spaces" className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between px-2">
          <h2
            id="sidebar-spaces"
            className="text-xs font-semibold uppercase tracking-wide text-fg-subtle"
          >
            <Link
              href={orgUrl(org.slug, orgRoutes.docs())}
              onClick={onNavigate}
              className="inline-flex min-h-6 items-center hover:text-fg"
            >
              {t('docs.spaces.title')}
            </Link>
          </h2>
        </div>
        {mine.length === 0 && !spaces.isLoading ? (
          <Link
            href={orgUrl(org.slug, orgRoutes.docs())}
            onClick={onNavigate}
            className="rounded-md px-2 py-1 text-sm text-fg-muted hover:bg-surface-hover hover:text-fg"
          >
            {t('docs.spaces.browse')}
          </Link>
        ) : null}
        <ul className="flex flex-col gap-0.5">
          {mine.map((s) => (
            <SidebarSpace
              key={s.id}
              space={s}
              open={open.has(s.id) || active.doc?.spaceId === s.id}
              onToggle={() => toggle(s.id)}
              activeDocId={active.docId}
              expandIds={
                active.doc?.spaceId === s.id ? active.doc.breadcrumbs.map((b) => b.id) : undefined
              }
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </div>
    </>
  );
}

function SidebarSpace({
  space,
  open,
  onToggle,
  activeDocId,
  expandIds,
  onNavigate,
}: {
  space: Space;
  open: boolean;
  onToggle: () => void;
  activeDocId: string | null;
  expandIds?: string[];
  onNavigate?: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const create = useCreateDocument();
  useSpaceRealtime(open ? space.id : null);
  const canCreate = space.permissions.canCreateDocuments;
  return (
    <li>
      <div className="group flex items-center gap-0.5 rounded-md hover:bg-surface-hover">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1 py-1 text-left text-sm text-fg-muted hover:text-fg"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn('h-3.5 w-3.5 shrink-0 transition-transform', open && 'rotate-90')}
          />
          <span aria-hidden="true">{space.icon ?? '📁'}</span>
          <span className="truncate">{space.name}</span>
        </button>
        {canCreate ? (
          <button
            type="button"
            aria-label={t('docs.tree.newPageIn', { space: space.name })}
            title={t('docs.tree.newPageIn', { space: space.name })}
            disabled={create.isPending}
            onClick={() =>
              create.mutate(
                { spaceId: space.id },
                {
                  onSuccess: (doc) => {
                    onNavigate?.();
                    router.push(orgUrl(org.slug, orgRoutes.doc(doc.id)));
                  },
                  onError: (err) =>
                    toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
                },
              )
            }
            className="mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-fg-subtle hover:bg-surface-2 hover:text-fg"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="pl-3">
          <PageTree
            spaceId={space.id}
            label={t('docs.tree.label', { space: space.name })}
            canEdit={canCreate}
            activeDocId={activeDocId}
            expandIds={expandIds}
            onNavigate={onNavigate}
            compact
          />
        </div>
      ) : null}
    </li>
  );
}
