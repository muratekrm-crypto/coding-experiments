# NEXUS architecture

NEXUS is a multi-tenant collaborative work platform: issues and projects (Linear/Jira), documents
and databases (Notion/Airtable), chat (Slack/Discord), notifications, automations, webhooks and
integrations. This document is the map; the reasoning behind individual decisions lives in the
[ADRs](adr/README.md).

## 1. System context

```mermaid
flowchart LR
  user([Browser]) -->|HTTPS| proxy[Caddy reverse proxy]
  proxy -->|/api, /graphql, /ws, /health, /ready| api[API process<br/>Fastify: REST + GraphQL + WebSocket]
  proxy -->|everything else| web[Next.js server<br/>app shell + static assets]
  api --> pg[(PostgreSQL 16)]
  api --> redis[(Redis 7)]
  worker[Worker process<br/>BullMQ consumers + scheduler] --> pg
  worker --> redis
  api --> storage[(File storage<br/>local disk / object storage)]
  worker --> storage
  worker -->|SMTP / dev outbox| mail[Email provider]
  worker -->|signed HTTPS| hooks[Customer webhook endpoints<br/>Slack / GitHub / generic]
  github[GitHub] -->|signed webhooks| api
```

- **One public origin.** The proxy routes `/api/*`, `/graphql`, `/ws`, `/health` and `/ready` to
  the API and everything else to Next.js, so cookies stay first-party and no CORS is needed in
  the browser path (ADR 0013).
- **Two backend processes from one codebase** (`apps/server`): `dist/main.js` (HTTP + WebSocket)
  and `dist/worker.js` (background jobs and schedules). Both are stateless and scale horizontally;
  coordination happens through PostgreSQL (row locks, advisory locks, unique keys) and Redis
  (pub/sub, BullMQ, rate limits, short-lived tickets).

## 2. Repository layout

| Path              | Contents                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/server`     | Fastify API, WebSocket gateway, GraphQL, BullMQ worker, email, storage, search. `src/modules/<module>/` holds routes + services per domain.                  |
| `apps/web`        | Next.js 16 App Router client (TanStack Query, Radix primitives, Tiptap, dnd-kit, TanStack Virtual).                                                          |
| `packages/shared` | Isomorphic code used by both apps: domain constants, zod API contracts, the authorization policy and matrix, rich-text sanitizer, route map, pure utilities. |
| `packages/db`     | Drizzle schema, reviewed SQL migrations, DB client, deterministic seed generator.                                                                            |
| `e2e`             | Playwright end-to-end tests (multi-user, accessibility checks).                                                                                              |
| `deploy`          | Dockerfiles and the Caddy configuration.                                                                                                                     |
| `docs`            | This documentation, ADRs, operations runbooks, review reports.                                                                                               |

`packages/shared` is consumed as TypeScript source (no build step); the server bundles it with
tsup and Next transpiles it (`transpilePackages`).

## 3. Server internals

```mermaid
flowchart TB
  subgraph HTTP request
    A[Fastify onRequest:<br/>request id, logger child, metrics timer] --> B[defineRoute pipeline]
    B --> B1[zod parse params / query / body<br/>strict bodies, prototype-pollution-safe JSON]
    B1 --> B2[authenticate:<br/>access-token cookie or Bearer API key<br/>session checked per request]
    B2 --> B3[CSRF double-submit check<br/>for cookie-authenticated writes]
    B3 --> B4[loadOrgContext:<br/>membership → role, 404 for non-members,<br/>API key org binding + scopes]
    B4 --> B5[rate limit rule<br/>Redis sliding window]
    B5 --> B6[handler → module service]
    B6 --> B7[response schema validation<br/>non-production]
  end
  B6 --> S[(service: loaders → authorize → inTransaction)]
  S --> T[tx: writes + emit domain event<br/>+ recordActivity / recordAudit]
  T -->|commit| H[afterCommit hooks:<br/>realtime publish, queue nudge]
