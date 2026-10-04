'use client';

import { FileText, Info, Search } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { normalizeQuery, safeAppPath, useSearchResults } from '@/lib/api/search';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useCurrentProject } from './project-shell';

/**
 * Documents tab. The documents API has no "list by project" endpoint (documents carry a
 * `projectId`, but it can only be reached through search), so linked documents are found with
 * the project-scoped document search.
 */
export function ProjectDocuments() {
  const t = useT();
  const { org } = useOrg();
  const { project } = useCurrentProject();
  const [raw, setRaw] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(normalizeQuery(raw)), 250);
    return () => clearTimeout(timer);
  }, [raw]);
  const results = useSearchResults(
    { q, types: ['document'], projectId: project.id, limit: 50 },
    { enabled: q.length > 0 },
  );
  const hits = q ? (results.data ?? []) : [];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
        <h2 className="text-sm font-semibold">{t('projects.documents.title')}</h2>
        <p className="flex items-start gap-2 rounded-md bg-surface-2 px-3 py-2 text-xs text-fg-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {t('projects.documents.limitation')}{' '}
            <Link href={orgUrl(org.slug, orgRoutes.docs())} className="text-accent hover:underline">
              {t('projects.documents.openDocs')}
            </Link>
          </span>
        </p>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            aria-label={t('projects.documents.searchLabel')}
            placeholder={t('projects.documents.searchPlaceholder')}
            className="pl-8"
          />
        </div>
        <div role="status" aria-live="polite" className="text-xs text-fg-muted">
          {!q
            ? t('projects.documents.hint')
            : results.isFetching && !results.data
              ? null
              : results.error
                ? t('projects.documents.error')
                : hits.length === 0
                  ? t('projects.documents.empty', { q })
                  : t('projects.documents.results', { count: hits.length })}
        </div>
        {q && results.isFetching && !results.data ? <Spinner className="h-4 w-4" /> : null}
        {hits.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
            {hits.map((h) => (
              <li key={h.id}>
                <Link
                  href={safeAppPath(h.url, orgUrl(org.slug, orgRoutes.doc(h.id)))}
                  className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-surface-hover"
                >
                  <FileText className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
                  <span className="truncate">{h.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
