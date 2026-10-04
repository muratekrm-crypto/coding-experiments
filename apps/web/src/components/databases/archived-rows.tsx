'use client';

import { Archive, ArchiveRestore } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useArchivedRows, useRowMutations } from '@/lib/api/databases';
import { useI18n } from '@/lib/i18n/provider';

/**
 * "Archived rows" toolbar button: a dialog listing the database's archived rows (newest data
 * fetched on open), each with Restore for editors. Archived rows are hidden from every view.
 */
export function ArchivedRowsButton({
  databaseId,
  canEdit,
}: {
  databaseId: string;
  canEdit: boolean;
}) {
  const { t, formatRelative } = useI18n();
  const [open, setOpen] = useState(false);
  const rows = useArchivedRows(databaseId, open);
  const { restore } = useRowMutations(databaseId);
  const list = rows.data?.pages.flatMap((p) => p.data) ?? [];
  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('docs.db.saveFailed'));

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        leftIcon={<Archive aria-hidden="true" className="h-4 w-4" />}
        onClick={() => setOpen(true)}
      >
        {t('docs.db.archivedRows')}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={t('docs.db.archivedRowsTitle')}
        description={t('docs.db.archivedRowsDescription')}
      >
        {rows.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : rows.isError ? (
          <p role="alert" className="text-sm text-danger">
            {t('docs.db.loadFailed')}
          </p>
        ) : list.length === 0 ? (
          <p className="text-sm text-fg-muted">{t('docs.db.archivedRowsEmpty')}</p>
        ) : (
          <ul
            aria-label={t('docs.db.archivedRowsTitle')}
            className="divide-y divide-border rounded-md border border-border"
          >
            {list.map((r) => {
              const title = r.title || t('docs.untitled');
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm">{title}</span>
                  {r.archivedAt ? (
                    <span className="text-xs text-fg-subtle">
                      {t('docs.db.archivedAgo', { when: formatRelative(r.archivedAt) })}
                    </span>
                  ) : null}
                  {canEdit ? (
                    <Button
                      size="sm"
                      leftIcon={<ArchiveRestore aria-hidden="true" className="h-4 w-4" />}
                      aria-label={t('docs.db.restoreRowNamed', { title })}
                      loading={restore.isPending && restore.variables === r.id}
                      onClick={() =>
                        restore.mutate(r.id, {
                          onSuccess: () => toast.success(t('docs.db.rowRestored')),
                          onError: fail,
                        })
                      }
                    >
                      {t('docs.db.restoreRow')}
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {rows.hasNextPage ? (
          <Button
            variant="secondary"
            className="mt-3"
            loading={rows.isFetchingNextPage}
            onClick={() => void rows.fetchNextPage()}
          >
            {t('docs.db.loadMore')}
          </Button>
        ) : null}
      </Dialog>
    </>
  );
}