```

### 3.0 API conventions and limits

- **Envelopes:** single resources `{ data }`; lists `{ data, pageInfo: { nextCursor, hasMore } }`
  with keyset cursors and `limit ≤ 100`; errors `{ error: { code, message, status, requestId,
details? } }`. Validation failures are 400 `validation_error` (unknown body fields included:
  bodies are strict), business-rule refusals 422, concealed resources 404.
- **Partial updates:** every PATCH body must set at least one field; `{}` is a 400 rather than a
  silent no-op write (`hasSomeField` in `contracts/common.ts`). Concurrent editors send the
  resource `version` and get 409 on a stale write.
- **Reference data is bounded, not paginated.** Sets that pickers, sidebars and settings pages load
  whole are capped at creation by `QUOTAS` (`packages/shared/src/domain/constants.ts`): teams,
  labels, spaces, custom fields, templates, milestones, pending invitations, organizations per
  person (refused with 422 `details.reason = 'quota_exceeded'`), channel pins and document
  favorites; active sessions per person evict the least recently used one instead of refusing a
  sign-in. Quota checks run under a scope lock (`lib/quota.ts`) so concurrent creators cannot
  overshoot.
- **Rate limits:** a global per-principal budget (`RATE_LIMITS.api`, per IP when anonymous) plus
  per-route rules; responses carry `RateLimit-Limit`/`RateLimit-Remaining` and 429s `Retry-After`.
- **Compatibility:** `docs/api/openapi.json` and `docs/api/schema.graphql` are committed
  snapshots; CI fails on breaking changes to them (`src/http/api-compat.ts`).
- **Conformance:** `test/http/conformance.test.ts` drives every org-scoped operation with
  degenerate input (empty PATCH, malformed ids, unknown fields, malformed JSON, wrong content
  type) and requires a 4xx with the error envelope.

### 3.1 Modules

Each module under `apps/server/src/modules/` owns its routes (`routes.ts`), services and tests
(`apps/server/test/<module>`). Cross-module calls go through exported service functions, never
through another module's tables directly, except for read-only joins in loaders.

| Module                                 | Responsibility                                                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `organizations`                        | orgs, slugs, settings, memberships and roles, invitations, ownership transfer, deletion (soft, purged by the worker) |
| `teams`                                | teams, team membership, workflow states (validated workflows), labels, issue templates, custom fields                |
| `issues`                               | issues, per-team numbering, board ordering, bulk edits, relations, watchers, calendar, recurrence                    |
| `projects`                             | projects, milestones, dependencies, project updates, analytics                                                       |
| `comments` / `attachments`             | threaded comments with reactions; uploads with content sniffing, linking and safe download                           |
| `documents` / `databases`              | spaces, page trees, Yjs collaborative editing, versions; Notion-style databases with a SQL query engine              |
| `chat`                                 | channels, DMs, threads, reactions, pins, read markers, unread counts                                                 |
| `notifications`                        | in-app notifications, settings, instant and digest email                                                             |
| `search`, `dashboards`, `views`        | global search provider, analytics widgets, saved views                                                               |
| `webhooks`, `integrations`, `api-keys` | outgoing signed webhooks with retries; GitHub/Slack/email/generic integrations; API keys                             |
| `automations`                          | rule engine (WHEN trigger AND conditions THEN actions) driven by domain events                                       |
| `activity`, `audit`                    | read APIs over the append-only `activities` and `audit_logs` tables                                                  |
| `dev`                                  | development-only routes (email previews); return 404 unless `DEV_ROUTES=true` and never in production                |

### 3.2 Authentication (ADR 0003)

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant DB as PostgreSQL
  B->>A: POST /auth/login (email, password, rememberMe)
  A->>A: rate limits (IP + account), argon2id verify
  A->>DB: INSERT session; INSERT refresh_token (sha256)
  A-->>B: Set-Cookie nx_at (JWT 15 min: sub, sid), nx_rt (opaque), nx_csrf
  B->>A: GET /api/v1/... (cookie nx_at, X-CSRF-Token on writes)
  A->>DB: session sid active? (every request)
  A-->>B: 200
  B->>A: POST /auth/refresh (nx_rt)
  A->>DB: rotate: mark old token used, INSERT new token
  alt token already rotated more than 30 s ago (reuse = theft)
    A->>DB: revoke session, audit refresh_token_reuse
    A-->>B: 401
  else valid
    A-->>B: new nx_at + nx_rt
  end
```

- Passwords: argon2id (19 MiB, t=2, p=1). Login, registration and token endpoints are rate limited
  per IP and per account; login, reset and magic-link responses never reveal whether an account
  exists (registration answers 409 for a taken address — an accepted residual risk).
- A login creates a **session row**. The browser receives a 15-minute HS256 access token (claims:
  user id, session id) in the `nx_at` httpOnly cookie and an opaque refresh token in `nx_rt`
  (httpOnly, path `/api/v1/auth`, persistent only with "remember me").
