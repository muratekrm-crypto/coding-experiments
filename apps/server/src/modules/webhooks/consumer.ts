import type { OutboxConsumer } from '../../jobs/consumers';

/** Outbox consumer for the webhooks module (idempotent; see jobs/consumers.ts). */
export const webhooksConsumer: OutboxConsumer = {
  name: 'webhooks',
  accepts: () => false,
  handle: async () => undefined,
};
