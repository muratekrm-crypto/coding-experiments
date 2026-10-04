import { beforeAll, describe, expect, it } from 'vitest';
import { notificationsContract as C, pageOf } from '@nexus/shared/contracts';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { sendNotificationDigests } from '../../src/modules/notifications/maintenance';
import { emailsTo, insertNotification, setSettings } from './helpers';

/**
 * A notification stores a render snapshot (title, excerpt). Once the recipient can no longer read
 * its subject — the issue moved to a private team, the page to a private space, they left the
 * private channel — the inbox must stop showing that snapshot.
 */
let t: TestApp;
let f: OrgFixture;
const owner = () => apiClient(t.app).as(f.owner);
const member = () => apiClient(t.app).as(f.member);
const base = () => `/api/v1/orgs/${f.orgId}`;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Notification Access Org');
}, 60_000);

async function inbox() {
  const res = await member().get(`${base()}/notifications?limit=100`);
  expect(res.statusCode).toBe(200);
  return pageOf(C.notificationSchema).parse(res.json()).data;
}

describe('notifications after losing access', () => {
  it('redacts issue, page and channel notifications whose subject became unreadable', async () => {
    const privateTeam = (
      await owner().post(`${base()}/teams`, {
        name: 'Leadership',
        key: 'LDR',
        visibility: 'private',
      })
    ).json().data as { id: string };
    const issue = (
      await owner().post(`${base()}/issues`, { teamId: f.teamId, title: 'Salary bands 2027' })
    ).json().data as { id: string };
    const space = (
      await owner().post(`${base()}/spaces`, { name: 'Board', visibility: 'public' })
    ).json().data as { id: string };
    const page = (
      await owner().post(`${base()}/spaces/${space.id}/documents`, { title: 'Acquisition plan' })
    ).json().data as { id: string };
    const channel = (
      await owner().post(`${base()}/channels`, {
        name: `deal-room-${Date.now() % 100000}`,
        type: 'private',
        memberIds: [f.member.id],
      })
    ).json().data as { id: string };

    const notes = await Promise.all([
      insertNotification(t.ctx, {
        orgId: f.orgId,
        userId: f.member.id,
        title: 'Salary bands 2027',
        entity: { type: 'issue', id: issue.id, data: { excerpt: 'secret numbers' } },
      }),
      insertNotification(t.ctx, {
        orgId: f.orgId,
        userId: f.member.id,
        title: 'Acquisition plan',
        entity: { type: 'document', id: page.id },
      }),
      insertNotification(t.ctx, {
        orgId: f.orgId,
        userId: f.member.id,
        title: '#deal-room',
        entity: { type: 'message', id: crypto.randomUUID(), data: { channelId: channel.id } },
      }),
    ]);
    const byId = (rows: Awaited<ReturnType<typeof inbox>>, id: string) =>
      rows.find((r) => r.id === id)!;

    // Readable: full snapshot.
    let rows = await inbox();
    for (const n of notes) expect(byId(rows, n.id).accessible, n.entityType).toBe(true);
    expect(byId(rows, notes[0].id).data.excerpt).toBe('secret numbers');

    // Access goes away three different ways.
    expect(
      (await owner().patch(`${base()}/issues/${issue.id}`, { teamId: privateTeam.id })).statusCode,
    ).toBe(200);
    expect(
      (await owner().patch(`${base()}/spaces/${space.id}`, { visibility: 'private' })).statusCode,
    ).toBe(200);
    expect(
      (await member().post(`${base()}/channels/${channel.id}/leave`, {})).statusCode,
    ).toBeLessThan(300);

    rows = await inbox();
    for (const n of notes) {
      const dto = byId(rows, n.id);
      expect(dto.accessible, n.entityType).toBe(false);
      expect(dto.data).toEqual({ title: '', url: '' });
    }
    expect(JSON.stringify(rows)).not.toMatch(/Salary|Acquisition|secret numbers|deal-room/);

    // The single-item path (mark read returns the notification) is redacted too.
    const read = await member().post(`${base()}/notifications/${notes[0].id}/read`, {});
    expect(read.statusCode).toBe(200);
    expect(JSON.stringify(read.json())).not.toMatch(/Salary|secret numbers/);
  });

  it('the daily digest leaves out notifications whose subject became unreadable', async () => {
    const g = await createOrgFixture(t, 'Digest Access Org');
    await setSettings(t.ctx, g.orgId, g.member.id, { emailMode: 'daily', digestHour: 9 });
    const api = apiClient(t.app).as(g.owner);
    const gb = `/api/v1/orgs/${g.orgId}`;
    const hidden = (
      await api.post(`${gb}/teams`, { name: 'Hidden', key: 'HID', visibility: 'private' })
    ).json().data as { id: string };
    const visible = (
      await api.post(`${gb}/issues`, { teamId: g.teamId, title: 'Visible one' })
    ).json().data as { id: string };
    const secret = (
      await api.post(`${gb}/issues`, { teamId: g.teamId, title: 'Secret one' })
    ).json().data as { id: string };
    const day = '2026-03-10';
    for (const [issue, title] of [
      [visible, 'Visible one'],
      [secret, 'Secret one'],
    ] as const)
      await insertNotification(t.ctx, {
        orgId: g.orgId,
        userId: g.member.id,
        title,
        createdAt: new Date(`${day}T07:00:00Z`),
        entity: { type: 'issue', id: issue.id },
      });
    expect((await api.patch(`${gb}/issues/${secret.id}`, { teamId: hidden.id })).statusCode).toBe(
      200,
    );

    await sendNotificationDigests({ ...t.ctx, clock: { now: () => new Date(`${day}T09:30:00Z`) } });
    const digests = (await emailsTo(t.ctx, g.member.email)).filter((m) => m.template === 'digest');
    expect(digests).toHaveLength(1);
    expect(digests[0]!.text).toContain('Visible one');
    expect(digests[0]!.text).not.toContain('Secret one');
  });
});
