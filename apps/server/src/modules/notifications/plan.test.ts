import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { DomainEventType } from '@nexus/shared';
import type { EventPayloads, IssueSnapshotPayload, OutboxEvent } from '../../events/catalog';
import { actingUserId, excerptOf, planNotifications, watchersNeeded } from './plan';

const ORG = '00000000-0000-7000-8000-000000000001';
const A = '00000000-0000-7000-8000-0000000000a1';
const B = '00000000-0000-7000-8000-0000000000b2';
const C = '00000000-0000-7000-8000-0000000000c3';
const D = '00000000-0000-7000-8000-0000000000d4';
const ISSUE = '00000000-0000-7000-8000-000000000111';

function event<T extends DomainEventType>(
  type: T,
  payload: EventPayloads[T],
  actorId: string | null = A,
): OutboxEvent<T> {
  return {
    id: '00000000-0000-7000-8000-00000000e001',
    organizationId: ORG,
    type,
    aggregateType: type.split('.')[0]!,
    aggregateId: ISSUE,
    actor: actorId ? { type: 'user', id: actorId } : { type: 'system', id: null },
    payload,
    causation: null,
    createdAt: new Date(),
  };
}

function issue(over: Partial<IssueSnapshotPayload> = {}): IssueSnapshotPayload {
  return {
    id: ISSUE,
    identifier: 'ENG-7',
    title: 'Fix login',
    teamId: '00000000-0000-7000-8000-000000000222',
    stateId: 's1',
    stateType: 'unstarted',
    stateName: 'Todo',
    priority: 2,
    assigneeId: null,
    creatorId: A,
    projectId: null,
    labelIds: [],
    estimate: null,
    dueDate: null,
    parentId: null,
    ...over,
  };
}

describe('planNotifications', () => {
  it('assignment on create goes to the assignee with an issue snapshot', () => {
    const plan = planNotifications(event('issue.created', { issue: issue({ assigneeId: B }) }));
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({
      userId: B,
      type: 'assignment',
      entityType: 'issue',
      entityId: ISSUE,
      groupKey: `issue:${ISSUE}`,
      access: { kind: 'issue', id: ISSUE },
      data: { title: 'Fix login', identifier: 'ENG-7', url: '/issues/ENG-7' },
    });
  });

  it('self-assignment produces nothing', () => {
    expect(planNotifications(event('issue.created', { issue: issue({ assigneeId: A }) }))).toEqual(
      [],
    );
  });

  it('issue.updated: assignee change, status change to watchers, relations to watchers', () => {
    const e = event('issue.updated', {
      issue: issue({ assigneeId: C, stateId: 's2', stateName: 'Done', stateType: 'completed' }),
      previous: issue({ assigneeId: B }),
      changedFields: ['assigneeId', 'stateId', 'relations'],
    });
    const plan = planNotifications(e, { issueWatcherIds: [A, B, D] });
    const byType = (t: string) =>
      plan
        .filter((p) => p.type === t)
        .map((p) => p.userId)
        .sort();
    expect(byType('assignment')).toEqual([C]);
    expect(byType('status_change')).toEqual([B, D].sort());
    expect(byType('dependency_change')).toEqual([B, D].sort());
    expect(plan.find((p) => p.type === 'status_change')!.data).toMatchObject({
      fromState: 'Todo',
      toState: 'Done',
    });
  });

  it('unassigning or unchanged assignee does not notify', () => {
    const e = event('issue.updated', {
      issue: issue({ assigneeId: null, title: 'renamed' }),
      previous: issue({ assigneeId: B }),
      changedFields: ['assigneeId', 'title'],
    });
    expect(planNotifications(e, { issueWatcherIds: [B] })).toEqual([]);
  });

  it('comment on an issue: mention supersedes the watcher comment notification', () => {
    const e = event('comment.created', {
      comment: {
        id: 'c1',
        authorId: A,
        parentId: null,
        excerpt: 'hey @B',
        mentionedUserIds: [B, A],
      },
      target: { type: 'issue', id: ISSUE, title: 'Fix login', identifier: 'ENG-7' },
    });
    const plan = planNotifications(e, { issueWatcherIds: [A, B, C] });
    expect(plan.map((p) => [p.userId, p.type]).sort()).toEqual(
      [
        [B, 'mention'],
        [C, 'comment'],
      ].sort(),
    );
    expect(plan[0]!.data.url).toBe('/issues/ENG-7#comment-c1');
  });

  it('comment.updated only notifies newly mentioned users', () => {
    const e = event('comment.updated', {
      comment: {
        id: 'c1',
        authorId: A,
        parentId: null,
        excerpt: 'x',
        mentionedUserIds: [B, C],
        newlyMentionedUserIds: [C],
      },
      target: { type: 'document', id: ISSUE, title: 'Spec' },
    });
    const plan = planNotifications(e);
    expect(plan.map((p) => p.userId)).toEqual([C]);
    expect(plan[0]!.access).toEqual({ kind: 'document', id: ISSUE });
  });

  it('comments on project updates without a project id are dropped (cannot authorize)', () => {
    const e = event('comment.created', {
      comment: { id: 'c1', authorId: A, parentId: null, excerpt: 'x', mentionedUserIds: [B] },
      target: { type: 'project_update', id: ISSUE, title: 'Update' },
    });
    expect(planNotifications(e)).toEqual([]);
  });

  it('thread replies notify root author and participants, mentions win', () => {
    const e = event('message.created', {
      message: {
        id: 'm2',
        channelId: 'ch',
        authorId: A,
        threadRootId: 'm1',
        excerpt: 'reply',
        mentionedUserIds: [C],
      },
      channel: { id: 'ch', type: 'public', name: 'general' },
      threadRootAuthorId: B,
      threadParticipantIds: [A, C, D],
    });
    const plan = planNotifications(e);
    expect(plan.map((p) => [p.userId, p.type]).sort()).toEqual(
      [
        [B, 'thread_reply'],
        [C, 'mention'],
        [D, 'thread_reply'],
      ].sort(),
    );
    expect(plan[0]!.groupKey).toBe('thread:m1');
    expect(plan[0]!.data.title).toBe('#general');
  });

  it('project updates go to lead and members except the author', () => {
    const e = event('project.update_posted', {
      project: { id: 'p1', name: 'Apollo', leadId: B, memberIds: [A, B, C] },
      update: { id: 'u1', health: 'at_risk', excerpt: 'slipping', authorId: A },
    });
    const plan = planNotifications(e);
    expect(plan.map((p) => p.userId).sort()).toEqual([B, C].sort());
    expect(plan[0]).toMatchObject({ type: 'project_update', data: { health: 'at_risk' } });
  });

  it('member.joined notifies the inviter with the joiner name', () => {
    const e = event('member.joined', { userId: B, role: 'member', invitedById: C }, B);
    const plan = planNotifications(e, { actorName: 'Bea' });
    expect(plan).toEqual([
      expect.objectContaining({
        userId: C,
        type: 'invite',
        data: expect.objectContaining({ title: 'Bea' }),
      }),
    ]);
  });

  it('ignores events that produce no notifications', () => {
    expect(
      planNotifications(event('team.created', { team: { id: 't', name: 'T', key: 'T' } })),
    ).toEqual([]);
  });

  it('watchersNeeded only for status/relations changes and issue comments', () => {
    expect(
      watchersNeeded(
        event('issue.updated', {
          issue: issue({ title: 'x' }),
          previous: issue(),
          changedFields: ['title'],
        }),
      ),
    ).toBeNull();
    expect(
      watchersNeeded(
        event('issue.updated', {
          issue: issue({ stateId: 's9' }),
          previous: issue(),
          changedFields: ['stateId'],
        }),
      ),
    ).toBe(ISSUE);
  });

  it('api-key actors count as their creator; system actors exclude nobody', () => {
    expect(actingUserId({ actor: { type: 'api_key', id: A } })).toBe(A);
    expect(actingUserId({ actor: { type: 'automation', id: B } })).toBeNull();
  });

  it('excerpts collapse whitespace and are bounded', () => {
    expect(excerptOf('  a \n\n b  ')).toBe('a b');
    expect(excerptOf('x'.repeat(1000)).length).toBeLessThanOrEqual(280);
  });
});

