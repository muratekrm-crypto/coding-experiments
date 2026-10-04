import type { NotificationType } from '@nexus/shared';
import type { IssueSnapshot } from '@nexus/shared';
import {
  canDo,
  channelAttrs,
  loadPrincipal,
  PROJECT_ATTR_SELECT,
  projectAttrs,
  spaceAttrs,
  teamAttrs,
  TEAM_ATTR_SELECT,
} from '../authz.js';
import type { CoreDeps } from '../deps.js';
import type { OutboxEvent } from '../events.js';
import { createNotifications, type NotificationInput } from '../services/notifications.js';

/*
 * Notification fan-out (worker consumer of the outbox). For each event, determine who
 * should hear about it — assignees, watchers, mentioned people, thread followers, DM
 * participants — then drop everyone who cannot read the subject *now* (permissions are
 * evaluated at delivery time, not at event time). Duplicates are absorbed by
 * createNotifications' (user, event, type) uniqueness, so re-processing is harmless.
 */

type Draft = { userId: string; type: NotificationType };

function dedupe(drafts: Draft[]): Draft[] {
  // One notification per person per event: the most specific type wins.
  const priority: NotificationType[] = [
    'MENTIONED',
    'ISSUE_ASSIGNED',
    'THREAD_REPLY',
    'ISSUE_COMMENT',
    'ISSUE_STATUS_CHANGED',
    'ISSUE_DEPENDENCY_CHANGED',
    'PROJECT_UPDATE',
    'AUTOMATION',
    'INVITED',
  ];
  const best = new Map<string, Draft>();
  for (const d of drafts) {
    const current = best.get(d.userId);
    if (!current || priority.indexOf(d.type) < priority.indexOf(current.type))
      best.set(d.userId, d);
  }
  return [...best.values()];
}

/**
 * Watchers at the time of the event: someone who started watching later (the worker
 * may lag behind) should not be told about what happened before.
 */
async function issueWatchers(deps: CoreDeps, issueIds: string[], at: Date): Promise<string[]> {
  const rows = await deps.db.issueSubscriber.findMany({
    where: { issueId: { in: issueIds }, createdAt: { lte: at } },
    select: { userId: true },
  });
  return [...new Set(rows.map((r) => r.userId))];
}

/** Filters candidates to people who may read the resource right now. */
async function readable(
  deps: CoreDeps,
  orgId: string,
  userIds: string[],
  can: (
    principal: NonNullable<Awaited<ReturnType<typeof loadPrincipal>>>['principal'],
    userId: string,
  ) => boolean | Promise<boolean>,
): Promise<Set<string>> {
  const out = new Set<string>();
  for (const userId of new Set(userIds)) {
    const loaded = await loadPrincipal(deps.db, userId, orgId);
    if (loaded && (await can(loaded.principal, userId))) out.add(userId);
  }
  return out;
}

async function issueContext(deps: CoreDeps, orgId: string, issueId: string) {
  return deps.db.issue.findFirst({
    where: { id: issueId, organizationId: orgId, deletedAt: null },
    select: {
      id: true,
      title: true,
      number: true,
      creatorId: true,
      team: { select: { ...TEAM_ATTR_SELECT, key: true } },
    },
  });
}

