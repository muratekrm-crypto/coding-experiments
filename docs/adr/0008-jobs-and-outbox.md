# ADR 0008 — Background jobs and the transactional outbox

## Context

Webhooks, notifications, automations and integrations must react to state changes reliably: never
lost when Redis or a worker is down, never applied twice when a job is retried or an event is
delivered twice.

## Decision

- State-changing transactions write domain events to `outbox_events` **in the same transaction**.
- The worker's dispatcher polls undispatched events with `FOR UPDATE SKIP LOCKED` (safe with many
  workers) and enqueues one BullMQ job per consumer with a deterministic job id
  (`<consumer>:<eventId>`) — BullMQ ignores duplicates.
- Consumers are idempotent through unique constraints keyed by the event id
  (`notifications(event_id,user_id,type)`, `webhook_deliveries(endpoint_id,event_id)`,
  `automation_runs(automation_id,event_id)`).
- Jobs retry with exponential backoff; exhausted jobs are recorded in `job_failures` (dead letter).
- Emails are rendered and stored in `email_outbox` inside the business transaction, then delivered by
  jobs; a sweeper re-enqueues anything left pending.
- Scheduled maintenance (session cleanup, digests, recurring issues, retention, org purge) runs as
  BullMQ job schedulers; every task is idempotent and concurrency-safe.

## Consequences

- Event delivery latency is bounded by the dispatcher poll interval (sub-second).
- Redis outages delay side effects but do not lose them.
