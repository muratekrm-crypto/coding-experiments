import { and, eq } from 'drizzle-orm';
import { schema, type Executor } from '@nexus/db';
import type { AppContext } from '../../context';
import { isEvent, type OutboxEvent } from '../../events/catalog';
import type { OutboxConsumer } from '../../jobs/consumers';
import {
  ACCEPTED_EVENT_TYPES,
  actingUserId,
  planNotifications,
  watchersNeeded,
  type PlanInputs,
} from './plan';
import { deliverNotifications } from './service';

async function issueWatchers(db: Executor, orgId: string, issueId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: schema.issueSubscribers.userId })
    .from(schema.issueSubscribers)
    .where(
      and(
        eq(schema.issueSubscribers.organizationId, orgId),
        eq(schema.issueSubscribers.issueId, issueId),
      ),
    );
  return rows.map((r) => r.userId);
}

async function planInputs(ctx: AppContext, event: OutboxEvent): Promise<PlanInputs> {
  const inputs: PlanInputs = {};
  const watchedIssue = watchersNeeded(event);
  if (watchedIssue)
    inputs.issueWatcherIds = await issueWatchers(ctx.db, event.organizationId, watchedIssue);
  if (isEvent(event, 'member.joined')) {
    const [user] = await ctx.db
      .select({ name: schema.users.name })
      .from(schema.users)
      .where(eq(schema.users.id, event.payload.userId))
      .limit(1);
    inputs.actorName = user?.name ?? null;
  }
  if (isEvent(event, 'message.updated')) {
    const [channel] = await ctx.db
      .select({ type: schema.channels.type, name: schema.channels.name })
      .from(schema.channels)
      .where(
        and(
          eq(schema.channels.id, event.payload.message.channelId),
          eq(schema.channels.organizationId, event.organizationId),
        ),
      )
      .limit(1);
    inputs.channel = channel ?? null;
  }
  return inputs;
}

/**
 * Outbox consumer for the notifications module (idempotent; see jobs/consumers.ts).
 * Maps events to notifications (plan.ts), then delivers them (service.ts): the unique index
 * (event_id, user_id, type) with ON CONFLICT DO NOTHING makes redelivery a no-op, and emails /
 * realtime pushes only happen for rows inserted by this run.
 */
export const notificationsConsumer: OutboxConsumer = {
  name: 'notifications',
  accepts: (event) => ACCEPTED_EVENT_TYPES.has(event.type),
  handle: async (ctx, event) => {
    if (!ACCEPTED_EVENT_TYPES.has(event.type)) return;
    const planned = planNotifications(event, await planInputs(ctx, event));
    if (planned.length === 0) return;
    const result = await deliverNotifications(ctx, {
      organizationId: event.organizationId,
      eventId: event.id,
      actorUserId: actingUserId(event),
      notifications: planned,
    });
    ctx.logger.debug(
      { eventId: event.id, type: event.type, planned: planned.length, ...result },
      'notifications delivered',
    );
  },
};
