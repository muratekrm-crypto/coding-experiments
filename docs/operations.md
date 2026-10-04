# Operations runbook

Day-to-day operation of a NEXUS deployment. Related: [deployment.md](deployment.md),
[backup-and-recovery.md](backup-and-recovery.md), [incident-response.md](incident-response.md),
[scaling.md](scaling.md).

## 1. Health and signals

| Signal                | Where                                                                       | Healthy                                 | Investigate when                                     |
| --------------------- | --------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------- |
| API readiness         | `GET /ready`                                                                | `200 {"status":"ready"}`                | `503` (database or Redis unreachable)                |
| Worker readiness      | `GET :4001/ready` on worker pods                                            | `200`                                   | `503`, or `checks.worker.ok=false` in API `/ready`   |
| HTTP error rate       | `nexus_http_requests_total{status=~"5.."}`                                  | < 0.1 % of requests                     | sustained > 1 % for 5 min                            |
| HTTP latency          | `nexus_http_request_duration_seconds` p95 per route                         | < 300 ms for reads, < 500 ms for writes | p95 doubles vs. last week                            |
| Outbox backlog        | `nexus_outbox_pending` (undispatched outbox events, reported by the worker) | near 0                                  | growing for > 1 min (notifications/webhooks delayed) |
| Job failures          | `nexus_jobs_total{outcome="failed"}`, `job_failures` table                  | near zero                               | any sustained rate; new error types                  |
| WebSocket connections | `nexus_ws_connections`                                                      | tracks active users                     | sudden drops (proxy/LB idle timeouts, deploy issues) |
| DB pool               | `nexus_db_pool_clients{state="waiting"}`                                    | 0                                       | > 0 sustained → pool too small or slow queries       |
| Rate limiting         | `nexus_rate_limited_total{rule}`                                            | low, mostly `auth:*`                    | spikes → abuse or a misbehaving integration          |

The API exposes `/metrics` on its port; the worker exposes its own `/metrics` (job and outbox metrics) on `WORKER_HEALTH_PORT` — scrape both.

Logs are JSON on stdout. Every line has `service`, `reqId` (HTTP) or `jobId` (worker) and, when
tracing is enabled, `traceId`. Search by the `x-request-id` of a failing request (returned as a response header and inside
every error body as `error.requestId`).

## 2. Routine tasks

### Database migrations

`node dist/migrate.js` (or `pnpm db:migrate` from source). Safe to run concurrently (advisory
lock) and idempotent. Always run before rolling out a release that contains new migrations.

### Inspect background work

```sql
-- undispatched events (should be near 0)
SELECT count(*), min(created_at) FROM outbox_events WHERE dispatched_at IS NULL;
-- dead-lettered jobs in the last day
SELECT queue, job_name, attempts, error, failed_at FROM job_failures
WHERE failed_at > now() - interval '1 day' AND resolved_at IS NULL ORDER BY failed_at DESC LIMIT 50;
-- webhook deliveries waiting for retry
SELECT status, count(*) FROM webhook_deliveries GROUP BY status;
```

Failed webhook deliveries can be retried by org admins from Settings → Webhooks, or via
`POST /api/v1/orgs/:orgId/webhooks/:webhookId/deliveries/:deliveryId/retry`.

### Email

`email_outbox` holds every email with its status. Pending emails are swept every minute. In
non-production environments the dev provider stores emails for preview at
`/api/v1/dev/emails` (disabled in production).

### Scheduled maintenance (worker, UTC)

| Task                                                                                   | Schedule      | Purpose                                                                          |
| -------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------- |
| sweep-emails, sweep-webhooks                                                           | every minute  | re-enqueue stuck email/webhook work                                              |
| compact-documents                                                                      | every minute  | fold Yjs updates of idle documents into snapshots                                |
| recurring-issues                                                                       | every 15 min  | create due instances of recurring issues                                         |
| notification-digests                                                                   | hourly at :03 | send daily digests at each user's local digest hour                              |
| expire-invitations, cleanup-sessions, cleanup-verification-tokens, cleanup-attachments | hourly        | remove expired/orphaned rows and files                                           |
| retention                                                                              | daily 03:20   | prune old outbox events, job failures, recent searches                           |
| purge-deleted-orgs                                                                     | daily 03:40   | hard-delete organizations deleted more than 30 days ago (files first, then rows) |

### User and access administration

- Revoke a user's sessions: the user can do it from Account → Sessions; operators can run
  `UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;` — sockets of
  revoked sessions are disconnected at the next revalidation pass (≤ `WS_REVALIDATE_INTERVAL_MS`)
  or immediately when revoked through the API.
- Org ownership issues: ownership transfer is an API/UI operation by the current owner; there is
  exactly one owner per org (unique index).

### Secrets

See [deployment.md](deployment.md#configuration). Never paste secrets into tickets or logs; the
application redacts them, but shell history and chat do not.

## 3. Capacity checks (weekly)

- Table and index growth: `SELECT relname, pg_size_pretty(pg_total_relation_size(relid)) FROM pg_catalog.pg_statio_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 20;`
- Slow queries: enable `pg_stat_statements`; review the top 10 by total time against
  [database.md](database.md#4-index-rationale).
- Redis memory: must stay well below `maxmemory` (policy `noeviction` — BullMQ requires it).
- Storage usage per org: `SELECT organization_id, sum(size_bytes) FROM attachments GROUP BY 1 ORDER BY 2 DESC LIMIT 20;`
