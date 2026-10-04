'use client';

import { FileText, Link2, Plus, Unlink } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { DocIcon } from '@/components/docs/doc-icon';
import { Button, IconButton } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useSpaces, type DocumentSummary, type Space } from '@/lib/api/docs';
import { useProjectDocuments, useSetDocumentProject } from '@/lib/api/project-documents';
import { useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { LinkPageDialog } from './documents/link-page-dialog';
import { NewPageDialog } from './documents/new-page-dialog';
import { useCurrentProject } from './project-shell';

/** Policy context of a space (with the viewer's explicit role in it). */
const spaceCtx = (space: Space) => ({
  visibility: space.visibility,
  spaceRole: space.myRole,
  archived: !!space.archivedAt,
});

/** Focus the row after `id` (or before it), else `fallback`, once the row is gone. */
function focusAfterRemoval(ids: readonly string[], id: string, fallback: () => HTMLElement | null) {
  const i = ids.indexOf(id);
  const next = [ids[i + 1], ids[i - 1]].find((x): x is string => !!x);
  requestAnimationFrame(() =>
    (next ? document.getElementById(`project-doc-${next}`) : fallback())?.focus(),
  );
}

/**
 * Documents tab: the pages linked to the project (in spaces the viewer can read), most
 * recently updated first, with "New page" (created in a chosen space, linked, then opened),
 * "Link existing page" (search) and "Unlink" per row. Actions follow the shared policy
 * (page edit rights in the page's space) and the project being active.
 */
export function ProjectDocuments() {
  const { t, formatDate, formatRelative } = useI18n();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const { project } = useCurrentProject();
  const archived = !!project.archivedAt;
  const docs = useProjectDocuments(project.id);
  const spaces = useSpaces();
  const setProject = useSetDocumentProject();
  const [dialog, setDialog] = useState<'new' | 'link' | null>(null);

  const items = useMemo(() => docs.data?.pages.flatMap((p) => p.data) ?? [], [docs.data]);
  const spaceById = useMemo(
    () => new Map((spaces.data ?? []).map((s) => [s.id, s])),
    [spaces.data],
  );
  // Spaces I can create pages in; linking needs edit rights on a page, which the same roles have.
  const creatable = (spaces.data ?? []).filter((s) =>
    can('create', { kind: 'document', space: spaceCtx(s), isCreator: true }),
  );
  const canAdd = !archived && creatable.length > 0;
  const canUnlink = (d: DocumentSummary) => {
    const space = spaceById.get(d.spaceId);
    return (
      !archived &&
      !!space &&
      can('update', {
        kind: 'document',
        space: spaceCtx(space),
        isCreator: !!user && d.createdById === user.id,
      })
    );
  };
  const failed = (key: 'unlinkFailed', err: unknown) =>
    toast.error(
      t(`projects.documents.${key}`, {
        message: err instanceof ApiError ? err.message : t('common.unknownError'),
      }),
    );

  const unlink = (d: DocumentSummary) => {
    const title = d.title || t('docs.untitled');
    focusAfterRemoval(
      items.map((x) => x.id),
      d.id,
      () => document.getElementById('project-documents-heading'),
    );
    setProject.mutate(
      { documentId: d.id, projectId: null, previousProjectId: project.id },
      {
        onSuccess: () => toast.success(t('projects.documents.unlinked', { title })),
        onError: (err) => failed('unlinkFailed', err),
      },
    );
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <section
        aria-labelledby="project-documents-heading"
        className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="project-documents-heading"
            tabIndex={-1}
            className="mr-auto text-sm font-semibold outline-none"
          >
            {t('projects.documents.title')}
          </h2>
          {canAdd ? (
            <>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setDialog('link')}
              >
                {t('projects.documents.linkExisting')}
              </Button>
              <Button
                size="sm"
                variant="primary"
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setDialog('new')}
              >
                {t('projects.documents.newPage')}
              </Button>
            </>
          ) : null}
        </div>

        {docs.isLoading ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <span className="sr-only">{t('common.loading')}</span>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : docs.error && items.length === 0 ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-danger">
            {t('projects.documents.loadError')}
            <Button size="sm" onClick={() => void docs.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-8 w-8" />}
            title={t('projects.documents.empty')}
            body={
              canAdd ? t('projects.documents.emptyBody') : t('projects.documents.emptyReadOnly')
            }
          />
        ) : (
          <ul
            aria-label={t('projects.documents.listLabel', { project: project.name })}
            className="divide-y divide-border rounded-xl border border-border bg-surface"
          >
            {items.map((d) => {
              const space = spaceById.get(d.spaceId);
              const title = d.title || t('docs.untitled');
              return (
                <li key={d.id} className="flex items-center gap-2.5 px-3 py-2">
                  <DocIcon icon={d.icon} kind={d.kind} />
                  <div className="min-w-0 flex-1">
                    <Link
                      id={`project-doc-${d.id}`}
                      href={orgUrl(org.slug, orgRoutes.doc(d.id))}
                      className="block truncate text-sm font-medium hover:underline"
                    >
                      {title}
                    </Link>
                    <p className="truncate text-xs text-fg-muted">
                      {space ? (
                        <>
                          <span>{`${space.icon ? `${space.icon} ` : ''}${space.name}`}</span>
                          <span aria-hidden="true"> · </span>
                        </>
                      ) : null}
                      <time
                        dateTime={d.updatedAt}
                        title={formatDate(d.updatedAt, { dateStyle: 'medium', timeStyle: 'short' })}
                      >
                        {t('projects.documents.updated', { time: formatRelative(d.updatedAt) })}
                      </time>
                    </p>
                  </div>
                  {canUnlink(d) ? (
                    <IconButton
                      size="icon-sm"
                      label={t('projects.documents.unlink', { title })}
                      icon={<Unlink className="h-4 w-4" />}
                      onClick={() => unlink(d)}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {docs.hasNextPage ? (
          <Button
            variant="outline"
            size="sm"
            className="self-center"
            loading={docs.isFetchingNextPage}
            onClick={() => void docs.fetchNextPage()}
          >
            {t('projects.documents.loadMore')}
          </Button>
        ) : null}
      </section>
      {dialog === 'new' ? (
        <NewPageDialog
          projectId={project.id}
          spaces={creatable}
          onOpenChange={(open) => setDialog(open ? 'new' : null)}
        />
      ) : null}
      {dialog === 'link' ? (
        <LinkPageDialog
          projectId={project.id}
          linkedIds={items.map((d) => d.id)}
          onOpenChange={(open) => setDialog(open ? 'link' : null)}
        />
      ) : null}
    </div>
  );
}
