import {
  jobs,
  runAutomationsForEvent,
  services,
  type CoreDeps,
  type JobPayloads,
  type QueueName,
} from '@nexus/core';
import { SEARCH_ENTITY_TYPES, type SearchEntityType } from '@nexus/shared';
import { UnrecoverableError } from 'bullmq';

/*
 * Queue processors: thin adapters from job payloads to the domain logic in
 * @nexus/core (jobs/*, services, automation engine), which is where the behaviour is
 * implemented and tested. Every processor is idempotent, so BullMQ redelivering a job
 * (worker crash, stalled lock) has no duplicate effect.
 */

type Processor<N extends QueueName> = (deps: CoreDeps, data: JobPayloads[N]) => Promise<unknown>;

/** Outbox events can be purged by retention before a very late job runs. */
async function event(deps: CoreDeps, eventId: string) {
  const loaded = await jobs.loadOutboxEvent(deps, eventId);
  if (!loaded) deps.logger.warn({ eventId }, 'outbox event no longer exists; job skipped');
  return loaded;
}

export const processors: { [N in QueueName]: Processor<N> } = {
  notifications: async (deps, data) => {
    const loaded = await event(deps, data.eventId);
    return loaded ? jobs.fanOutNotifications(deps, loaded.event) : 0;
  },

  email: async (deps, data) =>
    data.kind === 'notification-digest'
      ? jobs.sendDigest(deps, data.userId, data.orgId)
      : jobs.sendInstantNotificationEmail(deps, data.userId, data.orgId),

  webhooks: async (deps, data) => {
    if (data.kind === 'deliver') {
      const result = await services.webhooks.executeDelivery(deps, data.deliveryId);
      return result ? { ok: result.ok, status: result.status } : null;
    }
    const loaded = await event(deps, data.eventId);
    if (!loaded) return null;
    const deliveries = await services.webhooks.createDeliveriesForEvent(deps, loaded.event);
    const slack = await services.integrations.dispatchSlackEvent(deps, loaded.event);
    return { deliveries, slack };
  },

  automations: async (deps, data) => {
    const loaded = await event(deps, data.eventId);
    return loaded ? runAutomationsForEvent(deps, loaded.event, loaded.metadata) : null;
  },

  'search-index': async (deps, data) => {
    const type = data.entityType as SearchEntityType;
    if (!SEARCH_ENTITY_TYPES.includes(type))
      throw new UnrecoverableError(`Unknown search entity type ${data.entityType}`);
    await deps.search.indexEntity(data.orgId, type, data.entityId);
    return null;
  },

  maintenance: async (deps, data) => jobs.runMaintenanceTask(deps, data.task),
};
