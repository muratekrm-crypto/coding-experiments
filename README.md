# NEXUS

A multi-tenant collaborative work platform: issue tracking with custom workflows and boards,
projects and roadmaps, real-time collaborative documents, Notion-style databases, team chat,
dashboards, automations, notifications and integrations, in one workspace with one permission
model.

```
apps/server      Fastify API (REST + GraphQL + WebSocket) and the BullMQ worker
apps/web         Next.js App Router client
packages/shared  Isomorphic domain constants, zod API contracts, authorization policy, utilities
packages/db      Drizzle schema, SQL migrations, database client, deterministic seed generator
e2e/             Playwright end-to-end tests
docs/            Architecture, ADRs, operations runbooks, reviews
deploy/          Dockerfiles, Caddy reverse proxy
```

## Features

- **Workspaces.** Several organizations per person, invitations, five roles (Owner, Admin,
  Member, Guest, Viewer) checked by one central policy, strict tenant isolation, audit log.
- **Accounts.** Email + password (argon2id), email verification, password reset, magic links,
  OAuth sign-in, device sessions with sign-out everywhere, API keys with scopes.
- **Issues.** Teams with custom workflows, priorities, estimates, labels, due dates, sub-issues,
  relations, templates, recurring issues, custom fields, bulk edit, duplicate, move between teams,
  list/board/calendar views with saved views, keyboard navigation and quick create.
- **Projects.** Milestones, roadmap timeline, dependencies, status updates, per-project issue
  board, calendar, documents, analytics and activity.
- **Documents.** Nested pages in spaces, a rich-text editor with slash commands and mentions,
  real-time co-editing (Yjs CRDT) with presence, version history, comments, favorites.
- **Databases.** Tables of typed properties (text, number, select, multi-select, date, person,
  checkbox, URL), table and board views with filters, sorts and hidden properties.
- **Chat.** Public and private channels, threads, mentions, reactions, pins, unread tracking.
- **Everything else.** Real-time updates over WebSockets, inbox notifications with email
  delivery and digests, global search, command palette, dashboards with widgets, a no-code
  automation engine, outgoing webhooks, GitHub and Slack integrations, REST API with OpenAPI,
  GraphQL API, English and Turkish UI, dark mode, WCAG 2.2 AA, layouts from 320 px.

The [user guide](docs/user-guide.md) describes them from a user's point of view.

## Quick start (development)

Requirements: Node.js ≥ 22.12, pnpm 10, PostgreSQL 16 and Redis 7 on localhost
(`scripts/dev-services.sh` starts and initializes local services where they are installed).

```bash
pnpm install
cp .env.example .env                 # local placeholder secrets; never use them elsewhere
pnpm db:migrate
pnpm db:seed --size small            # demo data (small | medium | large)
pnpm dev                             # API :4000, worker, web :3000
```

Open http://localhost:3000 and sign in as `owner@nexus.test`, `admin@nexus.test`,
`member@nexus.test`, `guest@nexus.test` or `viewer@nexus.test` with password
`nexus-demo-password`. In development, sent emails are stored and previewable at
http://localhost:4000/dev/emails.

## Run with Docker

```bash
scripts/compose-init.sh                                  # writes deploy/compose.env with random secrets
docker compose --env-file deploy/compose.env up --build  # http://localhost:8080
docker compose --env-file deploy/compose.env --profile tools run --rm seed   # optional demo data
```

The stack runs PostgreSQL, Redis, migrations, the API, the worker, the web server and a Caddy
reverse proxy. See [deployment](docs/deployment.md) for production configuration.

## Commands

| Command                                                    | Purpose                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------ |
| `pnpm verify`                                              | Format check, lint, typecheck and all unit/integration tests |
| `pnpm typecheck` / `pnpm lint` / `pnpm format`             | Static checks (TypeScript strict, ESLint, Prettier)          |
| `pnpm test:unit` / `pnpm test:integration`                 | Unit tests / API integration tests (real PostgreSQL + Redis) |
| `pnpm test:e2e`                                            | Playwright end-to-end tests (builds an isolated stack)       |
| `pnpm --filter @nexus/shared test:mutation`                | Stryker mutation testing of the shared domain logic          |
| `pnpm check:cycles` / `check:unused` / `check:duplicates`  | Import cycles, unused code, duplication                      |
| `pnpm db:generate` / `db:migrate` / `db:seed` / `db:reset` | Migrations and seed data                                     |
| `pnpm --filter @nexus/server api:snapshot`                 | Regenerate the OpenAPI snapshot after an intended API change |
| `pnpm --filter @nexus/server perf:queries`                 | Statements per request on a seeded database (N+1 detector)   |
| `pnpm exec tsx scripts/perf/load-test.ts`                  | HTTP load test against a local API                           |
| `pnpm docs:authz`                                          | Regenerate the authorization matrix document                 |

## Testing

Unit and property-based tests (fast-check) for pure logic; API integration tests against real
PostgreSQL and Redis with a cloned database per test process; an authorization matrix test of
every role × action; security scanners (cross-tenant IDOR over every operation, privilege
escalation, concealed resources, GraphQL, WebSocket); an API conformance scanner; concurrency and
chaos tests (Redis outage, connection loss, statement timeouts); migration tests; an API
compatibility gate against committed OpenAPI/GraphQL snapshots; component tests with Testing
Library; Playwright end-to-end tests with axe accessibility checks and multi-user real-time
scenarios; mutation testing; load tests. See [CONTRIBUTING](CONTRIBUTING.md).

## Documentation

- [Architecture](docs/architecture.md) and [architecture decision records](docs/adr/README.md)
- [Database](docs/database.md), [authorization matrix](docs/authorization-matrix.md),
  [security threat model](docs/security-threat-model.md), [cache strategy](docs/cache-strategy.md)
- API: [REST guide with examples](docs/api/rest.md), OpenAPI at `/api/v1/openapi.json` (snapshot in [docs/api/openapi.json](docs/api/openapi.json)),
  [GraphQL](docs/api/graphql.md), [automations](docs/automations.md)
- Operations: [deployment](docs/deployment.md), [operations](docs/operations.md),
  [backup and recovery](docs/backup-and-recovery.md), [incident response](docs/incident-response.md),
  [scaling](docs/scaling.md)
- [User guide](docs/user-guide.md), [reviews](docs/reviews/README.md),
  [requirement traceability](docs/requirement-traceability.md)
- [Contributing](CONTRIBUTING.md), [security policy](SECURITY.md)