- Every authenticated request re-checks that the session is still active, so revocation (logout,
  logout-all, password change/reset, admin removal, suspicious refresh reuse) takes effect
  immediately rather than after token expiry.
- Refresh tokens rotate on every use. The previous token stays valid for a 30-second grace window
  (parallel tabs); presenting an older token is treated as theft: the whole session is revoked and
  audited.
- Email verification, password reset, magic links and email change use single-use tokens stored as
  SHA-256 hashes and consumed with a conditional `UPDATE … RETURNING`.
- OAuth (GitHub, Google, and a dev provider for tests) uses PKCE, a Redis-held state, and a
  browser-binding cookie to stop login CSRF; redirect targets are restricted to same-origin paths.
- API keys (`nxk_<prefix>_<secret>`) are bound to one organization and a scope set; only the
  SHA-256 of the key is stored.
- WebSocket connections authenticate with a single-use 30-second ticket obtained over HTTPS.

### 3.3 Authorization (ADR 0004) and tenant isolation (ADR 0005)

```mermaid
flowchart TB
  R[Request] --> P[Principal: session user or API key]
  P --> O["loadOrgContext: membership → role (404 for non-members);<br/>API key: bound org + scopes"]
  O --> L["Tenant-scoped loader (loadIssue, loadTeam, loadSpace …)<br/>WHERE organization_id = org.id"]
  L --> C{"can(subject, action, resource)<br/>packages/shared/src/authz/policy.ts"}
  C -->|allow| S[Service: transaction, events, activity/audit]
  C -->|deny, existence would leak| N404[404 not_found]
  C -->|deny, invalid target / archived| N422[422 unprocessable]
  C -->|deny otherwise| N403[403 forbidden]
```

- One pure function, `can(subject, action, resource)` in `packages/shared/src/authz/policy.ts`,
  decides every permission (roles Owner/Admin/Member/Guest/Viewer, plus team/project/space/channel
  membership and visibility). The web app uses the same function for UI hints; the API is
  authoritative.
- Services never check roles ad hoc: they load a tenant-scoped resource context
  (`src/authz/resources.ts` loaders always filter by `organization_id`) and call `authorize()`.
  Denials that would reveal existence (non-member, private resource) become **404**; invalid
  targets/archived resources become **422**; everything else **403**.
- The policy is exercised by a generated roles × resources × actions matrix
  ([authorization-matrix.md](authorization-matrix.md)) that drives both unit tests and docs, and by
  integration tests that probe every endpoint with every role plus an outsider and cross-tenant ids.

### 3.4 Domain events, outbox and jobs (ADR 0008)

```mermaid
sequenceDiagram
  participant S as Service (API)
  participant DB as PostgreSQL
  participant D as Dispatcher (worker)
  participant Q as BullMQ (Redis)
  participant C as Consumers (worker)
  S->>DB: BEGIN; write rows; INSERT outbox_events; COMMIT
  S-->>Q: afterCommit nudge (best effort)
  D->>DB: SELECT … FOR UPDATE SKIP LOCKED (undispatched)
  D->>Q: add job per accepting consumer (jobId = consumer-eventId)
  D->>DB: mark dispatched (only after enqueue succeeded)
  Q->>C: notifications / webhooks / automations / integrations
  C->>DB: idempotent effects (unique keys, ON CONFLICT DO NOTHING)
```

- Events are written in the same transaction as the state change, so no event is lost and none is
  emitted for a rolled-back change. Deterministic job ids make re-dispatch after a crash a no-op.
- Consumers must be idempotent: notifications (`(event_id, user_id, type)` unique), webhook
  deliveries (`(endpoint_id, event_id)` unique), automation runs (`(automation_id, event_id)`
  unique), integration events (`(integration_id, external_id)` unique).
- Final failures are dead-lettered into `job_failures` with a redacted payload.
- Scheduled maintenance (UTC): email and webhook sweeps and Yjs compaction every minute,
  recurring issues every 15 minutes, notification digests hourly, cleanup of invitations,
  sessions, tokens and orphaned attachments hourly, retention and purge of deleted organizations
  daily. Schedules are idempotent upserts, so any number of worker replicas can start safely.

