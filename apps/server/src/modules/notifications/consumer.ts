import type { OutboxConsumer } from '../../jobs/consumers';

/** Outbox consumer for the notifications module (idempotent; see jobs/consumers.ts). */
export const notificationsConsumer: OutboxConsumer = {
  name: 'notifications',
  accepts: () => false,
  handle: async () => undefined,
};
