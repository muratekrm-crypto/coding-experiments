import { describe, expect, it } from 'vitest';
import {
  applyProjectPatch,
  applyProjectSnapshot,
  normalizeProjectFilters,
  patchMilestone,
  projectKeys,
  rollbackMilestone,
  toProjectListParams,
  toProjectSummary,
  type ProjectSnapshot,
} from '@/lib/api/projects';
import { detail, milestone, ORG_ID, project, uid } from './fixtures';

const LEAD = uid(777);

describe('keys and params', () => {
  it('normalizes list filters for stable cache keys', () => {
    expect(
      normalizeProjectFilters({
        status: ['started', 'planned', 'started'],
        q: '  ',
        sort: 'updated',
      }),
    ).toEqual({ status: ['planned', 'started'] });
    expect(projectKeys.list(ORG_ID, { sort: 'name', q: ' a ' })).toEqual([
      'org',
      ORG_ID,
      'projects',
      'list',
      { q: 'a', sort: 'name' },
    ]);
    expect(toProjectListParams({ status: ['paused'], includeArchived: true })).toEqual({
      status: ['paused'],
      teamId: undefined,
      leadId: undefined,
      q: undefined,
      sort: undefined,
      includeArchived: 'true',
    });
  });

  it('keeps every key under the shared projects prefix', () => {
    for (const key of [
      projectKeys.detail(ORG_ID, 'p'),
      projectKeys.updates(ORG_ID, 'p'),
      projectKeys.activity(ORG_ID, 'p'),
      projectKeys.milestones(ORG_ID, 'p'),
      projectKeys.calendar(ORG_ID, { from: 'a', to: 'b' }),
    ])
      expect(key.slice(0, 3)).toEqual(['org', ORG_ID, 'projects']);
  });
});

describe('applyProjectPatch', () => {
  it('applies fields and resolves the lead summary from members', () => {
    const d = detail();
    const next = applyProjectPatch(
      d,
      { name: 'Zeus', status: 'paused', leadId: LEAD, targetDate: null },
      [{ userId: LEAD, name: 'Lia', avatarUrl: null }],
    );
    expect(next).toMatchObject({
      name: 'Zeus',
      status: 'paused',
      leadId: LEAD,
      lead: { id: LEAD, name: 'Lia', avatarUrl: null },
      targetDate: null,
    });
    expect(d.name).toBe('Apollo'); // input untouched
  });

  it('clears the lead', () => {
    const d = detail({ leadId: LEAD, lead: { id: LEAD, name: 'Lia', avatarUrl: null } });
    expect(applyProjectPatch(d, { leadId: null })).toMatchObject({ leadId: null, lead: null });
  });

  it('strips relations for list summaries', () => {
    const summary = toProjectSummary(detail());
    expect('milestones' in summary).toBe(false);
    expect('permissions' in summary).toBe(false);
    expect(summary.name).toBe('Apollo');
  });
});

describe('applyProjectSnapshot', () => {
  const base = project({ updatedAt: '2026-09-02T10:00:00.000Z' });
  const snap = (patch: Partial<ProjectSnapshot>): ProjectSnapshot => ({
    id: base.id,
    name: base.name,
    icon: null,
    color: null,
    status: base.status,
    health: null,
    leadId: null,
    startDate: base.startDate,
    targetDate: base.targetDate,
    archivedAt: null,
    updatedAt: '2026-09-03T10:00:00.000Z',
    ...patch,
  });

  it('patches newer snapshots', () => {
    expect(applyProjectSnapshot(base, snap({ name: 'New', health: 'at_risk' }))).toMatchObject({
      name: 'New',
      health: 'at_risk',
      updatedAt: '2026-09-03T10:00:00.000Z',
    });
  });

  it('ignores stale snapshots and other projects', () => {
    expect(
      applyProjectSnapshot(base, snap({ name: 'Old', updatedAt: '2026-09-01T00:00:00.000Z' })),
    ).toBe(base);
    expect(applyProjectSnapshot(base, snap({ id: uid(4242), name: 'Other' }))).toBe(base);
  });

  it('drops a stale lead summary when the lead changed', () => {
    const withLead = { ...base, leadId: LEAD, lead: { id: LEAD, name: 'Lia', avatarUrl: null } };
    expect(applyProjectSnapshot(withLead, snap({ leadId: LEAD })).lead?.name).toBe('Lia');
    expect(applyProjectSnapshot(withLead, snap({ leadId: uid(5) })).lead).toBeNull();
  });
});

describe('optimistic milestone edits', () => {
  const m1 = milestone({ id: 'm1', targetDate: '2026-10-10' });
  const m2 = milestone({ id: 'm2', targetDate: null });

  it('patches only the targeted milestone', () => {
    const next = patchMilestone([m1, m2], 'm1', { targetDate: '2026-10-12' });
    expect(next[0]!.targetDate).toBe('2026-10-12');
    expect(next[1]).toBe(m2);
  });

  it('completes with a timestamp and reopens', () => {
    const done = patchMilestone([m1], 'm1', { completed: true }, '2026-10-04T00:00:00.000Z');
    expect(done[0]!.completedAt).toBe('2026-10-04T00:00:00.000Z');
    expect(patchMilestone(done, 'm1', { completed: false })[0]!.completedAt).toBeNull();
    // Completing twice keeps the first completion time.
    expect(patchMilestone(done, 'm1', { completed: true }, 'later')[0]!.completedAt).toBe(
      '2026-10-04T00:00:00.000Z',
    );
  });

  it('rolls back a failed date change', () => {
    const optimistic = patchMilestone([m1, m2], 'm1', { targetDate: '2026-10-12' });
    const rolled = rollbackMilestone(optimistic, 'm1', optimistic[0]!, m1);
    expect(rolled[0]!.targetDate).toBe('2026-10-10');
    expect(rolled[1]).toBe(m2);
  });

  it('does not clobber a newer value written after the optimistic one', () => {
    const optimistic = patchMilestone([m1], 'm1', { targetDate: '2026-10-12' });
    // A later edit (or realtime refresh) moved it again before the failure arrived.
    const newer = patchMilestone(optimistic, 'm1', { targetDate: '2026-11-01', name: 'Renamed' });
    const rolled = rollbackMilestone(newer, 'm1', optimistic[0]!, m1);
    expect(rolled[0]!.targetDate).toBe('2026-11-01');
    expect(rolled[0]!.name).toBe('Renamed');
  });

  it('only restores fields the failed edit changed', () => {
    const optimistic = patchMilestone([m1], 'm1', { targetDate: '2026-10-12' });
    const renamed = [{ ...optimistic[0]!, name: 'Someone else renamed it' }];
    const rolled = rollbackMilestone(renamed, 'm1', optimistic[0]!, m1);
    expect(rolled[0]).toMatchObject({ targetDate: '2026-10-10', name: 'Someone else renamed it' });
  });
});