### 3.5 Realtime (ADR 0006)

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API (REST)
  participant G as Gateway (/ws, any API replica)
  participant R as Redis pub/sub
  B->>A: POST /auth/ws-ticket
  A-->>B: single-use ticket (30 s)
  B->>G: WebSocket /ws?ticket=… (Origin checked)
  G-->>B: ready (heartbeat 25 s)
  B->>G: subscribe issue:123
  G->>G: authorizeRoom (same loaders + policy as REST)
  G->>R: SUBSCRIBE room channel (ref-counted per replica)
  G-->>B: subscribed
  Note over A,R: a service commits a change
  A->>R: PUBLISH issue:123 event (after commit)
  R->>G: event
  G-->>B: event
  A->>R: control: revalidate / revalidate_room / session_revoked
  R->>G: control
  G-->>B: unsubscribed (revoked) or close 4409
```

- WebSocket endpoint `/ws`. Clients subscribe to rooms: `org`, `team`, `project`, `issue`,
  `channel`, `doc`, `space`, `user`. Each subscription is authorized with the same loaders and
  policy as REST; unauthorized rooms answer `not_found`.
- Services publish after commit to the **narrowest** room whose readers may see the data (private
  team names never go to `org:` rooms). Redis pub/sub fans messages out across API replicas.
- Membership/role changes, session revocation and user removal are broadcast on a control channel;
  every gateway re-validates the affected sockets' subscriptions immediately (and periodically),
  dropping rooms the user may no longer read.
- Heartbeats (25 s), per-connection message rate limits, payload size limits, typing indicators
  and presence (org room) are handled by the gateway.
- Documents use **Yjs**: `doc.sync` / `doc.awareness` frames carry y-protocols messages between
  browsers and the collaboration engine. Accepted updates are appended to `document_updates`,
  relayed to other API instances over Redis, and compacted into periodic snapshots (`ydoc_state` +
  sanitized JSON + plain text for search). Read-only peers' updates are dropped server-side.

### 3.5a Webhook delivery

```mermaid
sequenceDiagram
  participant O as Outbox dispatcher
  participant W as webhooks consumer
  participant DB as PostgreSQL
  participant D as deliver job
  participant E as Endpoint (customer)
  O->>W: event (job id webhooks-<eventId>)
  W->>DB: INSERT delivery per subscribed endpoint (unique endpoint_id, event_id)
  W->>D: enqueue webhooks:deliver
  D->>DB: claim lease (locked_until = now + 60 s), short transaction
  D->>D: resolve DNS, refuse private/loopback targets (SSRF)
  D->>E: POST JSON; Nexus-Event-Id; Nexus-Signature t=…,v1=HMAC-SHA256(secret, t.body)
  E-->>D: status (10 s timeout)
  D->>DB: record attempt (redacted, 2 KiB excerpt) if the lease is still held
  alt 2xx
    D->>DB: delivered
  else failure, attempts < 7
    D->>DB: next_attempt_at = 30 s, 2 min, 10 min, 1 h, 6 h, 12 h
  else attempts exhausted
    D->>DB: dead (manual retry possible)
  end
  Note over D,DB: every failed attempt increments the endpoint's consecutive failures (reset on success); 20 in a row auto-disable it (audited)
