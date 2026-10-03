import type { OutboxConsumer } from '../../jobs/consumers';

/** Outbox consumer for the integrations module (idempotent; see jobs/consumers.ts). */
export const integrationsConsumer: OutboxConsumer = {
  name: 'integrations',
  accepts: () => false,
  handle: async () => undefined,
};
