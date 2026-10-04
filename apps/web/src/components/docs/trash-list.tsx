'use client';

import { ArchiveRestore, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useDocumentAction, useTrash, type DocumentSummary, type Space } from '@/lib/api/docs';
import { useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { DocIcon } from './doc-icon';

/** Archived pages of a space: restore, or delete permanently (with confirmation). */
export function TrashList({ space }: { space: Space }) {
  const { t, formatRelative } = useI18n();
  const { org } = useOrg();
  const { user } = useAuth();
  const trash = useTrash(space.id);
  const action = useDocumentAction();
  const [deleting, setDeleting] = useState<DocumentSummary | null>(null);
  const canEdit = space.permissions.canCreateDocuments && !space.archivedAt;
  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('common.unknownError'));

  if (trash.isLoading) return <Skeleton className="h-24 w-full" />;
  const list = trash.data ?? [];
  if (list.length === 0)
    return (
      <EmptyState
        icon={<Trash2 className="h-8 w-8" />}
        title={t('docs.trash.emptyTitle')}
        body={t('docs.trash.emptyBody')}
      />
    );
  return (
    <>
      <ul
        aria-label={t('docs.trash.title')}
        className="divide-y divide-border rounded-xl border border-border"
      >
        {list.map((d) => {
          const title = d.title || t('docs.untitled');
          const canDelete = space.permissions.canAdminister || d.createdById === user?.id;
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <Link
                href={orgUrl(org.slug, orgRoutes.doc(d.id))}
                className="flex min-w-0 flex-1 items-center gap-2 text-sm hover:underline"
              >
                <DocIcon icon={d.icon} kind={d.kind} />
                <span className="truncate">{title}</span>
              </Link>
              {d.archivedAt ? (
                <span className="text-xs text-fg-subtle">
                  {t('docs.trash.archivedAgo', { when: formatRelative(d.archivedAt) })}
                </span>
              ) : null}
              {canEdit ? (
                <Button
                  size="sm"
                  leftIcon={<ArchiveRestore aria-hidden="true" className="h-4 w-4" />}
                  aria-label={t('docs.trash.restoreNamed', { title })}
                  onClick={() =>
                    action.mutate(
                      { doc: d, action: 'restore' },
                      { onSuccess: () => toast.success(t('docs.page.restored')), onError: fail },
                    )
                  }
                >
                  {t('docs.page.restore')}
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-danger"
                  aria-label={t('docs.trash.deleteNamed', { title })}
                  onClick={() => setDeleting(d)}
                >
                  {t('common.delete')}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => {
          if (!o) setDeleting(null);
        }}
        title={t('docs.page.deleteTitle', { title: deleting?.title || t('docs.untitled') })}
        body={
          deleting?.kind === 'database'
            ? t('docs.page.deleteDatabaseBody')
            : t('docs.page.deleteBody')
        }
        confirmLabel={t('docs.page.deleteConfirm')}
        pending={action.isPending}
        onConfirm={() => {
          if (!deleting) return;
          action.mutate(
            { doc: deleting, action: 'delete' },
            {
              onSuccess: () => {
                setDeleting(null);
                toast.success(t('docs.page.deleted'));
              },
              onError: fail,
            },
          );
        }}
      />
    </>
  );
}
