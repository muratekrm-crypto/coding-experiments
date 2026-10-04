import type { AppContext } from '../context';
import type { OutboxEvent } from '../events/catalog';
import { automationsConsumer } from '../modules/automations/consumer';
import { integrationsConsumer } from '../modules/integrations/consumer';
import { notificationsConsumer } from '../modules/notifications/consumer';
import { webhooksConsumer } from '../modules/webhooks/consumer';

/**
 * Outbox consumers. The dispatcher hands every outbox event to each consumer as its own job
 * (job id = `<consumer>-<eventId>`; BullMQ rejects ':' in custom ids), so consumers fail and retry independently.
 * Every consumer MUST be idempotent: the same event can be delivered more than once.
 */
export interface OutboxConsumer {
  name: 'notifications' | 'webhooks' | 'automations' | 'integrations';
  /** Cheap pre-filter: return false to skip enqueueing a job for this event. */
  accepts(event: Pick<OutboxEvent, 'type'>): boolean;
  handle(ctx: AppContext, event: OutboxEvent): Promise<void>;
}

export const OUTBOX_CONSUMERS: readonly OutboxConsumer[] = [
  notificationsConsumer,
  webhooksConsumer,
  automationsConsumer,
  integrationsConsumer,
];
