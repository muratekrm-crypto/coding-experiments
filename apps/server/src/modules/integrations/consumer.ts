import type { OutboxConsumer } from '../../jobs/consumers';
import { forwardEventToIntegrations } from './outbound';

/**
 * Outbox consumer for the integrations module (idempotent; see jobs/consumers.ts): forwards
 * subscribed events to Slack incoming webhooks and generic webhook integrations.
 */
export const integrationsConsumer: OutboxConsumer = {
  name: 'integrations',
  // Subscriptions live in the database; the handler filters with one indexed query.
  accepts: () => true,
  handle: async (ctx, event) => {
    await forwardEventToIntegrations(ctx, event);
  },
};