describe('planNotifications properties', () => {
  const user = fc.constantFrom(A, B, C, D);
  const users = fc.array(user, { maxLength: 6 });

  const arbitraryEvent = fc.oneof(
    fc
      .record({
        actor: user,
        assignee: fc.option(user),
        prev: fc.option(user),
        watchers: users,
        stateChanged: fc.boolean(),
        relations: fc.boolean(),
      })
      .map((r) => ({
        e: event(
          'issue.updated',
          {
            issue: issue({ assigneeId: r.assignee, stateId: r.stateChanged ? 's2' : 's1' }),
            previous: issue({ assigneeId: r.prev }),
            changedFields: r.relations ? ['relations'] : [],
          },
          r.actor,
        ),
        watchers: r.watchers,
      })),
    fc.record({ actor: user, mentioned: users, watchers: users }).map((r) => ({
      e: event(
        'comment.created',
        {
          comment: {
            id: 'c',
            authorId: r.actor,
            parentId: null,
            excerpt: 'x',
            mentionedUserIds: r.mentioned,
          },
          target: { type: 'issue' as const, id: ISSUE, title: 't', identifier: 'ENG-1' },
        },
        r.actor,
      ),
      watchers: r.watchers,
    })),
    fc
      .record({ actor: user, mentioned: users, root: fc.option(user), participants: users })
      .map((r) => ({
        e: event(
          'message.created',
          {
            message: {
              id: 'm',
              channelId: 'ch',
              authorId: r.actor,
              threadRootId: 'root',
              excerpt: 'x',
              mentionedUserIds: r.mentioned,
            },
            channel: { id: 'ch', type: 'private', name: 'x' },
            threadRootAuthorId: r.root,
            threadParticipantIds: r.participants,
          },
          r.actor,
        ),
        watchers: [] as string[],
      })),
  );

  it('never notifies the actor, never duplicates (user, type), mention supersedes', () => {
    fc.assert(
      fc.property(arbitraryEvent, ({ e, watchers }) => {
        const plan = planNotifications(e, { issueWatcherIds: watchers });
        const actor = actingUserId(e);
        expect(plan.every((p) => p.userId !== actor)).toBe(true);
        const keys = plan.map((p) => `${p.userId}:${p.type}`);
        expect(new Set(keys).size).toBe(keys.length);
        for (const p of plan) {
          if (p.type === 'comment' || p.type === 'thread_reply')
            expect(keys).not.toContain(`${p.userId}:mention`);
        }
      }),
      { numRuns: 300 },
    );
  });
});
