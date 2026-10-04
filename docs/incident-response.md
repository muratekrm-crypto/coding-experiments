# Incident response

## Severity levels

| Sev   | Definition                                                                                      | Response                                                        |
| ----- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| SEV-1 | Data exposure across tenants, credential compromise, total outage, data loss                    | Page immediately; incident commander; status page within 15 min |
| SEV-2 | Major feature down for many tenants (sign-in, issues, realtime, notifications stalled > 30 min) | Page on-call; updates every 30 min                              |
| SEV-3 | Degraded performance or a feature down for few tenants                                          | Business hours; ticket                                          |

## Roles

- **Incident commander** — coordinates, decides, keeps the timeline.
- **Operations lead** — hands on keyboard; makes changes announced in the channel.
- **Communications** — status page and customer updates.

## First 15 minutes (any severity)

1. Acknowledge the page; open an incident channel and a timeline document.
2. Check `/ready` for API and worker, the error-rate and latency dashboards, outbox lag, and the
   last deploy (rollback is the fastest mitigation for regressions).
3. Collect request ids from reports; search logs by `reqId`.
4. Mitigate first, diagnose second.

## Playbooks

### Suspected cross-tenant data exposure (SEV-1)

1. Preserve evidence: snapshot logs and the database (do not alter audit tables — they are
   append-only by design).
2. Identify the endpoint/event path from request ids; disable the route via feature flag or
   rollback.
3. Query `audit_logs` and `activities` for the affected window; determine affected orgs/users.
4. Fix with a regression test that reproduces the exposure (cross-tenant id → 404); review the
   authorization matrix for siblings of the bug.
5. Notify affected customers per contractual and legal obligations (GDPR: 72 h to the
   supervisory authority when personal data is involved).

### Credential compromise

- **User account**: revoke all sessions (`POST /api/v1/auth/logout-all` as the user, or
  the SQL in [operations.md](operations.md)); force password reset; review the user's audit trail.
- **API key leaked**: revoke it in Settings → API keys (takes effect on the next request).
- **Webhook secret leaked**: rotate in Settings → Webhooks; inform the receiving party.
- **`JWT_SECRET` leaked**: rotate (all access tokens become invalid; refresh flow re-issues).
- **`ENCRYPTION_KEY` leaked**: rotate secrets of all webhooks and integrations (they are
  re-generated on rotation), then rotate the key.
- **Database credentials leaked**: rotate in PostgreSQL and the secret store; roll pods.

### Database unavailable / slow

- `/ready` returns 503 → orchestrator stops routing; check PostgreSQL health, connections
  (`SELECT count(*) FROM pg_stat_activity`), locks (`pg_locks` joined with `pg_stat_activity`),
  long transactions (`now() - xact_start`).
- `DATABASE_STATEMENT_TIMEOUT_MS` (default 15 s) bounds runaway queries; terminate offenders with
  `pg_terminate_backend(pid)` after capturing the query.
- Fail over to the replica if the primary is lost; then follow
  [backup-and-recovery.md](backup-and-recovery.md).

### Redis unavailable

- API `/ready` → 503 (sessions, rate limits and realtime depend on it). Writes that commit to
  PostgreSQL are safe: outbox events stay undispatched and are delivered when Redis returns.
- After recovery: verify the outbox lag drains; WebSocket clients reconnect automatically.

### Notifications/webhooks delayed

- Check `nexus_outbox_pending` (worker `/metrics`), worker readiness and `job_failures`. Scale workers; if a single
  poison event fails repeatedly, it is dead-lettered after the retry budget and the queue moves on.
- Webhook endpoints with 20 failed delivery attempts in a row (retries, redeliveries and test events
  all count; any success resets the count) are auto-disabled; the owner sees the reason.

### Realtime degraded (users not seeing live updates)

- Check `nexus_ws_connections`, load balancer idle timeouts (must exceed 60 s), Redis pub/sub
  health. Clients fall back to refetch on reconnect, so data converges once the socket is back.

### Abuse / traffic spike

- Identify the principal or IP from `nexus_rate_limited_total` and logs. Rate limits are enforced
  per principal and per IP; tighten `RATE_LIMITS` or block at the proxy. Revoke abusive API keys.

## After the incident

Blameless postmortem within 5 business days: timeline, impact (tenants, duration, data), root
cause, what went well/poorly, action items with owners. Every code-level root cause gets a
regression test before the action item is closed.
