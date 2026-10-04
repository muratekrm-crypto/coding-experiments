import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchHit } from '@/lib/api/search';

const ORG_ID = '00000000-0000-4000-8000-000000000001';
const TEAM_ID = '00000000-0000-4000-8000-0000000000aa';

// Network: capture every search request with its AbortSignal; resolve manually.
const calls: Array<{ path: string; query: Record<string, unknown>; signal?: AbortSignal }> = [];
vi.mock('@/lib/api/client', () => ({
  http: {
    get: vi.fn((path: string, query: Record<string, unknown>, signal?: AbortSignal) => {
      calls.push({ path, query, signal });
      return new Promise((resolve, reject) => {
        signal?.addEventListener('abort', () =>
          reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
        );
        setTimeout(() => resolve({ data: [] }), 1_000);
      });
    }),
    post: vi.fn(() => Promise.resolve({ data: {} })),
    delete: vi.fn(() => Promise.resolve()),
  },
  orgPath: (orgId: string, ...s: string[]) => `/api/v1/orgs/${orgId}/${s.join('/')}`,
}));
vi.mock('@/lib/org/org-provider', () => ({ useOrgId: () => ORG_ID }));

const { groupHits, normalizeQuery, queryProblem, safeAppPath, useSearchResults } =
  await import('@/lib/api/search');
const { parseSearchUrl, searchQueryString } = await import('../search-url');
const { useDebouncedValue } = await import('../use-debounced-value');

afterEach(cleanup);

describe('search URL state', () => {
  it('parses q, a valid type and uuid filters', () => {
    expect(
      parseSearchUrl(new URLSearchParams(`q=login+bug&type=issue&team=${TEAM_ID}&project=nope`)),
    ).toEqual({ q: 'login bug', type: 'issue', teamId: TEAM_ID, projectId: null });
  });

  it('drops unknown types and malformed ids', () => {
    expect(parseSearchUrl(new URLSearchParams('type=secrets&team=../../x'))).toEqual({
      q: '',
      type: 'all',
      teamId: null,
      projectId: null,
    });
  });

  it('round-trips through the query string', () => {
    const state = { q: 'a&b=c #1', type: 'message' as const, teamId: TEAM_ID, projectId: null };
    expect(parseSearchUrl(new URLSearchParams(searchQueryString(state).slice(1)))).toEqual(state);
    expect(searchQueryString({ q: '', type: 'all', teamId: null, projectId: null })).toBe('');
  });
});

describe('query normalization', () => {
  it('normalizes like the server (NFKC, whitespace, controls)', () => {
    expect(normalizeQuery('  ＥＮＧ－４２  ')).toBe('ENG-42');
    expect(normalizeQuery('a\tb\nc')).toBe('a b c');
    expect(normalizeQuery('x‮y')).toBe('xy');
  });

  it('flags empty and too-long queries', () => {
    expect(queryProblem('')).toBe('empty');
    expect(queryProblem('a'.repeat(201))).toBe('tooLong');
    expect(queryProblem('ok')).toBeNull();
  });

  it('only follows same-origin app paths', () => {
    expect(safeAppPath('/acme/issue/ENG-1', '/f')).toBe('/acme/issue/ENG-1');
    expect(safeAppPath('//evil.example/x', '/f')).toBe('/f');
    expect(safeAppPath('https://evil.example', '/f')).toBe('/f');
    expect(safeAppPath('javascript:alert(1)', '/f')).toBe('/f');
    expect(safeAppPath('/\\evil.example', '/f')).toBe('/f');
  });
});

describe('groupHits', () => {
  const hit = (type: SearchHit['type'], id: string): SearchHit => ({
    type,
    id,
    title: id,
    snippet: null,
    url: `/acme/${id}`,
    score: 0.5,
    meta: {},
  });

  it('groups by type in order of each group’s best hit', () => {
    const groups = groupHits([hit('project', 'p1'), hit('issue', 'i1'), hit('project', 'p2')]);
    expect(groups.map(([type, hits]) => [type, hits.map((h) => h.id)])).toEqual([
      ['project', ['p1', 'p2']],
      ['issue', ['i1']],
    ]);
  });
});

describe('debounce + abort', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    calls.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  it('debounces a value until it stops changing', () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 250), {
      initialProps: { v: 'a' },
    });
    rerender({ v: 'ab' });
    act(() => void vi.advanceTimersByTime(100));
    rerender({ v: 'abc' });
    act(() => void vi.advanceTimersByTime(200));
    expect(result.current).toBe('a');
    act(() => void vi.advanceTimersByTime(60));
    expect(result.current).toBe('abc');
  });

  function Probe({ text }: { text: string }) {
    const q = normalizeQuery(useDebouncedValue(text, 250));
    useSearchResults({ q, types: [], limit: 8 });
    return null;
  }

  function wrapper(client: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
  }

  it('sends one request per settled query and aborts the superseded one', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const Wrapper = wrapper(client);
    const view = render(
      <Wrapper>
        <Probe text="" />
      </Wrapper>,
    );
    for (const text of ['l', 'lo', 'log', 'logi']) {
      view.rerender(
        <Wrapper>
          <Probe text={text} />
        </Wrapper>,
      );
      await act(async () => void vi.advanceTimersByTime(50));
    }
    expect(calls).toHaveLength(0); // still typing
    await act(async () => void vi.advanceTimersByTime(300));
    expect(calls).toHaveLength(1);
    expect(calls[0]!.query).toMatchObject({ q: 'logi', limit: 8 });
    const first = calls[0]!.signal!;
    expect(first.aborted).toBe(false);

    view.rerender(
      <Wrapper>
        <Probe text="login" />
      </Wrapper>,
    );
    await act(async () => void vi.advanceTimersByTime(300));
    expect(calls).toHaveLength(2);
    expect(calls[1]!.query).toMatchObject({ q: 'login' });
    expect(first.aborted).toBe(true);
    expect(calls[1]!.signal!.aborted).toBe(false);
    view.unmount();
    client.clear();
  });

  it('does not request for an empty or whitespace-only query', async () => {
    const client = new QueryClient();
    const Wrapper = wrapper(client);
    render(
      <Wrapper>
        <Probe text="   " />
      </Wrapper>,
    );
    await act(async () => void vi.advanceTimersByTime(500));
    expect(calls).toHaveLength(0);
    client.clear();
  });
});
