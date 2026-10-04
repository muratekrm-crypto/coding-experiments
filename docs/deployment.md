# Deployment

## Artifacts

| Image          | Built from                            | Runs                                                                                                             |
| -------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `nexus-server` | `deploy/docker/server.Dockerfile`     | API (`node dist/main.js`), worker (`node dist/worker.js`), migrations (`dist/migrate.js`), seed (`dist/seed.js`) |
| `nexus-web`    | `deploy/docker/web.Dockerfile`        | Next.js standalone server (`node apps/web/server.js`)                                                            |
| Reverse proxy  | `caddy:2-alpine` + `deploy/Caddyfile` | TLS termination, path routing, request ids, compression, HSTS                                                    |

Both images are multi-stage, run as an unprivileged `nexus` user under `tini`, contain only
production dependencies, and are configured exclusively through environment variables.

## Configuration

The full list of variables with defaults is in [`.env.example`](../.env.example) and validated at
startup by `apps/server/src/config/env.ts` (the process exits with a list of invalid **names**,
never values). In production the API refuses to start when:

- `JWT_SECRET` or `ENCRYPTION_KEY` look like placeholders or are low-entropy,
- `OAUTH_DEV_PROVIDER` or `WEBHOOKS_ALLOW_PRIVATE_URLS` is enabled,
- `EMAIL_PROVIDER=smtp` without `SMTP_URL`, or `STORAGE_DRIVER=s3` without `S3_BUCKET`.

Dev-only routes (`/api/v1/dev/*`) are forced off in production. `/metrics` requires
`METRICS_TOKEN` in production. Cookies are `Secure` automatically when `APP_URL` is https.

Required in production: `DATABASE_URL`, `REDIS_URL`, `APP_URL`, `API_PUBLIC_URL`, `JWT_SECRET`
(≥ 32 chars), `ENCRYPTION_KEY` (32 bytes as 64 hex chars or base64), `TRUST_PROXY_HOPS` (number
of trusted proxies in front of the API, for correct client IPs in rate limits and audit logs),
`EMAIL_PROVIDER`/`SMTP_URL`, `METRICS_TOKEN`.

Generate secrets with `openssl rand -hex 32`. Store them in your orchestrator's secret store.
Rotating `JWT_SECRET` signs everyone out of access tokens (refresh tokens still work, so clients
recover transparently). Rotating `ENCRYPTION_KEY` requires re-encrypting stored webhook and
integration secrets (planned key-versioned envelope; today rotate by re-creating secrets).

## Single-host deployment (docker compose)

```bash
scripts/compose-init.sh                                   # writes deploy/compose.env with random secrets
docker compose --env-file deploy/compose.env up --build -d
docker compose --env-file deploy/compose.env ps           # api/worker should become healthy
docker compose --env-file deploy/compose.env run --rm seed   # optional demo data
open http://localhost:8080
```

The `migrate` service applies migrations (advisory-locked) and must complete before `api` and
`worker` start. Volumes: `pgdata`, `redisdata` (AOF on, `noeviction`), `uploads`.

## Production topology

```mermaid
flowchart LR
  LB[Load balancer / Caddy<br/>TLS] --> API1[api]
  LB --> API2[api]
  LB --> WEB1[web]
  LB --> WEB2[web]
  API1 & API2 --> PGB[PgBouncer] --> PG[(PostgreSQL primary)]
  PG -.streaming replication.-> PGR[(replica)]
  API1 & API2 & W1[worker] & W2[worker] --> R[(Redis, AOF)]
  W1 & W2 --> PGB
  API1 & API2 & W1 & W2 --> S3[(Object storage)]
```

- WebSockets need sticky-free routing only (state is in Redis); configure the load balancer for
  long-lived connections (idle timeout > 60 s; the server pings every 25 s).
- Run at least two API replicas and two worker replicas; schedules and the outbox dispatcher are
  safe with any number of workers (`SKIP LOCKED`, deterministic job ids, idempotent schedulers).
- Health checks: API `/ready` (readiness), `/health` (liveness); worker `:4001/ready`, `/health`.

## Release procedure

1. CI green on the commit (format, lint, typecheck, unit, integration with migration drift check,
   production build, E2E, dependency audit).
2. Build and push images tagged with the commit SHA.
3. Run `dist/migrate.js` once (job/one-off task). Migrations are backward compatible with the
   previous release (expand/contract), so old pods keep working during the rollout.
4. Roll the API, worker and web deployments (max surge 1, max unavailable 0). Graceful shutdown:
   the API stops accepting connections, closes WebSockets with a "going away" code (clients
   reconnect to other pods) and flushes collaborative documents; the worker waits up to 25 s for
   active jobs.
5. Watch the dashboards for 15 minutes (error rate, p95 latency, outbox lag, job failures,
   WebSocket reconnect rate). Roll back by redeploying the previous image (migrations are not
   rolled back; they are forward-compatible by policy).

## Smoke test after deploy

```bash
curl -fsS https://<host>/health && curl -fsS https://<host>/ready
# sign in as a test account, open an issue board, send a chat message, open a document in two tabs
```
