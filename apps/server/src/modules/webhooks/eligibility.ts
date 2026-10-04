import { and, eq } from 'drizzle-orm';
import { schema, type Executor } from '@nexus/db';
import { isEvent, type OutboxEvent } from '../../events/catalog';

/**
 * Which domain events may leave the platform through organization-level outbound channels
 * (webhooks, Slack, generic webhook integrations).
 *
 * Those channels are configured by org admins, so they may carry anything an admin can read.
 * Admins cannot read private channels or DMs they are not part of, so chat events are only
 * forwarded for public channels.
 */
export async function isShareableOutbound(db: Executor, event: OutboxEvent): Promise<boolean> {
  if (isEvent(event, 'message.created')) return event.payload.channel.type === 'public';
  if (isEvent(event, 'message.updated') || isEvent(event, 'message.deleted')) {
    const [channel] = await db
      .select({ type: schema.channels.type })
      .from(schema.channels)
      .where(
        and(
          eq(schema.channels.id, event.payload.message.channelId),
          eq(schema.channels.organizationId, event.organizationId),
        ),
      )
      .limit(1);
    return channel?.type === 'public';
  }
  return true;
}

/**
 * Team ids an event belongs to (for per-team filters), or null when the event has no team
 * context (documents, members, …).
 */
export function eventTeamIds(event: OutboxEvent): string[] | null {
  const payload = event.payload as Record<string, unknown>;
  const issue = payload.issue as { teamId?: unknown } | undefined;
  if (issue && typeof issue.teamId === 'string') return [issue.teamId];
  const target = payload.target as { teamId?: unknown } | undefined;
  if (target && typeof target.teamId === 'string') return [target.teamId];
  const project = payload.project as { teamIds?: unknown } | undefined;
  if (project && Array.isArray(project.teamIds))
    return project.teamIds.filter((t): t is string => typeof t === 'string');
  const team = payload.team as { id?: unknown } | undefined;
  if (event.type.startsWith('team.') && team && typeof team.id === 'string') return [team.id];
  return null;
}

/** True when `teamFilter` is empty or the event belongs to one of its teams. */
export function matchesTeamFilter(event: OutboxEvent, teamFilter: readonly string[]): boolean {
  if (teamFilter.length === 0) return true;
  const teams = eventTeamIds(event);
  return teams !== null && teams.some((t) => teamFilter.includes(t));
}
