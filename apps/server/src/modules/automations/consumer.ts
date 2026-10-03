import type { OutboxConsumer } from '../../jobs/consumers';

/** Outbox consumer for the automations module (idempotent; see jobs/consumers.ts). */
export const automationsConsumer: OutboxConsumer = {
  name: 'automations',
  accepts: () => false,
  handle: async () => undefined,
};
