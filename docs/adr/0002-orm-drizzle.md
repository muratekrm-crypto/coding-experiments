# ADR 0002 — ORM: Drizzle

## Context

The schema needs partial unique indexes (one open invitation per email, one owner per org, one
default workflow state per team), expression indexes (`lower(email)`), GIN indexes for full-text
and trigram search, generated `tsvector` columns, CHECK constraints, triggers for append-only
tables and row locking (`FOR UPDATE`, `SKIP LOCKED`). Migrations must be reviewable SQL.

## Options

- **Prisma** — excellent DX, but partial/expression indexes, generated columns and custom triggers
  either need preview features or hand-edited migrations that the migration engine later tries to
  revert; the query engine hides SQL, which makes `EXPLAIN`-driven tuning harder.
- **Drizzle** — schema in TypeScript that maps 1:1 to SQL features (partial indexes with
  `.where()`, `using('gin')`, `generatedAlwaysAs`, `check`), typed query builder close to SQL,
  plain SQL migration files, no separate engine process.
- **Kysely / raw SQL** — maximal control, but no schema-as-code and migration generation.

## Decision

Drizzle ORM 0.45 with `drizzle-kit` generated SQL migrations that are read and committed. Custom SQL
(extensions, append-only triggers) lives in custom migrations. Application code uses the core query
builder with explicit joins (not the relational query API) so every query's shape is visible for
N+1 and index review.

## Consequences

- CI fails when the schema changes without a committed migration (drift check).
- Developers write slightly more SQL-shaped code than with Prisma; in exchange performance work is direct.
- `pg` (node-postgres) is the driver; pool size and statement timeouts are explicit configuration.
