'use client';

import { History } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useMembers } from '@/lib/api/hooks/org';
import { useDocActions, useDocumentVersion, useDocumentVersions } from '@/lib/api/hooks/docs';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { RichTextView } from '../editor/rich-text-view';
import { Button } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { Input } from '../ui/field';
import { EmptyState, Skeleton } from '../ui/misc';

/**
 * Version history: named and automatic snapshots, a read-only preview, and restore
 * (the server snapshots the current content first, so a restore can itself be undone).
 */
export function VersionsPanel({
  documentId,
  canRestore,
}: {
  documentId: string;
  canRestore: boolean;
}) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const confirm = useConfirm();
  const members = useMembers();
  const versions = useDocumentVersions(documentId, true);
  const { createVersion, restoreVersion } = useDocActions();
  const [selected, setSelected] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const preview = useDocumentVersion(documentId, selected);
  const mentionName = (id: string) => members.data?.find((m) => m.userId === id)?.name;

  return (
    <div className="flex h-full flex-col">
      {canRestore ? (
        <form
          className="flex gap-2 border-b border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            createVersion.mutate(
              { id: documentId, ...(label.trim() ? { label: label.trim() } : {}) },
              {
                onSuccess: () => {
                  setLabel('');
                  toast.success(t('docs.versionSaved'));
                },
                onError: (err) => toast.error(errorMessage(err, t)),
              },
            );
          }}
        >
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('docs.versionLabel')}
            aria-label={t('docs.versionLabel')}
            maxLength={120}
            className="h-8 text-[13px]"
          />
          <Button type="submit" size="sm" loading={createVersion.isPending}>
            {t('docs.saveVersion')}
          </Button>
        </form>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {versions.isPending ? (
          <div className="flex flex-col gap-2 p-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : (versions.data ?? []).length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title={t('docs.noVersions')}
            description={t('docs.noVersionsHint')}
          />
        ) : (
          <ul className="flex flex-col p-1.5">
            {(versions.data ?? []).map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  aria-pressed={selected === v.id}
                  onClick={() => setSelected(selected === v.id ? null : v.id)}
                  className={cn(
                    'flex w-full flex-col items-start gap-0.5 rounded-md px-2.5 py-2 text-left text-[13px] hover:bg-surface-2',
                    selected === v.id && 'bg-surface-2',
                  )}
                >
                  <span className="font-medium">
                    {v.label ?? t(`docs.versionReasons.${v.reason}`)}
                  </span>
                  <span
                    className="text-xs text-subtle"
                    title={formatDateTime(v.createdAt, locale, me.timezone)}
                  >
                    {formatRelative(v.createdAt, locale)}
                    {v.createdBy ? ` · ${v.createdBy.name}` : ''}
                  </span>
                </button>
                {selected === v.id ? (
                  <div className="mx-1.5 mb-2 rounded-md border border-border bg-surface p-3">
                    {preview.isPending ? (
                      <Skeleton className="h-16" />
                    ) : preview.data ? (
                      <>
                        <p className="mb-2 text-xs font-medium text-subtle">
                          {t('docs.previewOf', { title: preview.data.title || t('docs.untitled') })}
                        </p>
                        <RichTextView
                          doc={preview.data.content}
                          mentionName={mentionName}
                          className="max-h-80 overflow-y-auto text-[13px]"
                        />
                        {canRestore ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="mt-3"
                            loading={restoreVersion.isPending}
                            onClick={async () => {
                              const ok = await confirm({
                                title: t('docs.restoreVersionTitle'),
                                description: t('docs.restoreVersionBody'),
                                confirmLabel: t('docs.restoreVersion'),
                              });
                              if (!ok) return;
                              restoreVersion.mutate(
                                { id: documentId, versionId: v.id },
                                {
                                  onSuccess: () => {
                                    setSelected(null);
                                    toast.success(t('docs.versionRestored'));
                                  },
                                  onError: (err) => toast.error(errorMessage(err, t)),
                                },
                              );
                            }}
                          >
                            {t('docs.restoreVersion')}
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
