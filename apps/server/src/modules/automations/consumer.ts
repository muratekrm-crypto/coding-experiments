import type { OutboxConsumer } from '../../jobs/consumers';
import { AUTOMATION_EVENT_TYPES, processEvent } from './engine';

/**
 * Outbox consumer for the automations module: runs the automation engine for trigger events
 * (issue.created, issue.updated, comment.created). Idempotent per (automation, event) — see
 * engine.ts.
 */
export const automationsConsumer: OutboxConsumer = {
  name: 'automations',
  accepts: (event) => AUTOMATION_EVENT_TYPES.has(event.type),
  handle: async (ctx, event) => {
    if (!AUTOMATION_EVENT_TYPES.has(event.type)) return;
    const summary = await processEvent(ctx, event);
    if (summary.candidates > 0)
      ctx.logger.debug(
        { eventId: event.id, type: event.type, ...summary },
        'automations evaluated',
      );
  },
};
