'use client';

import { History } from 'lucide-react';
import { useState } from 'react';
import { RichTextView } from '@/components/editor';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useVersion, useVersionMutations, useVersions } from '@/lib/api/docs';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';

/**
 * Version history: list (newest first), read-only preview of the selected version, "save
 * version" (a manual snapshot of the current content) and restore with confirmation. A restore
 * goes through the collaboration engine, so open editors converge to it live, and is itself
 * recorded as a version (undoable).
 */
export function VersionsPanel({
  docId,
  open,
  onOpenChange,
  canEdit,
}: {
  docId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canEdit: boolean;
}) {
  const { t, formatDate } = useI18n();
  const versions = useVersions(docId, open);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = versions.data ?? [];
  const current = selectedId ?? list[0]?.id ?? null;
  const version = useVersion(docId, open ? current : null);
  const { create, restore } = useVersionMutations(docId);
  const [confirming, setConfirming] = useState(false);
  const reasonLabel = (r: 'autosave' | 'manual' | 'restore') => t(`docs.versions.reason.${r}`);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('docs.versions.title')}
      description={t('docs.versions.description')}
      className="sm:w-[min(960px,calc(100vw-2rem))]"
      footer={
        canEdit ? (
          <Button
            variant="secondary"
            loading={create.isPending}
            onClick={() =>
              create.mutate(undefined, {
                onSuccess: (v) => {
                  setSelectedId(v.id);
                  toast.success(t('docs.versions.saved'));
                },
                onError: (err) =>
                  toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
              })
            }
          >
            {t('docs.versions.saveNow')}
          </Button>
        ) : undefined
      }
    >
      {versions.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8" />}
          title={t('docs.versions.emptyTitle')}
          body={t('docs.versions.emptyBody')}
        />
      ) : (
        <div className="flex flex-col gap-4 md:flex-row">
          <ul aria-label={t('docs.versions.list')} className="flex shrink-0 flex-col gap-1 md:w-60">
            {list.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  aria-current={v.id === current ? 'true' : undefined}
                  onClick={() => setSelectedId(v.id)}
                  className={cn(
                    'flex w-full flex-col rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-hover',
                    v.id === current && 'bg-accent-soft',
                  )}
                >
                  <span className="font-medium">
                    {t('docs.versions.number', { n: v.version })} · {reasonLabel(v.reason)}
                  </span>
                  <span className="text-xs text-fg-muted">
                    {formatDate(v.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                    {v.createdBy ? ` · ${v.createdBy.name}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <section
            aria-label={t('docs.versions.preview')}
            className="min-w-0 flex-1 rounded-lg border border-border p-4"
          >
            {version.isLoading || !version.data ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <p className="text-sm font-semibold">
                    {version.data.title || t('docs.untitled')}
                  </p>
                  {canEdit ? (
                    <Button size="sm" variant="primary" onClick={() => setConfirming(true)}>
                      {t('docs.versions.restore')}
                    </Button>
                  ) : null}
                </div>
                <RichTextView doc={version.data.content} className="nx-prose" />
              </>
            )}
          </section>
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        destructive={false}
        title={t('docs.versions.restoreTitle')}
        body={t('docs.versions.restoreBody')}
        confirmLabel={t('docs.versions.restore')}
        pending={restore.isPending}
        onConfirm={() => {
          if (!current) return;
          restore.mutate(current, {
            onSuccess: () => {
              setConfirming(false);
              onOpenChange(false);
              toast.success(t('docs.versions.restored'));
            },
            onError: (err) =>
              toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
          });
        }}
      />
    </Dialog>
  );
}
