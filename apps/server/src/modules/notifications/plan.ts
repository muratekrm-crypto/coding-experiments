import { orgRoutes, type DomainEventType, type NotificationType } from '@nexus/shared';
import { isEvent, type OutboxEvent } from '../../events/catalog';

/**
 * Pure mapping from a domain event to the notifications it should produce. Database-dependent
 * inputs (issue watchers) are passed in, so the mapping itself is deterministic and
 * unit/property tested. Sources per notification type:
 *
 *  - assignment: issue.created / issue.updated when assigneeId changes to someone other than the actor
 *  - mention: comment.created|updated, message.created|updated, document.updated mentions
 *  - comment: comment.created on an issue the recipient watches
 *  - project_update: project.update_posted, to the project lead and members
 *  - invite: member.joined, to the inviter
 *  - status_change: issue.updated with a stateId change, to watchers
 *  - dependency_change: issue relation added/removed (issue.updated, changedFields "relations")
 *  - thread_reply: message.created in a thread, to the root author and participants
 *  - automation: automation notify actions
 *
 * Invariants (property-tested in plan.test.ts):
 *  - the acting user is never a recipient;
 *  - at most one notification per (recipient, type) per event;
 *  - a mention supersedes the generic comment / thread_reply notification for the same event.
 */

/** How the consumer verifies that the recipient may still read what the notification is about. */
export type AccessCheck =
  | { kind: 'issue'; id: string }
  | { kind: 'document'; id: string }
  | { kind: 'project'; id: string }
  | { kind: 'channel'; id: string }
  | { kind: 'org' };

export interface PlannedNotification {
  userId: string;
  type: NotificationType;
  entityType: string;
  entityId: string;
  groupKey: string;
  /** Render snapshot; `url` is relative to the organization root. */
  data: { title: string; url: string; identifier?: string; excerpt?: string } & Record<
    string,
    unknown
  >;
  access: AccessCheck;
}

export interface PlanInputs {
  /** Users subscribed to the issue the event is about (issue_subscribers), when relevant. */
  issueWatcherIds?: readonly string[];
  /** Display name of the acting user (used as the title of `invite` notifications). */
  actorName?: string | null;
  /** Channel of a `message.updated` event (its payload carries no channel snapshot). */
  channel?: { type: string; name: string | null } | null;
}

export const EXCERPT_MAX = 280;

export function excerptOf(text: string | null | undefined, max = EXCERPT_MAX): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** User id of the human (or API key owner) who caused the event; null for system actors. */
export function actingUserId(event: Pick<OutboxEvent, 'actor'>): string | null {
  const a = event.actor;
  return (a.type === 'user' || a.type === 'api_key') && a.id ? a.id : null;
}

/** Event types that need the issue's watcher list (callers load it before planning). */
export function watchersNeeded(event: OutboxEvent): string | null {
  if (isEvent(event, 'issue.updated')) {
    const { issue, previous, changedFields } = event.payload;
    if (issue.stateId !== previous.stateId || changedFields.includes('relations')) return issue.id;
    return null;
  }
  if (isEvent(event, 'comment.created') && event.payload.target.type === 'issue')
    return event.payload.target.id;
  return null;
}

export const ACCEPTED_EVENT_TYPES: ReadonlySet<DomainEventType> = new Set<DomainEventType>([
  'issue.created',
  'issue.updated',
  'comment.created',
  'comment.updated',
  'message.created',
  'message.updated',
  'document.updated',
  'project.update_posted',
  'member.joined',
]);

const channelTitle = (channel: { type: string; name: string | null }) =>
  channel.type === 'public' || channel.type === 'private'
    ? `#${channel.name ?? 'channel'}`
    : (channel.name ?? 'Direct message');

type CommentTarget = OutboxEvent<'comment.created'>['payload']['target'];

function commentTargetInfo(target: CommentTarget, commentId: string) {
  switch (target.type) {
    case 'issue':
      return {
        entityType: 'issue',
        entityId: target.id,
        groupKey: `issue:${target.id}`,
        url: orgRoutes.issue(target.identifier ?? target.id, { commentId }),
        access: { kind: 'issue', id: target.id } as AccessCheck,
      };
    case 'document':
      return {
        entityType: 'document',
        entityId: target.id,
        groupKey: `document:${target.id}`,
        url: orgRoutes.doc(target.id, { commentId }),
        access: { kind: 'document', id: target.id } as AccessCheck,
      };
    case 'project_update':
      return {
        entityType: 'project',
        entityId: target.projectId ?? target.id,
        groupKey: target.projectId ? `project:${target.projectId}` : `project_update:${target.id}`,
        url: target.projectId
          ? orgRoutes.project(target.projectId, 'updates', `comment-${commentId}`)
          : orgRoutes.projects(),
        // Without a project id the target cannot be authorized: fail closed (no recipients).
        access: target.projectId
          ? ({ kind: 'project', id: target.projectId } as AccessCheck)
          : null,
      };
  }
}

class Planner {
  private readonly out = new Map<string, PlannedNotification>();
  constructor(private readonly actorId: string | null) {}

  add(userIds: Iterable<string | null | undefined>, base: Omit<PlannedNotification, 'userId'>) {
    for (const userId of userIds) {
      if (!userId || userId === this.actorId) continue;
      const key = `${userId}:${base.type}`;
      if (!this.out.has(key)) this.out.set(key, { ...base, userId, data: { ...base.data } });
    }
  }

  has(userId: string, type: NotificationType): boolean {
    return this.out.has(`${userId}:${type}`);
  }

  result(): PlannedNotification[] {
    return [...this.out.values()];
  }
}

