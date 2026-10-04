'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { Command as Cmdk } from 'cmdk';
import { Search as SearchIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  groupHits,
  normalizeQuery,
  queryProblem,
  safeAppPath,
  useAddRecentSearch,
  useSearchResults,
} from '@/lib/api/search';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { SearchHitIcon, SearchResultBody } from './search-result';
import { useDebouncedValue } from './use-debounced-value';

export const PALETTE_SEARCH_LIMIT = 8;
export const PALETTE_DEBOUNCE_MS = 200;

const GROUP_CLASS =
  'mb-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-subtle';
const ITEM_CLASS =
  'flex cursor-default items-center gap-2 rounded-md px-2 py-2 text-sm data-[selected=true]:bg-surface-hover';

/**
 * Global search inside the command palette (Cmd+K): the top results for the typed text,
 * grouped by type, plus "Search everywhere for …" which opens the search page.
 */
export function SearchPaletteResults({ query, close }: { query: string; close: () => void }) {
  const { t } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const debounced = useDebouncedValue(query, PALETTE_DEBOUNCE_MS);
  const q = normalizeQuery(debounced);
  const typed = normalizeQuery(query);
  const results = useSearchResults(
    { q, types: [], limit: PALETTE_SEARCH_LIMIT },
    { enabled: typed.length > 0 },
  );
  const addRecent = useAddRecentSearch();
  if (!typed || queryProblem(typed) === 'tooLong') return null;

  const searchPage = orgUrl(org.slug, orgRoutes.search(typed));
  const go = (href: string, remember: boolean) => {
    if (remember && queryProblem(q) === null) addRecent.mutate(q);
    close();
    router.push(href);
  };
  const groups = q && queryProblem(q) === null ? groupHits(results.data ?? []) : [];

  return (
    <>
      {groups.map(([type, hits]) => (
        <Cmdk.Group key={type} heading={t(`search.types.${type}`)} className={GROUP_CLASS}>
          {hits.map((hit) => (
            <Cmdk.Item
              key={`${hit.type}:${hit.id}`}
              value={`search:${hit.type}:${hit.id}`}
              onSelect={() => go(safeAppPath(hit.url, searchPage), true)}
              className={ITEM_CLASS}
            >
              <SearchHitIcon hit={hit} size={18} />
              <SearchResultBody hit={hit} compact />
            </Cmdk.Item>
          ))}
        </Cmdk.Group>
      ))}
      <Cmdk.Group heading={t('search.title')} className={GROUP_CLASS}>
        <Cmdk.Item
          value="search:everywhere"
          onSelect={() => go(searchPage, false)}
          className={ITEM_CLASS}
        >
          <SearchIcon className="h-4 w-4 text-fg-muted" aria-hidden="true" />
          <span className="flex-1 truncate">{t('search.everywhere', { query: typed })}</span>
        </Cmdk.Item>
        {results.isFetching ? (
          <Cmdk.Loading className="px-2 py-1 text-xs text-fg-subtle" label={t('search.searching')}>
            {t('search.searching')}
          </Cmdk.Loading>
        ) : null}
      </Cmdk.Group>
    </>
  );
}
