# NEXUS — engineering conventions

Multi-tenant collaborative work platform (issues, projects, docs, databases, chat). pnpm monorepo.

```
apps/server     Fastify API (REST + GraphQL + WebSocket) and the BullMQ worker (src/worker.ts)
apps/web        Next.js (App Router) client
packages/shared isomorphic: domain constants, zod API contracts, authz policy, pure utils
packages/db     Drizzle schema, SQL migrations, db client, seed generator
docs/           architecture, ADRs, ops, reviews
e2e/            Playwright end-to-end tests
```

## Local services

- `scripts/dev-services.sh` starts PostgreSQL 16 + Redis 7 (the container may restart; rerun it if you see ECONNREFUSED).
- DB: `postgres://nexus:nexus@localhost:5432/nexus`. Migrate: `DATABASE_URL=… pnpm db:migrate`.

## Commands

- Typecheck one package: `pnpm --filter @nexus/server typecheck` (also `@nexus/shared`, `@nexus/db`, `@nexus/web`).
- Server integration tests (real Postgres/Redis, per-worker cloned DB): `cd apps/server && npx vitest run --project integration test/<module>`.
- Shared unit tests: `cd packages/shared && npx vitest run`.
- Lint: `pnpm lint`. Format: `pnpm format`.
- Never run `next build` from parallel agents (memory). Use `pnpm --filter @nexus/web typecheck`.

## Server rules (apps/server)

- **Routes**: declare with `defineRoute` (src/http/route.ts) in `src/modules/<module>/routes.ts`; the arrays are already registered in `src/modules/index.ts`. Org-scoped routes use `url: '/api/v1/orgs/:orgId/...'`, `auth: 'required'`, `org: true`, and `params` including `orgId`. Set `allowApiKey: true` on org routes usable by API keys (default for org routes is allowed unless `allowApiKey: false`).
- **Validation**: every params/query/body is a zod schema from `packages/shared/src/contracts/<module>.ts` (one file per module, already exported from `contracts/index.ts` as `<module>Contract`). Bodies use `.strict()` (mass-assignment defense). Responses also have zod schemas; they are validated in tests (a mismatch fails the test).
- **Authorization**: never write ad-hoc role checks. Load the resource context with the tenant-scoped loaders in `src/authz/resources.ts` (`loadTeam`, `loadIssue`, `loadProject`, `loadDocument`, `loadSpace`, `loadChannel`, `readableTeamIds`, …) and call `authorize(org, action, resource, 'Label')`. Concealed denials become 404, others 403/422. The policy itself lives in `packages/shared/src/authz/policy.ts` (+ matrix in `matrix.ts`); change both together with tests if a rule must change.
- **Tenant isolation**: every query on a tenant table filters by `organization_id = org.id`, including lookups by primary key. Ids from request bodies (assignee, label, project, team …) must be verified to belong to the same org (`assertMembers`, `assertTeamsInOrg`, or an explicit org-scoped select).
- **Transactions**: use `inTransaction(ctx, async (tx, hooks) => …)` (src/context.ts). Side effects (realtime publish, queue nudges) go in `hooks.afterCommit`. Use `SELECT … FOR UPDATE` / conditional `UPDATE … WHERE` for read-modify-write races; optimistic concurrency via a `version` column where clients edit concurrently.
- **Events**: state changes that other modules care about emit a typed domain event with `emit(tx, type, …)` from `src/events/catalog.ts` inside the same transaction (transactional outbox). Consumers (notifications, webhooks, automations, integrations) are registered in `src/jobs/consumers.ts` and must be idempotent.
- **History**: user-visible history → `recordActivity` (src/events/activity.ts). Security-sensitive actions → `recordAudit` (src/events/audit.ts; extend the `AuditAction` union).
- **Realtime**: `ctx.realtime.publish([formatRoom('team', teamId)], { type, orgId, actorId, data })` after commit. Publish to the narrowest room whose read permission implies visibility (team/project/issue/channel/doc rooms, `user:<id>` for personal data). Never publish private data to `org:` rooms.
- **Errors**: throw `AppError` subclasses from `src/lib/errors.ts`; DB constraint errors are mapped centrally (`src/lib/db-errors.ts`). Never leak stack traces or internal constraint names.
- **Pagination**: keyset only (`encodeCursor`/`decodeCursor` from `@nexus/shared`), `limit` ≤ 100, response `{ data, pageInfo: { nextCursor, hasMore } }`. Single resources: `{ data: … }`. Timestamps as ISO strings, calendar dates as `YYYY-MM-DD`.
- **Rich text**: store ProseMirror JSON validated by `richTextSchema` (packages/shared/src/utils/richtext.ts) plus a plain-text projection (`extractPlainText`). Never store or render HTML from users.
- **Rate limits**: add rules to `RATE_LIMITS` in src/lib/rate-limit.ts and reference them via `rateLimit` in `defineRoute`.
- **Secrets**: never log tokens/keys/passwords; store only hashes (sha256 for high-entropy tokens, argon2id for passwords) or `ctx.secretBox` ciphertext when plaintext is needed later (webhook signing secrets).
- **DB access**: Drizzle core query builder (`db.select/insert/update/delete`, explicit joins). No relational query API. Import `schema` from `@nexus/db`. Import operators from `drizzle-orm`.