export function planNotifications(
  event: OutboxEvent,
  inputs: PlanInputs = {},
): PlannedNotification[] {
  const planner = new Planner(actingUserId(event));
  const watchers = inputs.issueWatcherIds ?? [];

  if (isEvent(event, 'issue.created') || isEvent(event, 'issue.updated')) {
    const { issue } = event.payload;
    const previous = isEvent(event, 'issue.updated') ? event.payload.previous : null;
    const base = {
      entityType: 'issue',
      entityId: issue.id,
      groupKey: `issue:${issue.id}`,
      access: { kind: 'issue', id: issue.id } as AccessCheck,
    };
    const snapshot = {
      title: issue.title,
      identifier: issue.identifier,
      url: orgRoutes.issue(issue.identifier),
    };
    if (issue.assigneeId && issue.assigneeId !== (previous?.assigneeId ?? null)) {
      planner.add([issue.assigneeId], {
        ...base,
        type: 'assignment',
        data: { ...snapshot, stateName: issue.stateName },
      });
    }
    if (previous && isEvent(event, 'issue.updated')) {
      if (issue.stateId !== previous.stateId) {
        planner.add(watchers, {
          ...base,
          type: 'status_change',
          data: {
            ...snapshot,
            fromState: previous.stateName,
            toState: issue.stateName,
            toStateType: issue.stateType,
          },
        });
      }
      if (event.payload.changedFields.includes('relations')) {
        planner.add(watchers, { ...base, type: 'dependency_change', data: snapshot });
      }
    }
    return planner.result();
  }

  if (isEvent(event, 'comment.created') || isEvent(event, 'comment.updated')) {
    const { comment, target } = event.payload;
    const info = commentTargetInfo(target, comment.id);
    if (!info.access) return [];
    const base = {
      entityType: info.entityType,
      entityId: info.entityId,
      groupKey: info.groupKey,
      access: info.access,
    };
    const data = {
      title: target.title,
      ...(target.identifier ? { identifier: target.identifier } : {}),
      url: info.url,
      excerpt: excerptOf(comment.excerpt),
      commentId: comment.id,
      targetType: target.type,
    };
    const mentioned = isEvent(event, 'comment.updated')
      ? event.payload.comment.newlyMentionedUserIds
      : comment.mentionedUserIds;
    planner.add(mentioned, { ...base, type: 'mention', data });
    if (isEvent(event, 'comment.created') && target.type === 'issue') {
      const authorId = comment.authorId;
      planner.add(
        watchers.filter((w) => w !== authorId && !planner.has(w, 'mention')),
        { ...base, type: 'comment', data },
      );
    }
    return planner.result();
  }

  if (isEvent(event, 'message.created') || isEvent(event, 'message.updated')) {
    const { message } = event.payload;
    const channel = isEvent(event, 'message.created')
      ? event.payload.channel
      : (inputs.channel ?? { type: 'dm', name: null });
    const threadRootId = isEvent(event, 'message.created')
      ? event.payload.message.threadRootId
      : null;
    const base = {
      entityType: 'message',
      entityId: message.id,
      groupKey: threadRootId ? `thread:${threadRootId}` : `channel:${message.channelId}`,
      access: { kind: 'channel', id: message.channelId } as AccessCheck,
    };
    const data = {
      title: channelTitle(channel),
      url: orgRoutes.channel(message.channelId, {
        messageId: message.id,
        ...(threadRootId ? { threadId: threadRootId } : {}),
      }),
      excerpt: excerptOf(message.excerpt),
      channelId: message.channelId,
      messageId: message.id,
      ...(threadRootId ? { threadRootId } : {}),
    };
    const mentioned = isEvent(event, 'message.updated')
      ? event.payload.message.newlyMentionedUserIds
      : message.mentionedUserIds;
    planner.add(mentioned, { ...base, type: 'mention', data });
    if (isEvent(event, 'message.created') && threadRootId) {
      const authorId = message.authorId;
      const participants = [
        event.payload.threadRootAuthorId ?? null,
        ...(event.payload.threadParticipantIds ?? []),
      ].filter((u): u is string => !!u && u !== authorId && !planner.has(u, 'mention'));
      planner.add(participants, { ...base, type: 'thread_reply', data });
    }
    return planner.result();
  }

  if (isEvent(event, 'document.updated')) {
    const { document, mentionedUserIds } = event.payload;
    planner.add(mentionedUserIds ?? [], {
      entityType: 'document',
      entityId: document.id,
      groupKey: `document:${document.id}`,
      access: { kind: 'document', id: document.id },
      type: 'mention',
      data: { title: document.title || 'Untitled', url: orgRoutes.doc(document.id) },
    });
    return planner.result();
  }

  if (isEvent(event, 'project.update_posted')) {
    const { project, update } = event.payload;
    planner.add(
      [project.leadId, ...project.memberIds].filter((u) => u !== update.authorId),
      {
        entityType: 'project',
        entityId: project.id,
        groupKey: `project:${project.id}`,
        access: { kind: 'project', id: project.id },
        type: 'project_update',
        data: {
          title: project.name,
          url: orgRoutes.project(project.id, 'updates', `update-${update.id}`),
          excerpt: excerptOf(update.excerpt),
          health: update.health,
          updateId: update.id,
        },
      },
    );
    return planner.result();
  }

  if (isEvent(event, 'member.joined')) {
    const { userId, role, invitedById } = event.payload;
    if (invitedById && invitedById !== userId) {
      planner.add([invitedById], {
        entityType: 'user',
        entityId: userId,
        groupKey: `member:${userId}`,
        access: { kind: 'org' },
        type: 'invite',
        data: {
          title: inputs.actorName ?? 'New member',
          url: orgRoutes.settings('members'),
          role,
          userId,
        },
      });
    }
    return planner.result();
  }

  return [];
}
