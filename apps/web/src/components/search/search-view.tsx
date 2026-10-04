'use client';

import { LIMITS, orgRoutes, orgUrl } from '@nexus/shared';
import { History, Search as SearchIcon, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { useProjectOptions, useTeams } from '@/lib/api/org-data';
import {
  SEARCH_TYPES,
  groupHits,
  normalizeQuery,
  queryProblem,
  safeAppPath,
  useAddRecentSearch,
  useClearRecentSearches,
  useRecentSearches,
  useSearchResults,
  type SearchHit,
  type SearchType,
} from '@/lib/api/search';
import { useHotkeys } from '@/lib/hooks/use-hotkeys';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { SearchHitIcon, SearchResultBody } from './search-result';
import { parseSearchUrl, searchQueryString, type SearchUrlState } from './search-url';
import { useDebouncedValue } from './use-debounced-value';

export const SEARCH_DEBOUNCE_MS = 250;
const PAGE_LIMIT = 50;
const ALL = '__all';

/** Move focus between result links (ArrowUp/Down, Home/End, j/k). */
function focusResult(container: HTMLElement | null, target: 'next' | 'prev' | 'first' | 'last') {
  const links = [...(container?.querySelectorAll<HTMLElement>('[data-result]') ?? [])];
  if (!links.length) return false;
  const index = links.indexOf(document.activeElement as HTMLElement);
  const next =
    target === 'first'
      ? 0
      : target === 'last'
        ? links.length - 1
        : target === 'next'
          ? Math.min(links.length - 1, index + 1)
          : index - 1;
  if (next < 0) return false;
  links[next]!.focus();
  return true;
}

export function SearchView() {
  const { t } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const url = useMemo(
    () => parseSearchUrl(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );
  const [text, setText] = useState(url.q);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const statusId = useId();

  // Back/forward or a palette "search everywhere" changes ?q= while the page is open.
  const [lastUrlQ, setLastUrlQ] = useState(url.q);
  if (url.q !== lastUrlQ) {
    setLastUrlQ(url.q);
    if (url.q !== debounced) setText(url.q);
  }

  // Latest requested URL state (router.replace is async): quick successive filter changes
  // build on each other instead of on a stale URL.
  const requested = useRef(url);
  useEffect(() => {
    requested.current = url;
  }, [url]);
  const replaceUrl = (next: Partial<SearchUrlState>) => {
    const merged = { ...requested.current, ...next };
    requested.current = merged;
    router.replace(`${pathname}${searchQueryString(merged)}`, { scroll: false });
  };

  // Debounced text → URL (replace: typing does not flood the history).
  useEffect(() => {
    if (debounced === url.q) return;
    replaceUrl({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the debounced text settles
  }, [debounced]);

  const q = normalizeQuery(debounced);
  const problem = queryProblem(q);
  const params = {
    q,
    types: url.type === 'all' ? [] : [url.type],
    ...(url.teamId ? { teamId: url.teamId } : {}),
    ...(url.projectId ? { projectId: url.projectId } : {}),
    limit: PAGE_LIMIT,
  };
  const results = useSearchResults(params);
  const recent = useRecentSearches({ enabled: problem === 'empty' });
  const addRecent = useAddRecentSearch();
  const clearRecent = useClearRecentSearches();
  const teams = useTeams();
  const projects = useProjectOptions();

  useEffect(() => {
    document.title = `${q ? `${q} · ` : ''}${t('search.title')} · ${t('common.appName')}`;
  }, [q, t]);

  const remember = () => {
    if (queryProblem(q) === null) addRecent.mutate(q);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (text !== debounced) replaceUrl({ q: text });
    const now = normalizeQuery(text);
    if (queryProblem(now) === null) addRecent.mutate(now);
    focusResult(resultsRef.current, 'first');
  };

  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && focusResult(resultsRef.current, 'first')) e.preventDefault();
    if (e.key === 'Escape' && text) {
      e.preventDefault();
      setText('');
    }
  };

  const onResultsKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, 'next' | 'prev' | 'first' | 'last'> = {
      ArrowDown: 'next',
      ArrowUp: 'prev',
      Home: 'first',
      End: 'last',
    };
    const target = map[e.key];
    if (!target || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (!focusResult(resultsRef.current, target) && target === 'prev') inputRef.current?.focus();
  };

  useHotkeys([
    { keys: 'j', handler: () => focusResult(resultsRef.current, 'next') },
    {
      keys: 'k',
      handler: () => focusResult(resultsRef.current, 'prev') || inputRef.current?.focus(),
    },
  ]);

  const hits = useMemo(
    () => (problem === null ? (results.data ?? []) : []),
    [problem, results.data],
  );
  const groups = useMemo(() => groupHits(hits), [hits]);
  const settled = problem === null && results.isSuccess && !results.isPlaceholderData;

  let content;
  if (problem === 'empty') {
    content = (
      <RecentSearches
        items={recent.data ?? []}
        loading={recent.isLoading}
        onPick={(value) => {
          setText(value);
          replaceUrl({ q: value });
          inputRef.current?.focus();
        }}
        onClear={() => clearRecent.mutate()}
      />
    );
  } else if (problem === 'tooLong') {
    content = (
      <p role="alert" className="px-4 py-6 text-sm text-danger sm:px-6">
        {t('search.tooLong', { max: LIMITS.searchQueryMax })}
      </p>
    );
  } else if (results.isError && !results.data) {
    content = (
      <EmptyState
        title={t('search.error')}
        action={
          <Button variant="secondary" onClick={() => void results.refetch()}>
            {t('common.retry')}
          </Button>
        }
      />
    );
  } else if (results.isLoading) {
    content = (
      <div className="flex flex-col gap-2 px-4 py-4 sm:px-6" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  } else if (settled && hits.length === 0) {
    content = (
      <EmptyState
        icon={<SearchIcon className="h-8 w-8" />}
        title={t('search.noResultsTitle', { query: q })}
        body={t('search.noResultsBody')}
      />
    );
  } else {
    content = (
      <div
        ref={resultsRef}
        onKeyDown={onResultsKeyDown}
        aria-label={t('search.resultsLabel')}
        aria-describedby={statusId}
        role="region"
        className={cn(
          'flex flex-col gap-6 px-4 py-4 sm:px-6',
          results.isPlaceholderData && 'opacity-70',
        )}
      >
        {groups.map(([type, list]) => (
          <ResultGroup
            key={type}
            type={type}
            hits={list}
            fallbackHref={orgUrl(org.slug, orgRoutes.search(q))}
            onOpen={remember}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageHeader title={t('search.title')} icon={<SearchIcon className="h-4 w-4" />} />
      <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:px-6">
        <form role="search" onSubmit={onSubmit} className="flex gap-2">
          <label htmlFor="search-input" className="sr-only">
            {t('search.inputLabel')}
          </label>
          <div className="relative flex-1">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle"
            />
            <Input
              ref={inputRef}
              id="search-input"
              type="search"
              value={text}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              maxLength={LIMITS.searchQueryMax * 2}
              placeholder={t('search.placeholder')}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onInputKeyDown}
              aria-describedby={statusId}
              className="h-10 pl-8"
            />
          </div>
          <Button type="submit" variant="primary" size="lg">
            {t('search.submit')}
          </Button>
        </form>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div
            role="group"
            aria-label={t('search.filters.type')}
            className="flex max-w-full flex-wrap gap-1"
          >
            {(['all', ...SEARCH_TYPES] as const).map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={url.type === type}
                onClick={() => replaceUrl({ type })}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-sm',
                  url.type === type
                    ? 'border-accent bg-accent-soft font-medium text-fg'
                    : 'border-border text-fg-muted hover:bg-surface-hover hover:text-fg',
                )}
              >
                {t(`search.types.${type}`)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="w-40">
              <Select
                aria-label={t('search.filters.team')}
                value={url.teamId ?? ALL}
                onValueChange={(v) => replaceUrl({ teamId: v === ALL ? null : v })}
                options={[
                  { value: ALL, label: t('search.filters.allTeams') },
                  ...(teams.data ?? []).map((team) => ({ value: team.id, label: team.name })),
                ]}
              />
            </div>
            <div className="w-40">
              <Select
                aria-label={t('search.filters.project')}
                value={url.projectId ?? ALL}
                onValueChange={(v) => replaceUrl({ projectId: v === ALL ? null : v })}
                options={[
                  { value: ALL, label: t('search.filters.allProjects') },
                  ...(projects.data ?? []).map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            </div>
          </div>
        </div>
        <p id={statusId} role="status" className="text-xs text-fg-subtle">
          {problem === null
            ? results.isFetching
              ? t('search.searching')
              : settled
                ? `${t('search.results', { count: hits.length })}. ${hits.length ? t('search.keyboardHint') : ''}`
                : ''
            : ''}
        </p>
      </div>
      {content}
    </div>
  );
}

function ResultGroup({
  type,
  hits,
  fallbackHref,
  onOpen,
}: {
  type: SearchType;
  hits: SearchHit[];
  fallbackHref: string;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="mb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle"
      >
        {t('search.groupHeading', { type: t(`search.types.${type}`), count: hits.length })}
      </h2>
      <ul className="flex flex-col">
        {hits.map((hit) => (
          <li key={`${hit.type}:${hit.id}`}>
            <Link
              href={safeAppPath(hit.url, fallbackHref)}
              data-result=""
              onClick={onOpen}
              className="flex items-start gap-3 rounded-md px-2 py-2 hover:bg-surface-hover focus-visible:bg-surface-hover"
            >
              <span className="mt-0.5">
                <SearchHitIcon hit={hit} />
              </span>
              <SearchResultBody hit={hit} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecentSearches({
  items,
  loading,
  onPick,
  onClear,
}: {
  items: Array<{ id: string; query: string }>;
  loading: boolean;
  onPick: (query: string) => void;
  onClear: () => void;
}) {
  const { t } = useI18n();
  const headingId = useId();
  if (loading) {
    return (
      <div className="px-4 py-4 sm:px-6" aria-hidden="true">
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (!items.length) {
    return (
      <EmptyState
        icon={<SearchIcon className="h-8 w-8" />}
        title={t('search.emptyTitle')}
        body={t('search.emptyBody')}
      />
    );
  }
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2 px-4 py-4 sm:px-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">
          {t('search.recent.title')}
        </h2>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<X className="h-3.5 w-3.5" />}
          aria-label={t('search.recent.clearLabel')}
          onClick={onClear}
        >
          {t('search.recent.clear')}
        </Button>
      </div>
      <ul className="flex flex-col">
        {items.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onPick(r.query)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-hover"
            >
              <History className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden="true" />
              <span className="truncate">{r.query}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-fg-subtle">{t('search.emptyBody')}</p>
    </section>
  );
}
