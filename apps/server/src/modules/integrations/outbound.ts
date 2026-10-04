import { and, eq, inArray } from 'drizzle-orm';
import type { DomainEventType } from '@nexus/shared';
import { integrationsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { isEvent, type OutboxEvent } from '../../events/catalog';
import { redactString } from '../../lib/redact';
import { safeFetch } from '../../lib/ssrf';
import {
  buildWebhookBody,
  DELIVERY_TIMEOUT_MS,
  describeDeliveryError,
  outboundPolicy,
} from '../webhooks/delivery';
import { isShareableOutbound, matchesTeamFilter } from '../webhooks/eligibility';
import { SIGNATURE_HEADER, signWebhookPayload } from '../webhooks/signature';
import type { IntegrationRow } from './service';

const { slackConfigSchema, webhookIntegrationConfigSchema } = integrationsContract;

export const INTEGRATIONS_USER_AGENT = 'Nexus-Integrations/1.0';
const EXCERPT_MAX = 280;

// ---------------------------------------------------------------------------- formatting

/** Escape the three characters Slack treats as control sequences in mrkdwn text. */
export function slackEscape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function slackLink(url: string, label: string): string {
  return `<${url}|${slackEscape(label)}>`;
}

function truncate(text: string, max = EXCERPT_MAX): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
}

export interface LinkContext {
  appUrl: string;
  orgSlug: string;
}

/**
 * Deep links into the web app. Paths are owned by the frontend; they are built in one place so
 * a route change only needs updating here.
 */
export function appLinks(ctx: LinkContext) {
  const base = `${ctx.appUrl.replace(/\/+$/, '')}/${encodeURIComponent(ctx.orgSlug)}`;
  return {
    issue: (identifier: string) => `${base}/issue/${encodeURIComponent(identifier)}`,
    project: (id: string) => `${base}/projects/${id}`,
    document: (id: string) => `${base}/docs/${id}`,
    channel: (id: string) => `${base}/chat/${id}`,
    team: (id: string) => `${base}/teams/${id}`,
    members: () => `${base}/settings/members`,
  };
}

/**
 * Human-readable Slack message for a domain event. Uses only display snapshots from the
 * payload (titles, identifiers, excerpts) — never emails, tokens or other secrets.
 */
