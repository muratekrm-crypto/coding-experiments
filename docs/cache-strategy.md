# Cache strategy

Principle: **correctness and authorization first**. NEXUS does not cache authorization decisions
or tenant data in shared server-side caches. Every request re-reads membership, role and session
state from PostgreSQL, so revocations take effect immediately. Speed comes from indexes, keyset
pagination, batched loaders and client-side caching that is kept fresh by realtime events.

## Layers

| Layer                         | What is cached                                                                                                                           | Freshness / invalidation                                                                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser HTTP cache            | Next.js static assets (`/_next/static/*`, content-hashed)                                                                                | Immutable, `Cache-Control: public, max-age=31536000, immutable` (served by Next).                                                                                          |
| Browser HTTP cache            | Attachment downloads                                                                                                                     | `private` responses with an `ETag` (sha256 of the bytes). Not shared by proxies: files are tenant data behind authentication.                                              |
| API responses                 | Nothing (JSON responses are `no-store` by default)                                                                                       | Data is per-user and permission-filtered; caching at proxies would risk cross-user leaks.                                                                                  |
| TanStack Query (per tab)      | Query results keyed by `['org', orgId, feature, …]`                                                                                      | `staleTime` 30 s by default (60 s for reference data such as members/teams/labels); realtime events invalidate or patch keys immediately; focus/reconnect refetch.         |
| Optimistic cache updates      | Pending mutations (board moves, status changes, messages, reactions)                                                                     | Applied immediately, rolled back on error, reconciled with the server response and realtime echoes (client ids / versions).                                                |
| Per-request memoization       | GraphQL DataLoaders, realtime revalidation org-context map                                                                               | Lives only for one request / one revalidation pass, so it cannot serve stale permissions.                                                                                  |
| Redis (ephemeral state)       | Rate-limit windows, WebSocket tickets (30 s), OAuth state, presence, typing, recent searches/documents                                   | TTL-based; losing Redis loses only ephemeral state (users re-login to sockets, presence repopulates).                                                                      |
| Collaboration engine (memory) | Loaded Yjs documents per API instance                                                                                                    | Updates are appended to PostgreSQL immediately and relayed via Redis to other instances; documents unload 5 s after the last peer leaves; snapshots every 2–10 s of edits. |
| PostgreSQL                    | Buffer cache, generated `tsvector` columns, denormalized counters (issue counters, channel seq, unread counts derived from read markers) | Maintained transactionally with the source rows.                                                                                                                           |

## Why there is no Redis read-through cache for entities

- The dominant reads (issue lists, boards, documents) are already index-only or index-range scans
  measured in single-digit milliseconds on the large seed (see
  [reviews/performance-review.md](reviews/performance-review.md)).
- A shared entity cache would need permission-aware keys and invalidation on every membership,
  visibility and role change — a large surface for cross-tenant leaks for small gains.
- Realtime fan-out already pushes changes to clients, so client caches stay fresh without polling.

## When to add a cache (decision rule)

Add a server-side cache only when (1) a measured query is a top contributor to p95 latency or
database load, (2) the cached value is not permission-filtered (or the key includes the full
permission context), and (3) there is a single, testable invalidation event. Document the cache
here with its key, TTL, invalidation trigger and failure behaviour (must fail open to the
database, never to stale authorization).

Candidates if load requires it: analytics aggregates per team (invalidate on `issue.*` for the
team, TTL 60 s), search result pages for identical queries per user (TTL 15 s), org settings and
feature flags (invalidate on `organization.updated`).
