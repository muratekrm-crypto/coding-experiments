# Contributing to NEXUS

Thanks for helping build NEXUS. This guide gets you from a fresh clone to a merged change.
The binding engineering conventions live in [CLAUDE.md](CLAUDE.md) (server, web, database and
test rules); architecture and decisions are in [docs/](docs/architecture.md).

## Prerequisites

- Node.js ≥ 22.12 and pnpm 10 (`corepack enable`)
- PostgreSQL 16 and Redis 7 — either via Docker (`docker compose up postgres redis`) or locally
  (`scripts/dev-services.sh` starts both and creates the `nexus` role/database)
- Chromium for E2E tests (`pnpm exec playwright install chromium`)

## First run

```bash
pnpm install
cp .env.example .env            # local placeholders only
pnpm db:migrate
pnpm db:seed --size small       # demo users: owner|admin|member|guest|viewer@nexus.test / nexus-demo-password
pnpm dev                        # API :4000, worker, web :3000
```

Open http://localhost:3000. Emails (verification, invitations, resets) are captured by the dev
provider and listed at http://localhost:4000/api/v1/dev/emails.

## Everyday commands

| Task                        | Command                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Type check everything       | `pnpm typecheck`                                                                                                         |
| Lint / format               | `pnpm lint`, `pnpm format` (`pnpm format:check` in CI)                                                                   |
| Unit + property tests       | `pnpm --filter @nexus/shared test`, `pnpm --filter @nexus/web test`                                                      |
| Server tests                | `cd apps/server && npx vitest run` (unit + integration on real Postgres/Redis; each test process gets a cloned database) |
| One server module           | `cd apps/server && npx vitest run --project integration test/issues`                                                     |
| End-to-end                  | `pnpm test:e2e` (starts API, worker and web on test ports with a fresh `nexus_e2e` database)                             |
| Production build            | `pnpm build`                                                                                                             |
| Static analysis             | `pnpm check:cycles`, `pnpm check:unused`, `pnpm check:duplicates`                                                        |
| Regenerate authz matrix doc | `pnpm docs:authz`                                                                                                        |
| Full local gate             | `pnpm verify`                                                                                                            |

## Making a change

1. **Branch** from `main`: `feat/<area>-<short-name>` or `fix/<area>-<short-name>`.
2. **Contracts first** for API work: add/adjust zod schemas in
   `packages/shared/src/contracts/<module>.ts`; both the server and the web client use them.
3. **Authorization**: never write role checks inline. Use the loaders + `authorize()`; if a rule
   changes, update `packages/shared/src/authz/policy.ts` and the matrix together and regenerate
   `docs/authorization-matrix.md`.
4. **Schema changes**: edit `packages/db/src/schema/*.ts`, generate a migration
   (`cd packages/db && npx drizzle-kit generate --name <module>_<change>`), read and adjust the
   SQL, and explain new indexes in a comment. Migrations must be backward compatible with the
   previous release.
5. **Tests are part of the change**: happy path, validation, authorization (each role +
   cross-tenant → 404), concurrency/edge cases, and a regression test for every bug fix. UI work
   gets component tests and, for user flows, a Playwright spec with an axe check.
6. **UI requirements**: keyboard accessible, labelled controls, visible focus, works at 320 px,
   dark mode via design tokens, all strings in both `en` and `tr` message files.
7. **Docs**: update the relevant doc (API behaviour, runbooks, ADR for significant decisions).
8. Run `pnpm verify` locally, then open a pull request using the template; CI must be green.

## Commit messages

Conventional style: `feat(issues): bulk move to project`, `fix(chat): keep scroll anchored when
older messages load`, `docs: …`, `test: …`, `refactor: …`. Explain the why in the body when it is
not obvious.

## Reviews

Reviewers check correctness, tenant isolation and authorization first, then tests, then API and
UI consistency, then style (which tooling mostly enforces). Security-sensitive changes
(auth, authz, file handling, outbound requests, crypto) need a second reviewer.

## Never

- Commit secrets, `.env`, `deploy/compose.env`, build output or `storage/`.
- Log tokens, keys, passwords or full request bodies.
- Render user content with `dangerouslySetInnerHTML`.
- Skip, `.only`, or weaken tests to make CI pass; add `@ts-ignore` or `any` to silence errors.

## Reporting security issues

Do not open public issues for vulnerabilities. Email the maintainers (see `SECURITY.md`) with
reproduction steps; we acknowledge within 2 business days.
