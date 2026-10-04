# SRE review

**Scope:** operability of the API, worker and web processes — health/readiness, shutdown,
observability (logs, metrics, request ids), failure modes of PostgreSQL/Redis, configuration
safety, container/compose setup, runbooks.
**Method:** code review of `apps/server/src/{main,worker,bootstrap,app}.ts`, `health/`, `jobs/`,
`lib/{logger,metrics,redact,db-errors}.ts`, `config/env.ts`, `deploy/`, `docker-compose.yml` and
the runbooks; chaos tests against real PostgreSQL/Redis (`apps/server/test/chaos/`); manual runs
of the production build (`node dist/main.js` with `NODE_ENV=production`) against the large seed.

## Findings

| ID     | Severity | Area           | Finding                                                                                                                                                                                                           | Decision / fix                                                                                                                                               | Verification                                                                                 |
| ------ | -------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| SRE-1  | High     | Readiness      | `/ready` returned **503 with an empty body** during an outage: the route layer dropped payloads for non-success statuses set by a handler, so operators lost the dependency report exactly when they needed it.   | Fixed in `http/route.ts`: a handler-set error status sends its payload, validated against the success schema.                                                | `test/chaos/resilience.test.ts` (Redis outage → 503 with `checks.redis.ok=false`).           |
| SRE-2  | High     | Error mapping  | Transport-level outages (ECONNREFUSED, pool acquire timeouts, "Connection terminated", ioredis retry exhaustion) surfaced as **500 internal_error**, so clients did not retry and alerts mixed bugs with outages. | `lib/dependency-errors.ts` maps them to **503 service_unavailable + `Retry-After: 5`** (REST and GraphQL).                                                   | Unit tests (14) + chaos test asserting 503, `Retry-After`, no internal details in the body.  |
| SRE-3  | Medium   | Shutdown       | SIGTERM closed the server immediately; load balancers could keep routing to a closing instance.                                                                                                                   | Readiness drain: `/ready` reports `draining` (503) for `SHUTDOWN_DRAIN_MS` (5 s in production) before `app.close()`; forced-exit timer extended accordingly. | `test/http/drain.test.ts`.                                                                   |
| SRE-4  | Medium   | Metrics        | Job outcome/duration and outbox metrics are recorded **in the worker process**, which exposed no `/metrics` — the series documented in the runbooks were unscrapeable.                                            | Worker health server serves `/metrics` (bearer `METRICS_TOKEN`, refused in production without one).                                                          | `test/jobs/runtime.test.ts` (metrics present; 401 without/with wrong token, 200 with token). |
| SRE-5  | Medium   | Containers     | Docker's default 10 s stop grace would SIGKILL the API mid-drain and the worker before its 25 s job wait.                                                                                                         | `stop_grace_period` 30 s (api) and 40 s (worker) in `docker-compose.yml`.                                                                                    | `docker compose config` validated; exercised in the deployment simulation.                   |
| SRE-6  | Medium   | Configuration  | Placeholder secrets passed production validation (hex `ENCRYPTION_KEY` sample) and the compose file shipped defaults.                                                                                             | `isWeakSecret()` rejects sample/low-entropy secrets in production; compose requires generated secrets (`scripts/compose-init.sh`).                           | `src/config/env.test.ts` (11 tests); compose refuses to interpolate without secrets.         |
| SRE-7  | Low      | Caching        | JSON API responses had no `Cache-Control`; intermediaries/browsers could store per-user data.                                                                                                                     | `Cache-Control: no-store` default (routes may opt in, e.g. attachments `private` + ETag).                                                                    | `test/http/headers.test.ts`.                                                                 |
| SRE-8  | Low      | Runbooks       | Runbooks referenced metric names that do not exist (`nexus_outbox_lag`, `nexus_db_pool`).                                                                                                                         | Corrected to `nexus_outbox_pending` and `nexus_db_pool_clients`; documented that both processes must be scraped.                                             | Doc review against `lib/metrics.ts`.                                                         |
| SRE-9  | Low      | Dev ergonomics | `pnpm dev` started API and web but not the worker (notifications, webhooks, automations silently idle in development).                                                                                            | Root `dev` script runs `dev` and `dev:worker`.                                                                                                               | Started and observed all three processes.                                                    |
| SRE-10 | Info     | Rate limiting  | When Redis is down the rate limiter degrades to per-process memory (fail-open across instances, fail-safe per instance).                                                                                          | Accepted: availability over strictness during a Redis outage; documented.                                                                                    | Chaos test: DB-backed features keep working with Redis down.                                 |

## Verified behaviours

- **PostgreSQL connection loss:** killing every backend of the database mid-traffic does not crash
  the process (pool `error` handler); requests recover within a few attempts
  (`test/chaos/resilience.test.ts`).
- **Statement timeout:** runaway queries are cancelled at `DATABASE_STATEMENT_TIMEOUT_MS` and map
  to 503 (`57014`).
- **Redis outage:** `/ready` 503 with a report, `/health` 200, database-backed endpoints keep
  serving, Redis-dependent operations (WebSocket tickets) fail fast with 503.
- **Outbox:** events written while Redis/BullMQ is unavailable stay undispatched with an attempt
  counter and are delivered when it recovers (`test/jobs/dispatcher.test.ts`); re-dispatch after a
  crash is deduplicated by deterministic job ids.
- **Worker shutdown:** waits for active jobs (≤ 25 s), then reports degraded readiness
  (`test/jobs/runtime.test.ts`).
- **Request ids:** generated or accepted (`[A-Za-z0-9._-]{8,64}` only), echoed in responses and
  error bodies, attached to logs; Caddy sets one per request.
- **Logs:** JSON, secrets redacted by path and pattern, query strings scrubbed; tests assert tokens
  never appear in logs or dead-lettered payloads.

## Residual risks / follow-ups

- No built-in alerting rules; the signals and thresholds are in [operations.md](../operations.md)
  for the deployment's monitoring stack.
- Tracing is a no-op until an OpenTelemetry SDK/exporter is registered at startup.
- Local-disk file storage is single-node; multi-node deployments need the object-storage driver.
- Recent-documents and presence are best-effort Redis state (lost on Redis flush).
