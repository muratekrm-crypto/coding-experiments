import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { formatRoom } from '@nexus/shared/realtime';
import type { PublishInput, RealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, createTeam, issuesUrl, type TeamFixture } from './helpers';

/** Records publishes instead of sending them to Redis. */
class RecordingPublisher implements RealtimePublisher {
  published: Array<{ rooms: readonly string[]; event: PublishInput }> = [];
  async publish(rooms: readonly string[], event: PublishInput): Promise<void> {
    this.published.push({ rooms, event });
  }
  async control(): Promise<void> {}
}

const realtime = new RecordingPublisher();
let t: TestApp;
let f: OrgFixture;
let team: TeamFixture;
let url: string;
const api = () => apiClient(t.app);

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  f = await createOrgFixture(t, 'Issues Realtime');
  team = await createTeam(t, f.orgId, { members: [{ id: f.member.id }] });
  url = issuesUrl(f.orgId);
});
beforeEach(() => {
  realtime.published = [];
});

describe('realtime fan-out', () => {
  it('publishes issue events to the team room and the issue room only', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'live' });
    await api().as(f.member).patch(`${url}/${issue.id}`, { priority: 2 });
    await api().as(f.member).post(`${url}/${issue.id}/archive`);
    expect(realtime.published.map((p) => p.event.type)).toEqual([
      'issue.created',
      'issue.updated',
      'issue.archived',
    ]);
    for (const p of realtime.published) {
      expect([...p.rooms].sort()).toEqual(
        [formatRoom('team', team.id), formatRoom('issue', issue.id)].sort(),
      );
      expect(p.rooms.some((r) => r.startsWith('org:'))).toBe(false);
      expect(p.event).toMatchObject({ orgId: f.orgId, actorId: f.member.id });
    }
    expect(realtime.published[1]!.event.data).toMatchObject({
      issue: { id: issue.id, priority: 2 },
      changedFields: ['priority'],
    });
  });

  it('team moves notify both team rooms; failed writes publish nothing', async () => {
    const target = await createTeam(t, f.orgId);
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'moving' });
    realtime.published = [];
    const conflict = await api()
      .as(f.member)
      .patch(`${url}/${issue.id}`, { title: 'stale', version: 99 });
    expect(conflict.statusCode).toBe(409);
    expect(realtime.published).toEqual([]);
    await api().as(f.member).patch(`${url}/${issue.id}`, { teamId: target.id });
    // The new team and the issue get the snapshot; the team it left only learns its id.
    expect(realtime.published).toHaveLength(2);
    expect([...realtime.published[0]!.rooms].sort()).toEqual(
      [formatRoom('team', target.id), formatRoom('issue', issue.id)].sort(),
    );
    expect(realtime.published[1]!.rooms).toEqual([formatRoom('team', team.id)]);
    expect(realtime.published[1]!.event.data).toEqual({
      issue: { id: issue.id },
      changedFields: expect.arrayContaining(['teamId']),
    });
  });
});
