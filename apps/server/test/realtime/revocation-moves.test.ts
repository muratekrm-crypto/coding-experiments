import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formatRoom } from '@nexus/shared/realtime';
import { apiClient } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  closeAllClients,
  connect,
  createTeam,
  settle,
  startRealtimeApp,
  type RealtimeTestApp,
} from './helpers';

/**
 * Bug hunt round 5: access changes caused by moving content (not by membership changes) must
 * revoke live subscriptions immediately, not only at the periodic revalidation (5 minutes).
 */
let t: RealtimeTestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await startRealtimeApp();
  f = await createOrgFixture(t, 'RT Moves');
});
afterEach(() => closeAllClients());

describe('subscriptions follow content moves', () => {
  it('an issue moved into a private team drops the issue room of people who cannot see it', async () => {
    const open = await createTeam(t, f.orgId, { visibility: 'public' });
    const closed = await createTeam(t, f.orgId, {
      visibility: 'private',
      members: [[f.owner.id, 'lead']],
    });
    const owner = apiClient(t.app).as(f.owner);
    const issue = (
      await owner.post(`/api/v1/orgs/${f.orgId}/issues`, { teamId: open, title: 'Moving' })
    ).json().data as { id: string };
    const room = formatRoom('issue', issue.id);

    const member = await connect(t, f.member);
    await member.expectSubscribed(room);

    const moved = await owner.patch(`/api/v1/orgs/${f.orgId}/issues/${issue.id}`, {
      teamId: closed,
    });
    expect(moved.statusCode, moved.body).toBe(200);
    expect(
      await member.nextOfType(
        'unsubscribed',
        (m) => m.room === room && m.reason === 'revoked',
        3000,
      ),
    ).toMatchObject({ room, reason: 'revoked' });

    // Later activity on the (now private) issue never reaches the member.
    const mark = member.mark();
    await owner.patch(`/api/v1/orgs/${f.orgId}/issues/${issue.id}`, { title: 'Secret title' });
    await settle(300);
    expect(member.since(mark, (m) => JSON.stringify(m).includes('Secret title'))).toEqual([]);
    // Re-subscribing is refused as for any hidden issue.
    await member.expectDenied(room);
  });

  it('the team an issue leaves learns only that it changed, not its new content', async () => {
    const open = await createTeam(t, f.orgId, { visibility: 'public' });
    const closed = await createTeam(t, f.orgId, {
      visibility: 'private',
      members: [[f.owner.id, 'lead']],
    });
    const owner = apiClient(t.app).as(f.owner);
    const issue = (
      await owner.post(`/api/v1/orgs/${f.orgId}/issues`, { teamId: open, title: 'Leaving' })
    ).json().data as { id: string };
    const teamRoom = formatRoom('team', open);
    const member = await connect(t, f.member);
    await member.expectSubscribed(teamRoom);

    const mark = member.mark();
    const moved = await owner.patch(`/api/v1/orgs/${f.orgId}/issues/${issue.id}`, {
      teamId: closed,
      title: 'Renamed while moving into a private team',
    });
    expect(moved.statusCode, moved.body).toBe(200);
    const event = await member.nextOfType('event', (m) => m.room === teamRoom, 3000);
    expect(event.event.data).toEqual({
      issue: { id: issue.id },
      changedFields: expect.arrayContaining(['teamId']),
    });
    await settle(300);
    expect(member.since(mark, (m) => JSON.stringify(m).includes('Renamed while moving'))).toEqual(
      [],
    );
  });
});