```

Receivers verify the signature with a 5-minute timestamp tolerance (replay window) and deduplicate
on `Nexus-Event-Id` (delivery is at-least-once). Admins can retry a delivery manually.

### 3.6 Storage, email and search

- Files go through a `StorageDriver` (local disk now, S3-compatible later; ADR 0007). Uploads are
  size-limited, content-sniffed (declared type must match the bytes), stored under random keys,
  and served with `Content-Disposition`, `X-Content-Type-Options: nosniff` and a restrictive CSP;
  active content types are never served inline.
- Email is rendered from typed templates (en/tr), queued in `email_outbox` in the same transaction
  as the triggering change, and delivered by the worker (SMTP in production, a dev outbox
  viewable via `/api/v1/dev/emails` in development and tests).
- Search uses PostgreSQL full-text (`tsvector` generated columns, `simple` configuration for
  language neutrality) plus trigram similarity for typo tolerance, behind a `SearchProvider`
  interface (ADR 0012). Results are filtered to what the caller can read before ranking.

### 3.7 Observability

- **Logs**: pino JSON with `service`, `pid`, request id and trace id; secrets are removed by path
  redaction and pattern scrubbing (`src/lib/redact.ts`), and query strings are scrubbed of tokens.
- **Request ids**: accepted from the proxy (`X-Request-Id`) or generated, echoed in responses and
  error bodies, attached to logs, jobs and events.
- **Metrics**: Prometheus via `/metrics` on the API and on the worker's health port (bearer token
  required in production): HTTP latency and counts per route, WebSocket connections/messages, job
  outcomes and durations, undispatched outbox events, DB pool usage, rate-limit hits.
- **Tracing**: `withSpan()` over the OpenTelemetry API; a no-op unless an SDK/exporter is registered
  at startup, so tracing can be enabled per deployment without code changes.
- **Health**: `/health` (liveness), `/ready` (database + Redis, 503 when degraded); the worker has
  its own `/health` and `/ready` on `WORKER_HEALTH_PORT` and writes a heartbeat key read by the
  API's readiness report.

## 4. Web client

- App Router with a thin server layer: `src/proxy.ts` sets a per-request nonce CSP and redirects
  signed-out users away from org routes (using a non-sensitive routing hint cookie); pages are
  client components that fetch through TanStack Query.
- `src/lib/api/client.ts` handles CSRF headers, single-flight refresh on 401 (shared across tabs
  via BroadcastChannel), and typed `ApiError`s. Feature hooks live in `src/lib/api/<feature>.ts`
  with query keys prefixed by `['org', orgId, …]` so realtime events can invalidate by prefix.
- `src/lib/realtime` wraps the WebSocket (ticket auth, reconnect with backoff, resubscribe,
  heartbeat). Features subscribe to rooms with `useRealtimeRoom` / `useInvalidateOn`.
- All links are built with the shared route map (`packages/shared/src/utils/routes.ts`), the same
  one the server uses for notification, search, email and Slack deep links.
- Rich text uses Tiptap with an extension list matching the server sanitizer; stored JSON is
  rendered by a React renderer (never `innerHTML`).
- Accessibility (WCAG 2.2 AA), i18n (English and Turkish with type-enforced parity), dark mode
  (system/light/dark persisted), and responsive layouts from 320 px are cross-cutting
  requirements checked by unit tests and axe in Playwright.

## 5. Data model

High-level entities (every tenant table carries `organization_id`; see [database.md](database.md)
for all tables, constraints, indexes, retention and migration policy):

```mermaid
erDiagram
  ORGANIZATION ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : joins
  USER ||--o{ SESSION : "signs in"
  ORGANIZATION ||--o{ TEAM : has
  TEAM ||--o{ WORKFLOW_STATE : defines
  TEAM ||--o{ TEAM_MEMBER : has
  TEAM ||--o{ ISSUE : numbers
  ISSUE }o--|| WORKFLOW_STATE : "is in"
  ISSUE }o--o{ LABEL : tagged
  ISSUE ||--o{ COMMENT : has
  ISSUE |o--o{ ISSUE : "parent of"
  ISSUE ||--o{ ISSUE_RELATION : relates
  ORGANIZATION ||--o{ PROJECT : has
  PROJECT }o--o{ TEAM : spans
  PROJECT ||--o{ MILESTONE : has
  PROJECT ||--o{ PROJECT_UPDATE : posts
  ISSUE }o--o| PROJECT : "belongs to"
  ORGANIZATION ||--o{ SPACE : has
  SPACE ||--o{ DOCUMENT : contains
  DOCUMENT |o--o{ DOCUMENT : "parent of"
  DOCUMENT ||--o{ DOCUMENT_VERSION : versions
  DOCUMENT ||--o| DATABASE_DEF : "is a database"
  DATABASE_DEF ||--o{ DATABASE_ROW : rows
  ORGANIZATION ||--o{ CHANNEL : has
  CHANNEL ||--o{ MESSAGE : contains
  MESSAGE |o--o{ MESSAGE : "thread replies"
  ORGANIZATION ||--o{ OUTBOX_EVENT : emits
  ORGANIZATION ||--o{ ACTIVITY : "append-only history"
  ORGANIZATION ||--o{ AUDIT_LOG : "append-only audit"
  ORGANIZATION ||--o{ WEBHOOK_ENDPOINT : configures
  WEBHOOK_ENDPOINT ||--o{ WEBHOOK_DELIVERY : delivers
  ORGANIZATION ||--o{ AUTOMATION : runs
  ORGANIZATION ||--o{ API_KEY : issues
  USER ||--o{ NOTIFICATION : receives
```

## 6. Deployment topology

See [deployment.md](deployment.md) and [scaling.md](scaling.md). Production runs N API replicas,
M worker replicas, one PostgreSQL primary (+ replicas for read scaling and failover), Redis with
persistence (`noeviction`, required by BullMQ), and an object store for files.