export function formatSlackMessage(event: OutboxEvent, links: LinkContext): string {
  const to = appLinks(links);
  if (isEvent(event, 'issue.created')) {
    const { issue } = event.payload;
    return `New issue ${slackLink(to.issue(issue.identifier), `${issue.identifier} ${issue.title}`)} in ${slackEscape(issue.stateName)}`;
  }
  if (isEvent(event, 'issue.updated')) {
    const { issue, previous, changedFields } = event.payload;
    const link = slackLink(to.issue(issue.identifier), `${issue.identifier} ${issue.title}`);
    if (changedFields.includes('stateId') && previous.stateId !== issue.stateId)
      return `${link} moved from ${slackEscape(previous.stateName)} to ${slackEscape(issue.stateName)}`;
    return `${link} was updated (${slackEscape(changedFields.slice(0, 8).join(', '))})`;
  }
  if (isEvent(event, 'issue.deleted'))
    return `Issue ${slackEscape(`${event.payload.issue.identifier} ${event.payload.issue.title}`)} was deleted`;
  if (isEvent(event, 'issue.archived')) {
    const { issue } = event.payload;
    return `${slackLink(to.issue(issue.identifier), `${issue.identifier} ${issue.title}`)} was archived`;
  }
  if (isEvent(event, 'issue.restored')) {
    const { issue } = event.payload;
    return `${slackLink(to.issue(issue.identifier), `${issue.identifier} ${issue.title}`)} was restored`;
  }
  if (isEvent(event, 'comment.created') || isEvent(event, 'comment.updated')) {
    const { comment, target } = event.payload;
    const label = target.identifier ? `${target.identifier} ${target.title}` : target.title;
    const url =
      target.type === 'issue' && target.identifier
        ? to.issue(target.identifier)
        : target.type === 'document'
          ? to.document(target.id)
          : target.projectId
            ? to.project(target.projectId)
            : null;
    const where = url ? slackLink(url, label) : slackEscape(label);
    const verb = event.type === 'comment.created' ? 'New comment' : 'Comment edited';
    return `${verb} on ${where}: ${slackEscape(truncate(comment.excerpt))}`;
  }
  if (isEvent(event, 'comment.deleted')) return 'A comment was deleted';
  if (isEvent(event, 'project.created'))
    return `New project ${slackLink(to.project(event.payload.project.id), event.payload.project.name)}`;
  if (isEvent(event, 'project.updated'))
    return `Project ${slackLink(to.project(event.payload.project.id), event.payload.project.name)} was updated`;
  if (isEvent(event, 'project.deleted'))
    return `Project ${slackEscape(event.payload.project.name)} was deleted`;
  if (isEvent(event, 'project.update_posted')) {
    const { project, update } = event.payload;
    return `Project update for ${slackLink(to.project(project.id), project.name)} (${slackEscape(update.health.replace(/_/g, ' '))}): ${slackEscape(truncate(update.excerpt))}`;
  }
  if (isEvent(event, 'document.created'))
    return `New document ${slackLink(to.document(event.payload.document.id), event.payload.document.title)}`;
  if (isEvent(event, 'document.updated'))
    return `Document ${slackLink(to.document(event.payload.document.id), event.payload.document.title)} was updated`;
  if (isEvent(event, 'document.deleted'))
    return `Document ${slackEscape(event.payload.document.title)} was deleted`;
  if (isEvent(event, 'message.created')) {
    const { message, channel } = event.payload;
    const name = channel.name ? `#${channel.name}` : 'a channel';
    return `New message in ${slackLink(to.channel(channel.id), name)}: ${slackEscape(truncate(message.excerpt))}`;
  }
  if (isEvent(event, 'message.updated')) return 'A message was edited';
  if (isEvent(event, 'message.deleted')) return 'A message was deleted';
  if (isEvent(event, 'member.joined'))
    return `A new member joined as ${slackEscape(event.payload.role)}`;
  if (isEvent(event, 'member.removed'))
    return event.payload.self ? 'A member left the organization' : 'A member was removed';
  if (isEvent(event, 'member.role_changed'))
    return `A member's role changed from ${slackEscape(event.payload.from)} to ${slackEscape(event.payload.to)}`;
  if (isEvent(event, 'invitation.created'))
    // The invitee's email is deliberately omitted (personal data).
    return `An invitation was sent (role: ${slackEscape(event.payload.role)})`;
  if (isEvent(event, 'team.created'))
    return `New team ${slackLink(to.team(event.payload.team.id), `${event.payload.team.name} (${event.payload.team.key})`)}`;
  if (isEvent(event, 'team.updated'))
    return `Team ${slackLink(to.team(event.payload.team.id), `${event.payload.team.name} (${event.payload.team.key})`)} was updated`;
  return `Event ${slackEscape(event.type)}`;
}

// ---------------------------------------------------------------------------- forwarding

interface Target {
  integration: IntegrationRow;
  provider: 'slack' | 'webhook';
  url: string | null;
}

/** Enabled outbound integrations of the event's org subscribed to its type (and teams). */
async function targetsFor(ctx: AppContext, event: OutboxEvent): Promise<Target[]> {
  const rows = await ctx.db
    .select()
    .from(schema.integrations)
    .where(
      and(
        eq(schema.integrations.organizationId, event.organizationId),
        eq(schema.integrations.enabled, true),
        inArray(schema.integrations.provider, ['slack', 'webhook']),
      ),
    );
  const targets: Target[] = [];
  for (const row of rows) {
    if (row.provider === 'slack') {
      const config = slackConfigSchema.strip().safeParse(row.config);
      if (!config.success) continue;
      if (!config.data.events.includes(event.type as DomainEventType)) continue;
      if (!matchesTeamFilter(event, config.data.teamIds)) continue;
      targets.push({ integration: row, provider: 'slack', url: null });
    } else if (row.provider === 'webhook') {
      const config = webhookIntegrationConfigSchema.strip().safeParse(row.config);
      if (!config.success) continue;
      if (!config.data.events.includes(event.type as DomainEventType)) continue;
      if (!matchesTeamFilter(event, config.data.teamIds)) continue;
      targets.push({ integration: row, provider: 'webhook', url: config.data.url });
    }
  }
  return targets;
}

