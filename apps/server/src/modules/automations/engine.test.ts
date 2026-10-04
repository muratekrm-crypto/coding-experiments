import { describe, expect, it } from 'vitest';
import type { IssueSnapshotPayload, OutboxEvent } from '../../events/catalog';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors';
import { ActionError, describeFailure, isTransientError } from './actions';
import { AUTOMATION_EVENT_TYPES, subjectOf, toIssueSnapshot } from './engine';

const issue: IssueSnapshotPayload = {
  id: '0190a1b2-c3d4-7e5f-8a6b-000000000001',
  identifier: 'ENG-1',
  title: 'Crash',
  teamId: '0190a1b2-c3d4-7e5f-8a6b-000000000002',
  stateId: '0190a1b2-c3d4-7e5f-8a6b-000000000003',
  stateType: 'started',
  stateName: 'In Progress',
  priority: 1,
  assigneeId: null,
  creatorId: null,
  projectId: null,
  labelIds: ['0190a1b2-c3d4-7e5f-8a6b-000000000004'],
  estimate: 3,
  dueDate: '2026-10-04',
  parentId: null,
};

function event<T extends OutboxEvent['type']>(type: T, payload: unknown): OutboxEvent {
  return {
    id: '0190a1b2-c3d4-7e5f-8a6b-0000000000ff',
    organizationId: '0190a1b2-c3d4-7e5f-8a6b-0000000000aa',
    type,
    aggregateType: type.split('.')[0]!,
    aggregateId: issue.id,
    actor: { type: 'user', id: null },
    payload: payload as OutboxEvent['payload'],
    causation: null,
    createdAt: new Date(),
  };
}

describe('subjectOf', () => {
  it('accepts exactly the trigger event types', () => {
    expect([...AUTOMATION_EVENT_TYPES].sort()).toEqual([
      'comment.created',
      'issue.created',
      'issue.updated',
    ]);
  });

  it('maps issue events to snapshots (creation has no previous snapshot)', async () => {
    const created = subjectOf(event('issue.created', { issue }))!;
    expect(created).toMatchObject({
      trigger: 'issue.created',
      issueId: issue.id,
      teamId: issue.teamId,
    });
    expect(await created.evaluation(null as never)).toEqual({
      type: 'issue.created',
      before: null,
      after: toIssueSnapshot(issue),
    });
    const previous = { ...issue, priority: 3 as const };
    const updated = subjectOf(
      event('issue.updated', { issue, previous, changedFields: ['priority'] }),
    )!;
    expect(await updated.evaluation(null as never)).toEqual({
      type: 'issue.updated',
      before: toIssueSnapshot(previous),
      after: toIssueSnapshot(issue),
    });
  });

  it('only issue comments are subjects; other events are ignored', () => {
    const comment = {
      id: issue.id,
      authorId: null,
      parentId: null,
      excerpt: '',
      mentionedUserIds: [],
    };
    expect(
      subjectOf(
        event('comment.created', {
          comment,
          target: { type: 'issue', id: issue.id, title: 'x', teamId: issue.teamId },
        }),
      ),
    ).toMatchObject({ trigger: 'comment.created', issueId: issue.id, teamId: issue.teamId });
    expect(
      subjectOf(
        event('comment.created', {
          comment,
          target: { type: 'document', id: issue.id, title: 'x' },
        }),
      ),
    ).toBeNull();
    expect(subjectOf(event('issue.deleted', { issue }))).toBeNull();
  });

  it('snapshots expose only the observable fields', () => {
    expect(Object.keys(toIssueSnapshot(issue)).sort()).toEqual(
      [
        'assigneeId',
        'estimate',
        'labelIds',
        'priority',
        'projectId',
        'stateId',
        'stateType',
        'teamId',
        'title',
      ].sort(),
    );
  });
});

describe('describeFailure', () => {
  it('keeps app error codes and field messages', () => {
    expect(describeFailure(new NotFoundError('Label'))).toEqual({
      code: 'not_found',
      message: 'Label not found',
    });
    expect(
      describeFailure(
        new ValidationError('Invalid', [{ path: 'body.stateId', message: 'Wrong team' }]),
      ),
    ).toEqual({ code: 'validation_error', message: 'Invalid: Wrong team' });
    expect(describeFailure(new ActionError('team_has_no_lead', 'No lead'))).toEqual({
      code: 'team_has_no_lead',
      message: 'No lead',
    });
  });

  it('never leaks internal errors, constraint names or tokens', () => {
    const internal = new Error('relation "secret_table" does not exist at foo.ts:12');
    expect(describeFailure(internal)).toEqual({
      code: 'internal_error',
      message: 'The action failed because of an internal error',
    });
    const fk = Object.assign(new Error('fk'), { code: '23503', constraint: 'issues_state_id_fk' });
    const mapped = describeFailure(fk);
    expect(mapped.code).toBe('validation_error');
    expect(mapped.message).not.toContain('issues_state_id_fk');
    const token = describeFailure(new ConflictError('conflict with Bearer abcdefghijklmnop'));
    expect(token.message).not.toContain('abcdefghijklmnop');
  });

  it('classifies transient database failures (retried, not recorded)', () => {
    expect(isTransientError(Object.assign(new Error('x'), { code: '40P01' }))).toBe(true);
    expect(isTransientError(Object.assign(new Error('x'), { code: '40001' }))).toBe(true);
    expect(isTransientError(Object.assign(new Error('x'), { code: '57P01' }))).toBe(true);
    expect(isTransientError(new NotFoundError('Issue'))).toBe(false);
    expect(isTransientError(new Error('bug'))).toBe(false);
  });
});
