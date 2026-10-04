# Scaling

NEXUS scales horizontally at the process level and vertically at the database, with clear
next steps for each bottleneck.

## Stateless tiers

| Tier   | Scales by                                                | State                                   | Notes                                                                                                                                                                                                               |
| ------ | -------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| web    | replicas                                                 | none                                    | Mostly static app shell; CDN in front for `/_next/static`.                                                                                                                                                          |
| api    | replicas                                                 | per-socket in memory; fan-out via Redis | WebSockets on any replica; room messages are published once to Redis and delivered by every replica that has subscribers. Yjs documents are loaded per replica and kept in sync through Redis + `document_updates`. |
| worker | replicas and per-queue concurrency (`QUEUE_CONCURRENCY`) | none                                    | Outbox dispatch uses `FOR UPDATE SKIP LOCKED`; jobs have deterministic ids; schedulers are idempotent.                                                                                                              |

Rule of thumb from the load tests in [reviews/performance-review.md](reviews/performance-review.md):
size API replicas by p95 latency under expected request rate, and workers by outbox lag.

## PostgreSQL

1. **Connection pooling**: PgBouncer (transaction mode) when replicas × `DATABASE_POOL_MAX`
   approaches `max_connections`.
2. **Indexes and queries**: every hot path is an index range scan with keyset pagination
   ([database.md](database.md#4-index-rationale)); review `pg_stat_statements` monthly.
3. **Read replicas**: search, analytics and activity feeds tolerate replica lag and are the
   first candidates for a read-only pool (`DATABASE_READ_URL`, not yet implemented).
4. **Partitioning**: `activities`, `audit_logs`, `messages`, `notifications` and
   `outbox_events` are append-mostly and time-ordered (UUIDv7); range partitioning by month is the
   path when they reach hundreds of millions of rows. Retention jobs already bound
   `outbox_events`, `job_failures` and `recent_searches`.
5. **Tenant sharding**: every tenant table carries `organization_id`, which is the natural shard
   key (e.g. Citus distribution column) if a single primary becomes insufficient.

## Redis

Used for pub/sub, BullMQ, rate limits and ephemeral state. Scale vertically first; separate
instances for queues and pub/sub when either dominates. `noeviction` is required for BullMQ.

## Search

PostgreSQL FTS + trigram handles the measured large seed with p95 < 150 ms for broad terms
(see the search benchmark). The `SearchProvider` interface allows moving to OpenSearch/Meilisearch
fed by the outbox when corpus size or relevance needs exceed PostgreSQL.

## Realtime

- Per-replica connection capacity is bounded by memory and file descriptors (tens of thousands of
  idle sockets per replica is typical for Node). Heartbeats every 25 s; idle LB timeouts > 60 s.
- Room fan-out cost is O(subscribers); org rooms carry only presence and membership events to
  keep the broadest rooms quiet.

## Files

Move from local disk to the object-storage driver before running more than one API replica
with uploads; downloads can then be served through signed URLs/CDN.