async function send(
  ctx: AppContext,
  target: Target,
  event: OutboxEvent,
  links: LinkContext,
): Promise<void> {
  const { integration } = target;
  const secret = integration.secretEncrypted
    ? ctx.secretBox.decrypt(integration.secretEncrypted, integration.id)
    : null;
  let url: string;
  let body: string;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': INTEGRATIONS_USER_AGENT,
  };
  if (target.provider === 'slack') {
    if (!secret) throw new Error('The Slack webhook URL is missing');
    url = secret;
    body = JSON.stringify({ text: formatSlackMessage(event, links) });
  } else {
    url = target.url!;
    body = JSON.stringify(
      buildWebhookBody({
        id: event.id,
        type: event.type,
        createdAt: event.createdAt,
        organizationId: event.organizationId,
        data: event.payload as unknown as Record<string, unknown>,
      }),
    );
    headers['Nexus-Event-Id'] = event.id;
    headers['Nexus-Event-Type'] = event.type;
    if (secret)
      headers[SIGNATURE_HEADER] = signWebhookPayload(secret, body, {
        timestamp: Math.floor(ctx.clock.now().getTime() / 1000),
      });
  }
  let status: number;
  try {
    const res = await safeFetch(
      url,
      { method: 'POST', headers, body, timeoutMs: DELIVERY_TIMEOUT_MS },
      outboundPolicy(ctx.env),
      1024,
    );
    status = res.status;
  } catch (err) {
    throw new Error(describeDeliveryError(err));
  }
  if (status < 200 || status >= 300) throw new Error(`Receiver responded with HTTP ${status}`);
}

/**
 * Forward an outbox event to every matching Slack / generic webhook integration.
 * Idempotent per (integration, event) through integration_events (`outbound:<eventId>`): a
 * retried job re-sends only to integrations that have not succeeded yet. Throws when any send
 * failed so the job is retried.
 */
export async function forwardEventToIntegrations(
  ctx: AppContext,
  event: OutboxEvent,
): Promise<{ sent: number; skipped: number; failed: number }> {
  const targets = await targetsFor(ctx, event);
  if (targets.length === 0) return { sent: 0, skipped: 0, failed: 0 };
  if (!(await isShareableOutbound(ctx.db, event))) return { sent: 0, skipped: 0, failed: 0 };
  const [org] = await ctx.db
    .select({ slug: schema.organizations.slug })
    .from(schema.organizations)
    .where(eq(schema.organizations.id, event.organizationId))
    .limit(1);
  if (!org) return { sent: 0, skipped: 0, failed: 0 };
  const links: LinkContext = { appUrl: ctx.env.APP_URL, orgSlug: org.slug };
  const ev = schema.integrationEvents;
  const externalId = `outbound:${event.id}`;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const target of targets) {
    const integrationId = target.integration.id;
    const [inserted] = await ctx.db
      .insert(ev)
      .values({
        organizationId: event.organizationId,
        integrationId,
        externalId,
        type: event.type,
        payload: { direction: 'outbound', eventType: event.type },
      })
      .onConflictDoNothing({ target: [ev.integrationId, ev.externalId] })
      .returning({ id: ev.id });
    let rowId = inserted?.id;
    if (!rowId) {
      const [existing] = await ctx.db
        .select({ id: ev.id, processedAt: ev.processedAt })
        .from(ev)
        .where(and(eq(ev.integrationId, integrationId), eq(ev.externalId, externalId)))
        .limit(1);
      if (!existing || existing.processedAt) {
        skipped += 1;
        continue;
      }
      rowId = existing.id;
    }
    try {
      await send(ctx, target, event, links);
      await ctx.db
        .update(ev)
        .set({ processedAt: ctx.clock.now(), error: null })
        .where(eq(ev.id, rowId));
      if (target.integration.lastError)
        await ctx.db
          .update(schema.integrations)
          .set({ lastError: null })
          .where(eq(schema.integrations.id, integrationId));
      sent += 1;
    } catch (err) {
      const message = redactString(err instanceof Error ? err.message : 'Delivery failed').slice(
        0,
        1000,
      );
      await ctx.db.update(ev).set({ error: message }).where(eq(ev.id, rowId));
      await ctx.db
        .update(schema.integrations)
        .set({ lastError: message })
        .where(eq(schema.integrations.id, integrationId));
      failed += 1;
    }
  }
  if (failed > 0)
    throw new Error(`Forwarding ${event.type} failed for ${failed} integration(s); will retry`);
  return { sent, skipped, failed };
}