export async function fanOutNotifications(deps: CoreDeps, event: OutboxEvent): Promise<number> {
  const p = event.payload;
  const orgId = event.organizationId;
  const org = await deps.db.organization.findUnique({
    where: { id: orgId },
    select: { slug: true, deletedAt: true },
  });
  if (!org || org.deletedAt) return 0;
  const base = `/${org.slug}`;
  let drafts: Draft[] = [];
  let subject: {
    entityType: string;
    entityId: string;
    groupKey: string;
    data: Record<string, unknown>;
  } | null = null;
  let allowed: Set<string> = new Set();

  const forIssue = async (issueId: string, extra: Record<string, unknown> = {}) => {
    const issue = await issueContext(deps, orgId, issueId);
    if (!issue) return null;
    const identifier = `${issue.team.key}-${issue.number}`;
    subject = {
      entityType: 'issue',
      entityId: issue.id,
      groupKey: `issue:${issue.id}`,
      data: { identifier, title: issue.title, url: `${base}/issue/${identifier}`, ...extra },
    };
    const team = teamAttrs(issue.team);
    return {
      issue,
      check: (principal: Parameters<typeof canDo>[0]) =>
        canDo(principal, 'read', { kind: 'issue', team, issue: { creatorId: issue.creatorId } }),
    };
  };

  switch (event.type) {
    case 'issue.created':
    case 'issue.updated': {
      const snap = p['issue'] as IssueSnapshot | undefined;
      if (!snap) return 0;
      const previous = (p['previous'] ?? {}) as Partial<IssueSnapshot>;
      const changes = (p['changes'] ?? {}) as Record<string, { from: unknown; to: unknown }>;
      const ctx = await forIssue(
        snap.id,
        changes['state'] ? { from: changes['state'].from, to: changes['state'].to } : {},
      );
      if (!ctx) return 0;
      const assigneeChanged =
        event.type === 'issue.created'
          ? !!snap.assigneeId
          : previous.assigneeId !== undefined && previous.assigneeId !== snap.assigneeId;
      if (assigneeChanged && snap.assigneeId)
        drafts.push({ userId: snap.assigneeId, type: 'ISSUE_ASSIGNED' });
      const mentions = ((event.type === 'issue.created' ? p['mentions'] : p['mentionsAdded']) ??
        []) as string[];
      drafts.push(...mentions.map((userId) => ({ userId, type: 'MENTIONED' as const })));
      if (
        event.type === 'issue.updated' &&
        previous.stateId !== undefined &&
        previous.stateId !== snap.stateId
      ) {
        drafts.push(
          ...(await issueWatchers(deps, [snap.id], event.createdAt)).map((userId) => ({
            userId,
            type: 'ISSUE_STATUS_CHANGED' as const,
          })),
        );
      }
      allowed = await readable(
        deps,
        orgId,
        drafts.map((d) => d.userId),
        ctx.check,
      );
      break;
    }
    case 'issue.dependency_changed': {
      const ids = [
        event.entityId,
        ...(typeof p['relatedIssueId'] === 'string' ? [p['relatedIssueId']] : []),
      ];
      const ctx = await forIssue(event.entityId, {
        relationType: p['relationType'],
        change: p['change'],
      });
      if (!ctx) return 0;
      drafts = (await issueWatchers(deps, ids, event.createdAt)).map((userId) => ({
        userId,
        type: 'ISSUE_DEPENDENCY_CHANGED' as const,
      }));
      allowed = await readable(
        deps,
        orgId,
        drafts.map((d) => d.userId),
        ctx.check,
      );
      break;
    }
    case 'comment.created':
    case 'comment.updated': {
      const mentions = (p['mentions'] ?? []) as string[];
      const excerpt = typeof p['excerpt'] === 'string' ? p['excerpt'].slice(0, 280) : '';
      const targetId = typeof p['targetId'] === 'string' ? p['targetId'] : null;
      if (!targetId) return 0;
      if (p['targetType'] === 'issue') {
        const ctx = await forIssue(targetId, { excerpt, commentId: p['commentId'] });
        if (!ctx) return 0;
        if (event.type === 'comment.created')
          drafts.push(
            ...(await issueWatchers(deps, [targetId], event.createdAt)).map((userId) => ({
              userId,
              type: 'ISSUE_COMMENT' as const,
            })),
          );
        drafts.push(...mentions.map((userId) => ({ userId, type: 'MENTIONED' as const })));
        allowed = await readable(
          deps,
          orgId,
          drafts.map((d) => d.userId),
          ctx.check,
        );
      } else if (p['targetType'] === 'document') {
        const doc = await deps.db.document.findFirst({
          where: { id: targetId, organizationId: orgId, deletedAt: null },
          select: {
            id: true,
            title: true,
            createdById: true,
            space: {
              select: {
                id: true,
                visibility: true,
                createdById: true,
                members: { select: { userId: true, role: true } },
              },
            },
          },
        });
        if (!doc) return 0;
        subject = {
          entityType: 'document',
          entityId: doc.id,
          groupKey: `document:${doc.id}`,
          data: { title: doc.title || 'Untitled', excerpt, url: `${base}/docs/${doc.id}` },
        };
        if (event.type === 'comment.created' && doc.createdById)
          drafts.push({ userId: doc.createdById, type: 'ISSUE_COMMENT' });
        drafts.push(...mentions.map((userId) => ({ userId, type: 'MENTIONED' as const })));
        allowed = await readable(
          deps,
          orgId,
          drafts.map((d) => d.userId),
          (principal, userId) =>
            canDo(principal, 'read', {
              kind: 'document',
              space: spaceAttrs(doc.space, userId),
              document: { createdById: doc.createdById },
            }),
        );
      } else if (p['targetType'] === 'projectUpdate') {
        const update = await deps.db.projectUpdate.findFirst({
          where: { id: targetId, organizationId: orgId, deletedAt: null },
          select: {
            authorId: true,
            project: { select: { id: true, name: true, deletedAt: true, ...PROJECT_ATTR_SELECT } },
          },
        });
        if (!update || update.project.deletedAt) return 0;
        subject = {
          entityType: 'project',
          entityId: update.project.id,
          groupKey: `project:${update.project.id}`,
          data: {
            title: update.project.name,
            excerpt,
            url: `${base}/project/${update.project.id}`,
          },
        };
        if (event.type === 'comment.created' && update.authorId)
          drafts.push({ userId: update.authorId, type: 'ISSUE_COMMENT' });
        drafts.push(...mentions.map((userId) => ({ userId, type: 'MENTIONED' as const })));
        const project = projectAttrs(update.project);
        allowed = await readable(
          deps,
          orgId,
          drafts.map((d) => d.userId),
          (principal) => canDo(principal, 'read', { kind: 'project', project }),
        );
      }
      break;
    }
    case 'project.update_posted': {
      const project = await deps.db.project.findFirst({
        where: { id: event.entityId, organizationId: orgId, deletedAt: null },
        select: { id: true, name: true, ...PROJECT_ATTR_SELECT },
      });
      if (!project) return 0;
      subject = {
        entityType: 'project',
        entityId: project.id,
        groupKey: `project:${project.id}`,
        data: {
          title: project.name,
          health: p['health'],
          url: `${base}/project/${project.id}/updates`,
        },
      };
      drafts = ((p['recipients'] ?? []) as string[]).map((userId) => ({
        userId,
        type: 'PROJECT_UPDATE' as const,
      }));
      const attrs = projectAttrs(project);
      allowed = await readable(
        deps,
        orgId,
        drafts.map((d) => d.userId),
        (principal) => canDo(principal, 'read', { kind: 'project', project: attrs }),
      );
      break;
    }
    case 'message.created':
    case 'message.updated': {
      const channelId = typeof p['channelId'] === 'string' ? p['channelId'] : null;
      if (!channelId) return 0;
      const channel = await deps.db.channel.findFirst({
        where: { id: channelId, organizationId: orgId },
        select: {
          id: true,
          type: true,
          name: true,
          archivedAt: true,
          members: { select: { userId: true, role: true, notificationLevel: true } },
        },
      });
      if (!channel) return 0;
      const muted = new Set(
        channel.members.filter((m) => m.notificationLevel === 'NONE').map((m) => m.userId),
      );
      const parentId = typeof p['parentId'] === 'string' ? p['parentId'] : null;
      const excerpt = typeof p['excerpt'] === 'string' ? p['excerpt'].slice(0, 280) : '';
      subject = {
        entityType: 'message',
        entityId: event.entityId,
        groupKey: parentId ? `thread:${parentId}` : `channel:${channel.id}`,
        data: {
          channelId: channel.id,
          channelName: channel.name,
          channelType: channel.type,
          excerpt,
          url: `${base}/chat/${channel.id}?message=${event.entityId}`,
        },
      };
      const mentions = ((p['mentions'] ?? []) as string[]).filter((u) => !muted.has(u));
      drafts.push(...mentions.map((userId) => ({ userId, type: 'MENTIONED' as const })));
      if (event.type === 'message.created') {
        if (channel.type === 'DM' || channel.type === 'GROUP_DM') {
          // Direct messages are addressed to every other participant.
          drafts.push(
            ...channel.members
              .filter((m) => !muted.has(m.userId))
              .map((m) => ({ userId: m.userId, type: 'MENTIONED' as const })),
          );
        }
        if (parentId) {
          const followers = await deps.db.threadSubscription.findMany({
            where: { messageId: parentId, createdAt: { lte: event.createdAt } },
            select: { userId: true },
          });
          drafts.push(
            ...followers
              .filter((f) => !muted.has(f.userId))
              .map((f) => ({ userId: f.userId, type: 'THREAD_REPLY' as const })),
          );
        }
      }
      const members = new Map(channel.members.map((m) => [m.userId, m]));
      allowed = await readable(
        deps,
        orgId,
        drafts.map((d) => d.userId),
        (principal, userId) => {
          const m = members.get(userId);
          return canDo(principal, 'read', {
            kind: 'channel',
            channel: channelAttrs(channel, m ? { role: m.role } : null),
          });
        },
      );
      break;
    }
    default:
      return 0;
  }

  const s = subject as {
    entityType: string;
    entityId: string;
    groupKey: string;
    data: Record<string, unknown>;
  } | null;
  if (!s) return 0;
  const inputs: NotificationInput[] = dedupe(drafts)
    .filter((d) => allowed.has(d.userId) && d.userId !== event.actorId)
    .map((d) => ({
      orgId,
      userId: d.userId,
      type: d.type,
      actorId: event.actorId,
      entityType: s.entityType,
      entityId: s.entityId,
      groupKey: s.groupKey,
      data: s.data,
      sourceEventId: event.id,
    }));
  const created = await createNotifications(deps, inputs);
  return created.length;
}
