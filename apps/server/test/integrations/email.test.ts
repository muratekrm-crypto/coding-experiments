import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, registerUser, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';

let t: TestApp;
let f: OrgFixture;
let inbox: { id: string; secret: string };
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Email');
  inbox = await emailIntegration(f, f.teamId);
});

const api = () => apiClient(t.app);

async function emailIntegration(fx: OrgFixture, teamId: string) {
  const res = await api().as(fx.admin).post(`/api/v1/orgs/${fx.orgId}/integrations`, {
    provider: 'email',
    name: 'Support',
    config: { teamId },
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as { id: string; secret: string };
}

function send(
  integration: { id: string; secret: string },
  body: Record<string, unknown>,
  token: string | null = integration.secret,
) {
  return api().post(
    `/api/v1/integrations/email/${integration.id}/inbound`,
    body,
    token === null ? {} : { authorization: `Bearer ${token}` },
  );
}

async function issueById(id: string) {
  const [row] = await t.ctx.db.select().from(schema.issues).where(eq(schema.issues.id, id));
  return row;
}

describe('inbound email → issue', () => {
  it('creates an issue in the configured team on behalf of the member sender', async () => {
    const res = await send(inbox, {
      from: `Member Person <${f.member.email}>`,
      subject: '  Printer\r\n is on fire  ',
      text: 'Steps:\n1. look at printer\n\nIt is on fire.',
    });
    expect(res.statusCode, res.body).toBe(201);
    const { issueId, identifier, duplicate } = res.json().data;
    expect(duplicate).toBe(false);
    expect(identifier).toMatch(/^[A-Z][A-Z0-9]+-\d+$/);
    const issue = await issueById(issueId);
    expect(issue).toMatchObject({
      organizationId: f.orgId,
      teamId: f.teamId,
      title: 'Printer is on fire',
      creatorId: f.member.id,
      descriptionText: 'Steps:\n1. look at printer\n\nIt is on fire.',
    });
    expect(issue!.description).toMatchObject({ type: 'doc' });
    const [state] = await t.ctx.db
      .select()
      .from(schema.workflowStates)
      .where(eq(schema.workflowStates.id, issue!.stateId));
    expect(state!.isDefault).toBe(true);

    const [event] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, issueId),
          eq(schema.outboxEvents.type, 'issue.created'),
        ),
      );
    expect(event!.actor).toEqual({ type: 'integration', id: inbox.id });
    expect((event!.payload as { issue: { identifier: string } }).issue.identifier).toBe(identifier);
    const subscribers = await t.ctx.db
      .select()
      .from(schema.issueSubscribers)
      .where(eq(schema.issueSubscribers.issueId, issueId));
    expect(subscribers.map((s) => s.userId)).toEqual([f.member.id]);
  });

  it('numbers concurrently created issues uniquely', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        send(inbox, { from: f.admin.email, subject: `Parallel ${i}` }),
      ),
    );
    expect(results.every((r) => r.statusCode === 201)).toBe(true);
    const ids = results.map((r) => r.json().data.identifier);
    expect(new Set(ids).size).toBe(5);
  });

  it('requires the integration token (constant-time compared)', async () => {
    const other = await emailIntegration(f, f.teamId);
    const body = { from: f.member.email, subject: 'Hi' };
    expect((await send(inbox, body, null)).statusCode).toBe(401);
    expect((await send(inbox, body, 'nxe_wrongwrongwrongwrongwrongwrong')).statusCode).toBe(401);
    expect((await send(inbox, body, other.secret)).statusCode).toBe(401);
    expect(
      (
        await api().post(`/api/v1/integrations/email/${inbox.id}/inbound`, body, {
          authorization: inbox.secret,
        })
      ).statusCode,
    ).toBe(401);
  });

  it('rejects senders who are not members or may not create issues', async () => {
    const stranger = await registerUser(t.app);
    for (const from of [f.outsider.email, stranger.email, 'nobody@example.test', f.viewer.email]) {
      const res = await send(inbox, { from, subject: 'Let me in' });
      expect(res.statusCode, from).toBe(403);
    }
    // Guests may only contribute to teams they belong to.
    expect((await send(inbox, { from: f.guest.email, subject: 'Guest' })).statusCode).toBe(403);
    await addTeamMember(t, f.orgId, f.teamId, f.guest.id);
    expect((await send(inbox, { from: f.guest.email, subject: 'Guest' })).statusCode).toBe(201);
  });

  it('is idempotent per provider message id', async () => {
    const messageId = `<${randomUUID()}@mail.example>`;
    const body = { from: f.member.email, subject: 'Once only', messageId };
    const first = await send(inbox, body);
    const [second, third] = await Promise.all([send(inbox, body), send(inbox, body)]);
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(200);
    expect(third.statusCode).toBe(200);
    expect(second.json().data).toEqual({ ...first.json().data, duplicate: true });
    const rows = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(and(eq(schema.issues.organizationId, f.orgId), eq(schema.issues.title, 'Once only')));
    expect(rows).toHaveLength(1);
  });

  it('validates the payload', async () => {
    for (const body of [
      { from: f.member.email },
      { from: 'not-an-email', subject: 'x' },
      { from: f.member.email, subject: 'x', html: '<b>x</b>' },
    ])
      expect((await send(inbox, body)).statusCode).toBe(400);
    const empty = await send(inbox, { from: f.member.email, subject: '   ' });
    expect(empty.statusCode).toBe(201);
    expect((await issueById(empty.json().data.issueId))!.title).toBe('(no subject)');
  });

  it('disabled, unknown and wrong-provider integrations are 404', async () => {
    const disabled = await emailIntegration(f, f.teamId);
    await api()
      .as(f.admin)
      .patch(`/api/v1/orgs/${f.orgId}/integrations/${disabled.id}`, { enabled: false });
    const body = { from: f.member.email, subject: 'x' };
    expect((await send(disabled, body)).statusCode).toBe(404);
    expect((await send({ id: randomUUID(), secret: inbox.secret }, body)).statusCode).toBe(404);
    const gh = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/integrations`, { provider: 'github', name: 'GH' });
    expect((await send({ id: gh.json().data.id, secret: inbox.secret }, body)).statusCode).toBe(
      404,
    );
  });

  it('rotating the token invalidates the old one', async () => {
    const box = await emailIntegration(f, f.teamId);
    const rotated = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/integrations/${box.id}/rotate-secret`);
    const fresh = rotated.json().data.secret as string;
    const body = { from: f.member.email, subject: 'rotated' };
    expect((await send(box, body)).statusCode).toBe(401);
    expect((await send({ id: box.id, secret: fresh }, body)).statusCode).toBe(201);
  });
});
