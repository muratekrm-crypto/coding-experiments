# Architecture Decision Records

Each ADR records one significant decision: the context, the options considered, what we chose and
what it costs us. ADRs are immutable once accepted; a reversal is a new ADR that supersedes the old.

| #                                     | Decision                                                           | Status   |
| ------------------------------------- | ------------------------------------------------------------------ | -------- |
| [0001](0001-monorepo-layout.md)       | pnpm monorepo with two apps and two shared packages                | Accepted |
| [0002](0002-orm-drizzle.md)           | Drizzle ORM with hand-reviewed SQL migrations                      | Accepted |
| [0003](0003-authentication.md)        | Sessions + short JWT access tokens + rotating refresh tokens       | Accepted |
| [0004](0004-authorization.md)         | One pure authorization policy, tenant-scoped context loaders       | Accepted |
| [0005](0005-tenant-isolation.md)      | Shared-schema multi-tenancy with mandatory org scoping             | Accepted |
| [0006](0006-realtime.md)              | WebSocket gateway, Redis pub/sub fan-out, Yjs for documents        | Accepted |
| [0007](0007-file-storage.md)          | Storage driver abstraction; local disk now, object storage later   | Accepted |
| [0008](0008-jobs-and-outbox.md)       | Transactional outbox + BullMQ with idempotent consumers            | Accepted |
| [0009](0009-rest-and-graphql.md)      | REST as the primary API, GraphQL over the same services            | Accepted |
| [0010](0010-identifiers.md)           | UUIDv7 primary keys, human issue identifiers per team              | Accepted |
| [0011](0011-rich-text.md)             | Rich text stored as validated ProseMirror JSON, never HTML         | Accepted |
| [0012](0012-search.md)                | PostgreSQL full-text search behind a provider interface            | Accepted |
| [0013](0013-frontend-architecture.md) | Next.js App Router as a client-heavy app shell with TanStack Query | Accepted |
