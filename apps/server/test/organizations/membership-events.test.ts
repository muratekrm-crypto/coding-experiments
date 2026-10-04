import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { formatRoom } from '@nexus/shared/realtime';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture } from '../helpers/fixtures';

/**
 * Bug hunt round 4: a person whose membership changes elsewhere (role, ownership, removal,
 * organization deleted) must learn it in every open tab, on their personal room — the web app
 * otherwise kept the old permissions until a reload (demoted members kept edit controls that
 * then failed; removed members kept browsing a shell whose every request answered 404).
 */
let t: TestApp;
let realtime: RecordingRealtimePublisher;
const api = () => apiClient(t.app);
const PASSWORD = 'correct horse battery staple';

beforeAll(async () => {
  realtime = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime } });
});
beforeEach(() => {
  realtime.published.length = 0;
});

const membershipEvents = () =>
  realtime.published
    .filter((p) => p.event.type.startsWith('membership.'))
    .map((p) => ({ rooms: [...p.rooms], type: p.event.type, data: p.event.data }));

describe('membership changes reach the person concerned', () => {
  it('a role change', async () => {
    const f = await createOrgFixture(t, 'Membership Role');
    const res = await api()
      .as(f.admin)
      .patch(`/api/v1/orgs/${f.orgId}/members/${f.member.id}`, { role: 'viewer' });
    expect(res.statusCode, res.body).toBe(200);
    expect(membershipEvents()).toEqual([
      {
        rooms: [formatRoom('user', f.member.id)],
        type: 'membership.updated',
        data: { organizationId: f.orgId, role: 'viewer' },
      },
    ]);
    // Setting the same role again changes nothing and tells nobody.
    realtime.published.length = 0;
    await api()
      .as(f.admin)
      .patch(`/api/v1/orgs/${f.orgId}/members/${f.member.id}`, { role: 'viewer' });
    expect(membershipEvents()).toEqual([]);
  });

  it('removal and leaving', async () => {
    const f = await createOrgFixture(t, 'Membership Removal');
    expect(
      (await api().as(f.admin).delete(`/api/v1/orgs/${f.orgId}/members/${f.member.id}`)).statusCode,
    ).toBe(204);
    expect(
      (await api().as(f.guest).delete(`/api/v1/orgs/${f.orgId}/members/${f.guest.id}`)).statusCode,
    ).toBe(204);
    expect(membershipEvents()).toEqual([
      {
        rooms: [formatRoom('user', f.member.id)],
        type: 'membership.removed',
        data: { organizationId: f.orgId, role: null },
      },
      {
        rooms: [formatRoom('user', f.guest.id)],
        type: 'membership.removed',
        data: { organizationId: f.orgId, role: null },
      },
    ]);
  });

  it('an ownership transfer tells both people', async () => {
    const f = await createOrgFixture(t, 'Membership Transfer');
    const res = await api().as(f.owner).post(`/api/v1/orgs/${f.orgId}/transfer-ownership`, {
      newOwnerUserId: f.admin.id,
      password: PASSWORD,
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(membershipEvents()).toEqual([
      {
        rooms: [formatRoom('user', f.owner.id)],
        type: 'membership.updated',
        data: { organizationId: f.orgId, role: 'admin' },
      },
      {
        rooms: [formatRoom('user', f.admin.id)],
        type: 'membership.updated',
        data: { organizationId: f.orgId, role: 'owner' },
      },
    ]);
  });

  it('deleting the organization tells every member', async () => {
    const f = await createOrgFixture(t, 'Membership Deleted');
    const res = await api().as(f.owner).delete(`/api/v1/orgs/${f.orgId}`, { confirmSlug: f.slug });
    expect(res.statusCode, res.body).toBe(204);
    const told = membershipEvents();
    expect(told.every((e) => e.type === 'membership.removed')).toBe(true);
    expect(told.flatMap((e) => e.rooms).sort()).toEqual(
      [f.owner, f.admin, f.member, f.guest, f.viewer].map((u) => formatRoom('user', u.id)).sort(),
    );
    expect(told.flatMap((e) => e.rooms)).not.toContain(formatRoom('user', f.outsider.id));
  });

  it('a failed change tells nobody', async () => {
    const f = await createOrgFixture(t, 'Membership Denied');
    const res = await api()
      .as(f.member)
      .patch(`/api/v1/orgs/${f.orgId}/members/${f.viewer.id}`, { role: 'admin' });
    expect(res.statusCode).toBe(403);
    expect(membershipEvents()).toEqual([]);
  });
});
