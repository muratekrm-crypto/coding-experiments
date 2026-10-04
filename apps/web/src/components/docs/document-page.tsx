'use client';

import { ArchiveRestore, FileQuestion, Lock } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { CommentThread } from '@/components/comments';
import { DatabaseDocument } from '@/components/databases/database-document';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useChildren,
  useDocument,
  useDocumentAction,
  useDocumentRealtime,
  type DocumentDetail,
} from '@/lib/api/docs';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { colorForUser, useYjsCollaboration } from '@/lib/realtime/yjs-provider';
import { CollabBody, TableOfContents } from './collab-body';
import { DocIcon } from './doc-icon';
import { DocProjectProperty } from './doc-project';
import { DocTitle } from './doc-title';
import { DocTopBar } from './doc-top-bar';

/** /docs/[docId]: a page (collaborative editor) or, for kind 'database', the database UI. */
export function DocumentPage({ docId }: { docId: string }) {
  const t = useT();
  const { org } = useOrg();
  const doc = useDocument(docId);
  const [deleted, setDeleted] = useState(false);
  useDocumentRealtime(docId, () => setDeleted(true));

  useEffect(() => {
    if (doc.data) document.title = `${doc.data.title || t('docs.untitled')} · ${org.name}`;
  }, [doc.data, t, org.name]);

  if (doc.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-10" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    );
  }
  if (deleted || !doc.data) {
    const notFound = deleted || (doc.error instanceof ApiError && doc.error.status === 404);
    return (
      <>
        <PageHeader title={notFound ? t('common.notFoundTitle') : t('docs.page.loadFailed')} />
        <EmptyState
          icon={<FileQuestion className="h-8 w-8" />}
          title={deleted ? t('docs.page.deletedTitle') : t('common.notFoundBody')}
          action={
            <Link
              href={orgUrl(org.slug, orgRoutes.docs())}
              className="text-sm text-accent underline"
            >
              {t('docs.home.back')}
            </Link>
          }
        />
      </>
    );
  }
  if (doc.data.kind === 'database') return <DatabaseDocument doc={doc.data} />;
  return <PageDocument key={doc.data.id} doc={doc.data} />;
}

function PageDocument({ doc }: { doc: DocumentDetail }) {
  const t = useT();
  const { org } = useOrg();
  const { user } = useAuth();
  const archived = doc.archivedAt !== null;
  const canEdit = doc.permissions.canEdit && !archived;
  const name = user?.name ?? '';
  const color = colorForUser(user?.id ?? name);
  const { collab, state } = useYjsCollaboration(doc.id, {
    canEdit,
    user: { id: user?.id, name, color },
  });

  return (
    <div className="flex min-h-full flex-col">
      <DocTopBar doc={doc} provider={collab?.provider ?? null} state={state} />
      <div className="flex flex-1 justify-center gap-10 px-4 sm:px-8">
        <article className="w-full min-w-0 max-w-3xl py-8">
          {archived ? <ArchivedBanner doc={doc} /> : null}
          {!doc.permissions.canEdit && !archived ? (
            <p className="mb-4 flex items-center gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-fg-muted">
              <Lock aria-hidden="true" className="h-4 w-4" />
              {t('docs.page.readOnlyNotice')}
            </p>
          ) : null}
          <DocTitle
            doc={doc}
            canEdit={canEdit}
            onEnter={() => document.querySelector<HTMLElement>('.nx-editor .ProseMirror')?.focus()}
          />
          <DocProjectProperty doc={doc} canEdit={canEdit} />
          <CollabBody
            collab={collab}
            state={state}
            initialContent={doc.content}
            canEdit={canEdit}
            orgId={org.organizationId}
            user={{ name, color }}
          />
          <ChildPages doc={doc} />
          {/* Comments (shared CommentThread, owned by the comments feature) mount here. */}
          <div id="doc-comments" className="mt-12 border-t border-border pt-8">
            <CommentThread
              orgId={org.organizationId}
              target={{ type: 'document', id: doc.id }}
              canComment={doc.permissions.canEdit}
              readOnly={archived}
              commentLink={(commentId) => orgUrl(org.slug, orgRoutes.doc(doc.id, { commentId }))}
            />
          </div>
        </article>
        <aside className="hidden w-56 shrink-0 py-10 xl:block">
          <div className="sticky top-16">
            <TableOfContents doc={collab?.doc ?? null} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function ArchivedBanner({ doc }: { doc: DocumentDetail }) {
  const t = useT();
  const action = useDocumentAction();
  return (
    <div
      role="note"
      className="mb-6 flex flex-wrap items-center gap-3 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm"
    >
      <span className="flex-1">{t('docs.page.archivedNotice')}</span>
      {doc.permissions.canEdit ? (
        <Button
          size="sm"
          leftIcon={<ArchiveRestore aria-hidden="true" className="h-4 w-4" />}
          loading={action.isPending}
          onClick={() =>
            action.mutate(
              { doc, action: 'restore' },
              {
                onSuccess: () => toast.success(t('docs.page.restored')),
                onError: (err) =>
                  toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
              },
            )
          }
        >
          {t('docs.page.restore')}
        </Button>
      ) : null}
    </div>
  );
}

function ChildPages({ doc }: { doc: DocumentDetail }) {
  const t = useT();
  const { org } = useOrg();
  const children = useChildren(doc.spaceId, doc.id);
  const list = children.data ?? [];
  if (list.length === 0) return null;
  return (
    <section aria-labelledby={`subpages-${doc.id}`} className="mt-10 border-t border-border pt-4">
      <h2 id={`subpages-${doc.id}`} className="mb-2 text-sm font-semibold text-fg-muted">
        {t('docs.page.subpages')}
      </h2>
      <ul className="flex flex-col gap-0.5">
        {list.map((c) => (
          <li key={c.id}>
            <Link
              href={orgUrl(org.slug, orgRoutes.doc(c.id))}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-hover"
            >
              <DocIcon icon={c.icon} kind={c.kind} />
              <span className="truncate">{c.title || t('docs.untitled')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