## Web rules (apps/web)

- Next.js 16 App Router — APIs differ from older versions: read `apps/web/node_modules/next/dist/docs/` before using unfamiliar APIs (`proxy.ts` replaces middleware; `params`/`searchParams` are Promises in server components).
- Pages under `src/app/[orgSlug]/…` are client-heavy: data via TanStack Query hooks that call `http`/`orgPath` from `src/lib/api/client.ts` (handles CSRF, refresh, errors as `ApiError`). Put a feature's query keys + hooks in `src/lib/api/<feature>.ts`; keys start with `['org', orgId, '<feature>', …]` so realtime events can invalidate by prefix.
- Current org: `useOrg()` / `useOrgId()`; UI permission hints with `useOrg().can(action, resource)` (shared policy; the API stays authoritative).
- Realtime: `useRealtimeRoom(formatRoom('team', id), handler)` / `useInvalidateOn(room, types, keys)` from `src/lib/realtime/provider.tsx`.
- Extension points (append, do not restructure): sidebar sections `src/components/shell/sections/registry.tsx`, global overlays/quick-create `src/components/shell/overlays.tsx`, command palette commands `useRegisterCommands()` and search providers `PALETTE_PROVIDERS` (`src/components/shell/command-palette.tsx`), settings sections `SETTINGS_NAV` (`src/components/settings/settings-nav.tsx`).
- UI primitives in `src/components/ui/*` (Button/IconButton, Input, Field (labels + errors wired for a11y), Dialog, ConfirmDialog (destructive, type-to-confirm), Menu, Select, Popover, Tabs, Tooltip, Badge, Avatar, EmptyState, Skeleton, toast). Use them; do not add another component library.
- Every page: exactly one `<h1>` (use `PageHeader`), landmarks come from the shell, all interactive elements keyboard reachable with visible focus, icon-only buttons need labels (`IconButton label=`), color is never the only state indicator, `prefers-reduced-motion` respected, works at 320px width.
- i18n: all user-facing strings via `useT()`; add a namespace file per feature in `src/lib/i18n/messages/en/<ns>.ts` and the Turkish twin in `tr/<ns>.ts`, then register both in the `index.ts` files (types enforce identical keys). Dates: `useI18n().formatDate/formatRelative` for instants, `formatCalendarDate` for YYYY-MM-DD.
- Never render user content with `dangerouslySetInnerHTML` (rich text renders through Tiptap/React).

## Database (packages/db)

- Schema files per domain in `src/schema/*.ts`. Explicit names for constraints/indexes; justify each index in a comment.
- Change schema → edit the schema file → `cd packages/db && DATABASE_URL=postgres://nexus:nexus@localhost:5432/nexus npx drizzle-kit generate --name <module>_<change>` → read the SQL. Tests rebuild their template DB from `packages/db/migrations` automatically.

## Tests

- Integration tests live in `apps/server/test/<module>/*.test.ts`. Use `createTestApp()` and `apiClient(app).as(user)` from `test/helpers/app.ts`, and `createOrgFixture(t)` from `test/helpers/fixtures.ts` (org + one user per role + outsider + default team/space/channel).
- Every endpoint gets: happy path, validation failure, authorization (role boundaries + cross-tenant id → 404), and the concurrency/edge cases relevant to it. Regression tests for every bug fixed.
- Pure logic gets unit tests next to the code (`src/**/*.test.ts`) and property tests with `fast-check` where meaningful.
- Do not skip, `.only`, or weaken tests. Do not add `@ts-ignore`/`any` to silence errors.

## Commits

- Conventional, descriptive messages. Do not commit secrets, `.env`, build output or `storage/`.
