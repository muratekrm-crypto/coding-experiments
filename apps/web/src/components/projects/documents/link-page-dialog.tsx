'use client';

import { Check, Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { DocIcon } from '@/components/docs/doc-icon';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useSetDocumentProject } from '@/lib/api/project-documents';
import { normalizeQuery, useSearchResults, type SearchHit } from '@/lib/api/search';
import { useT } from '@/lib/i18n/provider';

const SEARCH_DEBOUNCE_MS = 250;

/** Display data of a document search hit (meta is untyped, server-built). */
export function documentHitInfo(hit: SearchHit): {
  icon: string | null;
  kind: 'page' | 'database';
  spaceName: string | null;
} {
  const meta = hit.meta;
  return {
    icon: typeof meta.icon === 'string' && meta.icon ? meta.icon : null,
    kind: meta.kind === 'database' ? 'database' : 'page',
    spaceName: typeof meta.spaceName === 'string' && meta.spaceName ? meta.spaceName : null,
  };
}

/**
 * "Link existing page": search the pages the viewer can read (global search, documents only)
 * and link one or more to the project. Pages already linked are marked; a page linked to
 * another project moves to this one.
 */
export function LinkPageDialog({
  projectId,
  linkedIds,
  onOpenChange,
}: {
  projectId: string;
  /** Pages already listed on the tab. */
  linkedIds: readonly string[];
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const statusId = useId();
  const [raw, setRaw] = useState('');
  const [q, setQ] = useState('');
  const [justLinked, setJustLinked] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<string | null>(null);
  const setProject = useSetDocumentProject();
  useEffect(() => {
    const timer = setTimeout(() => setQ(normalizeQuery(raw)), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [raw]);
  const results = useSearchResults(
    { q, types: ['document'], limit: 20 },
    { enabled: q.length > 0 },
  );
  const hits = q ? (results.data ?? []) : [];
  const loading = !!q && results.isFetching && !results.data;
  const isLinked = (id: string) => linkedIds.includes(id) || justLinked.has(id);

  const link = (hit: SearchHit) => {
    const title = hit.title || t('docs.untitled');
    setPending(hit.id);
    setProject.mutate(
      { documentId: hit.id, projectId },
      {
        onSuccess: () => {
          setJustLinked((prev) => new Set(prev).add(hit.id));
          toast.success(t('projects.documents.linked', { title }));
        },
        onError: (err) =>
          toast.error(
            t('projects.documents.linkFailed', {
              message: err instanceof ApiError ? err.message : t('common.unknownError'),
            }),
          ),
        onSettled: () => setPending(null),
      },
    );
  };

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      title={t('projects.documents.linkDialog.title')}
      footer={
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          {t('common.close')}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle"
            aria-hidden="true"
          />
          <Input
            autoFocus
            type="search"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            aria-label={t('projects.documents.linkDialog.searchLabel')}
            aria-describedby={statusId}
            placeholder={t('projects.documents.linkDialog.searchPlaceholder')}
            className="pl-8"
          />
        </div>
        <p id={statusId} role="status" aria-live="polite" className="text-xs text-fg-muted">
          {!q
            ? t('projects.documents.linkDialog.hint')
            : loading
              ? null
              : results.error
                ? t('projects.documents.linkDialog.error')
                : hits.length === 0
                  ? t('projects.documents.linkDialog.noResults', { q })
                  : t('projects.documents.linkDialog.results', { count: hits.length })}
        </p>
        {loading ? <Spinner className="h-4 w-4" /> : null}
        {hits.length ? (
          <ul
            aria-label={t('projects.documents.linkDialog.resultsLabel')}
            className="divide-y divide-border rounded-lg border border-border"
          >
            {hits.map((hit) => {
              const info = documentHitInfo(hit);
              const title = hit.title || t('docs.untitled');
              return (
                <li key={hit.id} className="flex items-center gap-2.5 px-3 py-2">
                  <DocIcon icon={info.icon} kind={info.kind} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{title}</p>
                    {info.spaceName ? (
                      <p className="truncate text-xs text-fg-muted">{info.spaceName}</p>
                    ) : null}
                  </div>
                  {isLinked(hit.id) ? (
                    <Badge tone="success">
                      <Check className="mr-1 inline h-3 w-3" aria-hidden="true" />
                      {t('projects.documents.linkDialog.alreadyLinked')}
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={t('projects.documents.linkDialog.linkLabel', { title })}
                      loading={pending === hit.id}
                      disabled={pending !== null && pending !== hit.id}
                      onClick={() => link(hit)}
                    >
                      {t('projects.documents.linkDialog.link')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </Dialog>
  );
}
