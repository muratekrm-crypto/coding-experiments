import type {
  DomainEventType,
  IssuePriority,
  NotificationType,
  WorkflowStateType,
} from '@nexus/shared';
import type { Causation } from '@nexus/shared/automation';
import type { Executor } from '@nexus/db';
import { emitDomainEvent, type EventActor } from './outbox';

/**
 * Domain event payload catalog — the contract between producers (issues, comments, projects,
 * documents, chat, members) and consumers (notifications, webhooks, automations,
 * integrations). Producers MUST emit through `emit()` below so payloads are type-checked.
 *
 * Payloads carry ids plus small display snapshots (titles, identifiers) so consumers can
 * render notifications/webhooks without re-reading rows that may since have changed or been
 * deleted. Never put secrets or large bodies in payloads.
 */
export interface IssueSnapshotPayload {
  id: string;
  identifier: string;
  title: string;
  teamId: string;
  stateId: string;
  stateType: WorkflowStateType;
  stateName: string;
  priority: IssuePriority;
  assigneeId: string | null;
  creatorId: string | null;
  projectId: string | null;
  labelIds: string[];
  estimate: number | null;
  dueDate: string | null;
  parentId: string | null;
}

export interface EventPayloads {
  'issue.created': { issue: IssueSnapshotPayload };
  'issue.updated': {
    issue: IssueSnapshotPayload;
    /** Snapshot before the change — lets consumers detect transitions (automations, notifications). */
    previous: IssueSnapshotPayload;
    changedFields: string[];
  };
  'issue.deleted': { issue: IssueSnapshotPayload };
  'issue.archived': { issue: IssueSnapshotPayload };
  'issue.restored': { issue: IssueSnapshotPayload };
  'comment.created': {
    comment: {
      id: string;
      authorId: string | null;
      parentId: string | null;
      excerpt: string;
      mentionedUserIds: string[];
    };
    target: {
      type: 'issue' | 'document' | 'project_update';
      id: string;
      title: string;
      identifier?: string;
      teamId?: string;
      projectId?: string;
    };
  };
  'comment.updated': {
    comment: {
      id: string;
      authorId: string | null;
      parentId: string | null;
      excerpt: string;
      mentionedUserIds: string[];
      newlyMentionedUserIds: string[];
    };
    target: {
      type: 'issue' | 'document' | 'project_update';
      id: string;
      title: string;
      identifier?: string;
      teamId?: string;
      projectId?: string;
    };
  };
  'comment.deleted': {
    comment: { id: string };
    target: { type: 'issue' | 'document' | 'project_update'; id: string };
  };
  'project.created': {
    project: { id: string; name: string; leadId: string | null; teamIds: string[] };
  };
  'project.updated': {
    project: { id: string; name: string; leadId: string | null; teamIds: string[] };
    changedFields: string[];
  };
  'project.deleted': { project: { id: string; name: string } };
  'project.update_posted': {
    project: { id: string; name: string; leadId: string | null; memberIds: string[] };
    update: { id: string; health: string; excerpt: string; authorId: string | null };
  };
  'document.created': {
    document: { id: string; title: string; spaceId: string; parentId: string | null };
  };
  'document.updated': {
    document: { id: string; title: string; spaceId: string };
    changedFields: string[];
    mentionedUserIds?: string[];
  };
  'document.deleted': { document: { id: string; title: string; spaceId: string } };
  'message.created': {
    message: {
      id: string;
      channelId: string;
      authorId: string | null;
      threadRootId: string | null;
      excerpt: string;
      mentionedUserIds: string[];
    };
    channel: { id: string; type: string; name: string | null };
    /** Author of the thread root (for thread_reply notifications). */
    threadRootAuthorId?: string | null;
    /** Other participants of the thread (for thread_reply notifications). */
    threadParticipantIds?: string[];
  };
  'message.updated': {
    message: {
      id: string;
      channelId: string;
      authorId: string | null;
      excerpt: string;
      mentionedUserIds: string[];
      newlyMentionedUserIds: string[];
    };
  };
  'message.deleted': { message: { id: string; channelId: string } };
  'member.joined': { userId: string; role: string; invitedById: string | null };
  'member.removed': { userId: string; role: string; self: boolean };
  'member.role_changed': { userId: string; from: string; to: string };
  'invitation.created': { email: string; role: string };
  'team.created': { team: { id: string; name: string; key: string } };
  'team.updated': { team: { id: string; name: string; key: string }; changedFields: string[] };
}

// Compile-time check: the catalog covers exactly the shared DOMAIN_EVENT_TYPES.
type _Exhaustive = [DomainEventType] extends [keyof EventPayloads]
  ? [keyof EventPayloads] extends [DomainEventType]
    ? true
    : never
  : never;
const _check: _Exhaustive = true;
void _check;

export interface EmitInput<T extends DomainEventType> {
  organizationId: string;
  aggregateType: string;
  aggregateId: string;
  actor: EventActor;
  payload: EventPayloads[T];
  causation?: Causation | null;
}

/** Typed wrapper around the outbox writer. Call inside the state-changing transaction. */
export function emit<T extends DomainEventType>(
  tx: Executor,
  type: T,
  input: EmitInput<T>,
): Promise<string> {
  return emitDomainEvent(tx, {
    ...input,
    type,
    payload: input.payload as unknown as Record<string, unknown>,
  });
}

/** Row shape handed to outbox consumers. */
export interface OutboxEvent<T extends DomainEventType = DomainEventType> {
  id: string;
  organizationId: string;
  type: T;
  aggregateType: string;
  aggregateId: string;
  actor: EventActor;
  payload: EventPayloads[T];
  causation: Causation | null;
  createdAt: Date;
}

export function isEvent<T extends DomainEventType>(
  event: OutboxEvent,
  type: T,
): event is OutboxEvent<T> {
  return event.type === type;
}

/** Notification types produced from events (documented mapping, used by the notifications consumer). */
export const NOTIFICATION_SOURCES: Record<NotificationType, string> = {
  assignment:
    'issue.created / issue.updated when assigneeId changes to someone other than the actor',
  mention: 'comment.created|updated, message.created|updated, document.updated mentions',
  comment: 'comment.created on an issue the recipient watches',
  project_update: 'project.update_posted to project lead and members',
  invite: 'member.joined (to the inviter)',
  status_change: 'issue.updated stateId changes, to watchers',
  dependency_change:
    'issue relation added/removed (issue.updated with changedFields containing "relations")',
  thread_reply: 'message.created in a thread, to root author and participants',
  automation: 'automation notify actions',
};
