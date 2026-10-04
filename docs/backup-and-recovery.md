# Backup and recovery

## What must be backed up

| Data                                                | Store                         | Loss impact                                                                       | Method                                                                                               |
| --------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| All tenant and system data                          | PostgreSQL                    | Total — the system of record                                                      | Continuous WAL archiving + daily base backups (PITR)                                                 |
| Uploaded files                                      | Local volume / object storage | Attachments become unavailable (rows remain)                                      | Object storage versioning + cross-region replication; for local disk, nightly snapshot of the volume |
| Queues, rate limits, presence, tickets, OAuth state | Redis                         | Minor: in-flight jobs are re-created from the outbox; users may need to reconnect | AOF persistence; no backup required for correctness                                                  |
| Configuration and secrets                           | Secret store                  | Cannot decrypt webhook/integration secrets without `ENCRYPTION_KEY`               | Secret store backup; `ENCRYPTION_KEY` escrowed separately                                            |

Redis is deliberately not a system of record: every durable effect starts as a PostgreSQL row
(outbox events, email outbox, webhook deliveries), and the worker re-dispatches undispatched or
stuck work after a Redis loss.

## Objectives

- **RPO** (data loss): ≤ 5 minutes (WAL shipping interval; `archive_timeout = 60s` recommended).
- **RTO** (time to restore service): ≤ 1 hour for a full database restore of a mid-size
  deployment; ≤ 10 minutes for failover to a streaming replica.

## PostgreSQL

Recommended: pgBackRest or WAL-G with object storage.

```bash
# daily full base backup, WAL archived continuously
pgbackrest --stanza=nexus --type=full backup
# point-in-time restore (to a new instance)
pgbackrest --stanza=nexus --type=time --target="2026-10-04 09:30:00+00" restore
```

Logical dumps for portability (also used in restore drills):

```bash
pg_dump --format=custom --no-owner --file=nexus-$(date +%F).dump "$DATABASE_URL"
pg_restore --clean --if-exists --no-owner --dbname="$RESTORE_URL" nexus-YYYY-MM-DD.dump
```

## Restore procedure

1. Freeze writes: scale the API and worker to zero (or put the proxy in maintenance mode).
2. Restore PostgreSQL to the target time into a new instance; verify with the checks below.
3. Point `DATABASE_URL` at the restored instance; run `node dist/migrate.js` (no-op if the
   restored schema is current; applies newer migrations if restoring an older backup).
4. Flush Redis queues only if they reference data newer than the restore point
   (`redis-cli --scan --pattern "$REDIS_KEY_PREFIX*" | xargs redis-cli del`), then start workers:
   the outbox dispatcher re-enqueues undispatched events; webhook and email sweepers resume.
5. Start the API; verify `/ready`; run the smoke test in [deployment.md](deployment.md).
6. Restore files from object storage versioning to the same point in time if needed;
   `cleanup-attachments` removes rows whose files are missing only after a grace period, so run
   the file restore before re-enabling that task if the gap is large.

### Post-restore verification

```sql
SELECT count(*) FROM organizations WHERE deleted_at IS NULL;
SELECT max(created_at) FROM activities;            -- close to the restore target
SELECT count(*) FROM outbox_events WHERE dispatched_at IS NULL;
-- integrity: issue numbers never exceed team counters
SELECT t.id FROM teams t JOIN issues i ON i.team_id = t.id GROUP BY t.id, t.issue_counter
HAVING max(i.number) > t.issue_counter;            -- must return no rows
```

## Restore drills

Quarterly: restore last night's backup into a scratch environment, run migrations, run the
seed-independent integration smoke (`/ready`, sign in, list issues, open a document), and record
the measured RTO in the drill log. The CI pipeline already proves that migrations apply cleanly
to an empty database on every commit.

## Tenant-level recovery

Organization deletion is soft (`deleted_at`) with a 30-day grace period before `purge-deleted-orgs`
hard-deletes it; within the grace period an operator can restore it by clearing `deleted_at`.
During the grace period nothing acts on the organization's behalf: outbox consumers skip its
events (no notifications, webhook or integration traffic, automation runs), its pending webhook
deliveries stay pending without being sent, and recurring issues are not generated. Its API keys
and pending invitations were revoked at deletion and stay revoked after a restore.
Individual items have product-level recovery: archived issues/documents/projects can be
restored; document versions can be restored; deleted pages go to the space trash first.
