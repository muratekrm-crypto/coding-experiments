import { Prisma } from '@nexus/db';
import type { SearchEntityType } from '@nexus/shared';
import type { CoreDeps } from '../deps.js';
import type { OutboxEvent } from '../events.js';
import { jobId, QUEUE_NAMES } from '../queues.js';
import { transact } from '../events.js';

/*
 * Transactional-outbox relay. Claims a batch of unprocessed events with
 * FOR UPDATE SKIP LOCKED (any number of workers can relay concurrently without
 * double-claiming), fans each out to the consumer queues with deterministic job ids,
 * and marks the batch processed in the same transaction. If enqueueing fails, the
 * transaction rolls back and the events are retried; a duplicate enqueue after a crash
 * is absorbed by job-id de-duplication and idempotent consumers. Relay failures are
 * infrastructure failures (Redis unavailable), never "poison" events, so they are not
 * counted against events — the relay retries with backoff until the queue is back.
 */

/** Which search documents an event affects. */
export function searchTargets(
  event: Pick<OutboxEvent, 'type' | 'entityType' | 'entityId' | 'payload'>,
): { entityType: SearchEntityType; entityId: string }[] {
  const id = event.entityId;
  switch (event.entityType) {
    case 'issue':
      return [{ entityType: 'ISSUE', entityId: id }];
    case 'project':
      return [{ entityType: 'PROJECT', entityId: id }];
    case 'document':
      return [{ entityType: 'DOCUMENT', entityId: id }];
    case 'team':
      return [{ entityType: 'TEAM', entityId: id }];
    case 'member':
      return [{ entityType: 'MEMBER', entityId: id }];
    case 'channel':
      return [{ entityType: 'CHANNEL', entityId: id }];
    case 'message':
      return [{ entityType: 'MESSAGE', entityId: id }];
    default:
      // Comments, labels, spaces, ...: not indexed on their own.
      return [];
  }
}

const NOTIFYING = new Set([
  'issue.created',
  'issue.updated',
  'issue.dependency_changed',
  'comment.created',
  'comment.updated',
  'project.update_posted',
  'message.created',
  'message.updated',
]);
const AUTOMATABLE = new Set(['issue.created', 'issue.updated', 'comment.created']);

export async function relayOutboxBatch(deps: CoreDeps, batchSize = 200): Promise<number> {
  return transact(
    deps.db,
    async (tx) => {
      const rows = await tx.$queryRaw<
        {
          id: string;
          organization_id: string;
          type: string;
          entity_type: string;
          entity_id: string;
          payload: Record<string, unknown>;
          attempts: number;
        }[]
      >(Prisma.sql`
        SELECT id, organization_id, type, entity_type, entity_id, payload, attempts
          FROM domain_events
         WHERE processed_at IS NULL
         ORDER BY created_at, id
         LIMIT ${batchSize}
         FOR UPDATE SKIP LOCKED`);
      if (rows.length === 0) return 0;
      for (const e of rows) {
        const event = {
          type: e.type,
          entityType: e.entity_type,
          entityId: e.entity_id,
          payload: e.payload ?? {},
        };
        const opts = (consumer: string) => ({ jobId: jobId(consumer, e.id) });
        if (NOTIFYING.has(e.type))
          await deps.queues.enqueue(
            QUEUE_NAMES.notifications,
            'fan-out',
            { eventId: e.id },
            opts('notify'),
          );
        if (AUTOMATABLE.has(e.type))
          await deps.queues.enqueue(
            QUEUE_NAMES.automations,
            'run',
            { eventId: e.id },
            opts('automate'),
          );
        // Webhooks and Slack decide themselves whether anyone subscribes to the type.
        await deps.queues.enqueue(
          QUEUE_NAMES.webhooks,
          'fan-out',
          { kind: 'fan-out', eventId: e.id },
          opts('webhooks'),
        );
        for (const t of searchTargets(event)) {
          await deps.queues.enqueue(
            QUEUE_NAMES.search,
            'index',
            { orgId: e.organization_id, entityType: t.entityType, entityId: t.entityId },
            { jobId: jobId('search', t.entityType, t.entityId, e.id) },
          );
        }
      }
      await tx.$executeRaw(
        Prisma.sql`UPDATE domain_events SET processed_at = now(), attempts = attempts + 1 WHERE id = ANY (${rows.map((r) => r.id)}::uuid[])`,
      );
      deps.metrics.increment('outbox_events_relayed_total', {}, rows.length);
      return rows.length;
    },
    { timeoutMs: 30_000 },
  );
}

/** Age in seconds of the oldest unprocessed event (alerting on a stuck relay). */
export async function outboxLagSeconds(deps: CoreDeps): Promise<number> {
  const rows = await deps.db.$queryRaw<{ age: number | null }[]>(Prisma.sql`
    SELECT EXTRACT(EPOCH FROM (now() - min(created_at)))::float8 AS age FROM domain_events WHERE processed_at IS NULL`);
  return Math.max(0, rows[0]?.age ?? 0);
}
