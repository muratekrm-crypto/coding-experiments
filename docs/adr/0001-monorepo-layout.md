# ADR 0001 — Monorepo layout

## Context

NEXUS has a web client, an API, background processing and a large shared vocabulary (roles,
permissions, API contracts, validation). Duplicating that vocabulary between client and server
is the most common source of drift bugs (a field allowed by the UI but rejected by the API, or a
permission the UI shows but the API denies).

## Decision

A single pnpm workspace:

- `apps/server` — Fastify process(es). The same codebase runs as **API** (`main.ts`, REST +
  GraphQL + WebSocket) and **worker** (`worker.ts`, queues + scheduler). One image, different
  command; they scale independently.
- `apps/web` — Next.js client.
- `packages/shared` — isomorphic, dependency-light: domain constants, zod API contracts, the
  authorization policy and pure utilities. Imported as TypeScript source (no build step).
- `packages/db` — Drizzle schema, SQL migrations, client factory, seed generator.

No Turborepo: four packages do not justify a task graph/cache layer; `pnpm -r` is enough. Workspace
packages are consumed as source and bundled by tsup (server) and Next (web).

## Consequences

- Contracts and permissions are shared by construction; the web app cannot drift from the API.
- `packages/shared` must stay isomorphic (no `node:` imports) — enforced by being bundled into the browser.
- The worker shares the API's service layer, so domain logic is written once.
- Splitting the worker into its own package would only be justified if its dependencies diverged significantly.
