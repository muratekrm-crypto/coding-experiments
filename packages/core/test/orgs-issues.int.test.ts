import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import * as chat from '../src/services/chat.js';
import * as docs from '../src/services/docs.js';
import * as invitations from '../src/services/invitations.js';
import * as issueQueries from '../src/services/issues/queries.js';
import * as relations from '../src/services/issues/relations.js';
import * as issues from '../src/services/issues/mutations.js';
import * as orgs from '../src/services/orgs.js';
import * as projects from '../src/services/projects.js';
import * as teams from '../src/services/teams.js';
import {
  addMember,
  createOrg,
  createUser,
  refresh,
  setupCore,
  uniq,
  userActor,
} from './support/harness.js';

const env = setupCore();
const { deps } = env;

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toSatisfy(
    (err: unknown) => err instanceof AppError && err.code === code,
  );
}

describe('organizations and membership', () => {
  it('invitations: one pending per email, accepted once, roles applied', async () => {
    const org = await createOrg(deps);
    const email = `${uniq('inv')}@example.test`;
    const first = await invitations.createInvitations(deps, org.ownerCtx, {
      emails: [email, email.toUpperCase()],
      role: 'MEMBER',
      teamIds: [org.generalTeamId],
    });
    expect(first.created).toHaveLength(1);
    const again = await invitations.createInvitations(deps, org.ownerCtx, {
      emails: [email],
      role: 'MEMBER',
      teamIds: [],
    });
    expect(again.created).toHaveLength(0);
    expect(again.skipped[0]?.email).toBe(email);
    const mail = [...env.emails.sent].reverse().find((m) => m.to === email);
    const token = decodeURIComponent(/\/invite\/([A-Za-z0-9_%-]+)/.exec(mail!.text)![1]!);
    const user = await createUser(deps, { email });
    const joined = await invitations.acceptInvitation(deps, token, userActor(user.id));
    expect(joined.orgId).toBe(org.id);
    const membership = await deps.db.membership.findUniqueOrThrow({
      where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
    });
    expect(membership.role).toBe('MEMBER');
    expect(
      await deps.db.teamMembership.count({ where: { teamId: org.generalTeamId, userId: user.id } }),
    ).toBe(1);
    await expectCode(invitations.acceptInvitation(deps, token, userActor(user.id)), 'GONE');
  });

  it('role changes: admins cannot grant ownership or edit the owner; members cannot change roles', async () => {
    const org = await createOrg(deps);
    const admin = await addMember(deps, org, 'ADMIN');
    const member = await addMember(deps, org, 'MEMBER');
    await expectCode(orgs.updateMemberRole(deps, admin.ctx, org.owner.id, 'MEMBER'), 'FORBIDDEN');
    await expectCode(orgs.updateMemberRole(deps, member.ctx, admin.user.id, 'VIEWER'), 'FORBIDDEN');
    const changed = await orgs.updateMemberRole(deps, admin.ctx, member.user.id, 'VIEWER');
    expect(changed.role).toBe('VIEWER');
    expect(
      env.realtime.controls.some(
        (c) =>
          c.type === 'authz.changed' && c.userIds !== 'all' && c.userIds.includes(member.user.id),
      ),
    ).toBe(true);
  });

  it('transfers ownership atomically: exactly one owner, even under concurrent transfers', async () => {
    const org = await createOrg(deps);
    const a = await addMember(deps, org, 'ADMIN');
    const b = await addMember(deps, org, 'ADMIN');
    const results = await Promise.allSettled([
      orgs.transferOwnership(deps, org.ownerCtx, { userId: a.user.id, confirmSlug: org.slug }),
      orgs.transferOwnership(deps, org.ownerCtx, { userId: b.user.id, confirmSlug: org.slug }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const owners = await deps.db.membership.findMany({
      where: { organizationId: org.id, role: 'OWNER' },
    });
    expect(owners).toHaveLength(1);
    expect([a.user.id, b.user.id]).toContain(owners[0]?.userId);
    await expectCode(
      orgs.transferOwnership(deps, await refresh(deps, org.ownerCtx), {
        userId: a.user.id,
        confirmSlug: 'wrong',
      }),
      'VALIDATION_FAILED',
    );
  });

  it('removing a member revokes their access everywhere in the organization', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    await orgs.removeMember(deps, org.ownerCtx, member.user.id);
    expect(
      await deps.db.teamMembership.count({
        where: { userId: member.user.id, organizationId: org.id },
      }),
    ).toBe(0);
    expect(
      await deps.db.channelMember.count({
        where: { userId: member.user.id, organizationId: org.id },
      }),
    ).toBe(0);
    await expect(refresh(deps, member.ctx)).rejects.toThrow(/not a member/);
  });
});

describe('issues', () => {
  it('allocates unique, gapless identifiers under concurrent creation', async () => {
    const org = await createOrg(deps);
    const created = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        issues.createIssue(deps, org.ownerCtx, {
          teamId: org.generalTeamId,
          title: `Issue ${i}`,
          priority: 0,
          labelIds: [],
        }),
      ),
    );
    const numbers = created.map((c) => c.number).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(new Set(created.map((c) => c.identifier)).size).toBe(20);
  });

  it('client mutation ids make issue creation idempotent', async () => {
    const org = await createOrg(deps);
    const input = {
      teamId: org.generalTeamId,
      title: 'Once',
      priority: 0,
      labelIds: [] as string[],
      clientMutationId: `cm-${uniq()}`,
    };
    const [a, b] = await Promise.all([
      issues.createIssue(deps, org.ownerCtx, input),
      issues.createIssue(deps, org.ownerCtx, input),
    ]);
    expect(a.id).toBe(b.id);
  });

  it('optimistic concurrency: stale expectedVersion conflicts, unpinned edits merge', async () => {
    const org = await createOrg(deps);
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'v0',
      priority: 0,
      labelIds: [],
    });
    const updated = await issues.updateIssue(deps, org.ownerCtx, issue.id, {
      title: 'v1',
      expectedVersion: issue.version,
    });
    await expectCode(
      issues.updateIssue(deps, org.ownerCtx, issue.id, {
        title: 'stale',
        expectedVersion: issue.version,
      }),
      'VERSION_CONFLICT',
    );
    // Concurrent unpinned edits to different fields both apply.
    await Promise.all([
      issues.updateIssue(deps, org.ownerCtx, issue.id, { priority: 2 }),
      issues.updateIssue(deps, org.ownerCtx, issue.id, { estimate: 3 }),
    ]);
    const final = await issueQueries.getIssueDetail(deps, org.ownerCtx, issue.id);
    expect(final).toMatchObject({ title: 'v1', priority: 2, estimate: 3 });
    expect(final.version).toBeGreaterThan(updated.version);
  });

  it('moving an issue keeps its old identifier resolvable', async () => {
    const org = await createOrg(deps);
    const team = await teams.createTeam(deps, org.ownerCtx, {
      name: 'Platform',
      key: 'PLT',
      visibility: 'PUBLIC',
    });
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Move me',
      priority: 0,
      labelIds: [],
    });
    const moved = await issues.moveIssue(deps, org.ownerCtx, issue.identifier, { teamId: team.id });
    expect(moved.identifier.startsWith('PLT-')).toBe(true);
    const viaOld = await issueQueries.getIssueDetail(deps, org.ownerCtx, issue.identifier);
    expect(viaOld.id).toBe(issue.id);
  });

  it('rejects blocking cycles and self relations', async () => {
    const org = await createOrg(deps);
    const mk = (title: string) =>
      issues.createIssue(deps, org.ownerCtx, {
        teamId: org.generalTeamId,
        title,
        priority: 0,
        labelIds: [],
      });
    const [a, b, c] = [await mk('a'), await mk('b'), await mk('c')];
    await relations.createRelation(deps, org.ownerCtx, a.id, {
      type: 'BLOCKS',
      relatedIssueId: b.id,
    });
    await relations.createRelation(deps, org.ownerCtx, b.id, {
      type: 'BLOCKS',
      relatedIssueId: c.id,
    });
    await expectCode(
      relations.createRelation(deps, org.ownerCtx, c.id, { type: 'BLOCKS', relatedIssueId: a.id }),
      'VALIDATION_FAILED',
    );
    await expectCode(
      relations.createRelation(deps, org.ownerCtx, a.id, { type: 'RELATES', relatedIssueId: a.id }),
      'VALIDATION_FAILED',
    );
  });

  it('private teams: issues are invisible to non-members, including in lists and by identifier', async () => {
    const org = await createOrg(deps);
    const outsider = await addMember(deps, org, 'MEMBER');
    const team = await teams.createTeam(deps, org.ownerCtx, {
      name: 'Secret',
      key: 'SEC',
      visibility: 'PRIVATE',
    });
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: team.id,
      title: 'Classified',
      priority: 0,
      labelIds: [],
    });
    await expectCode(
      issueQueries.getIssueDetail(deps, outsider.ctx, issue.identifier),
      'NOT_FOUND',
    );
    await expectCode(issueQueries.getIssueDetail(deps, outsider.ctx, issue.id), 'NOT_FOUND');
    await expectCode(
      issues.updateIssue(deps, outsider.ctx, issue.id, { title: 'pwned' }),
      'NOT_FOUND',
    );
    const list = await issueQueries.listIssues(deps, outsider.ctx, {
      filter: {},
      sort: 'createdAt',
      dir: 'desc',
      limit: 100,
    });
    expect(list.data.map((i) => i.id)).not.toContain(issue.id);
  });
});

describe('issue description autosave', () => {
  it('re-saving an identical description is not a change (no version bump, no activity)', async () => {
    const org = await createOrg(deps);
    const description = {
      type: 'doc' as const,
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Same text' }] }],
    };
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Autosave',
      priority: 0,
      labelIds: [],
      description,
    });
    const activityBefore = await deps.db.activity.count({ where: { entityId: issue.id } });
    const again = await issues.updateIssue(deps, org.ownerCtx, issue.id, { description });
    expect(again.version).toBe(issue.version);
    expect(await deps.db.activity.count({ where: { entityId: issue.id } })).toBe(activityBefore);
    const changed = await issues.updateIssue(deps, org.ownerCtx, issue.id, {
      description: {
        ...description,
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'New text' }] }],
      },
    });
    expect(changed.version).toBeGreaterThan(issue.version);
  });
});

describe('documents', () => {
  it('lists pages in tree order by default and most recently edited first on request', async () => {
    const org = await createOrg(deps);
    const ctx = org.ownerCtx;
    const created = [];
    for (const title of ['A', 'B', 'C'])
      created.push(await docs.createDocument(deps, ctx, { spaceId: org.spaceId, title }));
    // Explicit timestamps: consecutive writes can share a millisecond.
    const t0 = Date.parse('2026-01-01T00:00:00Z');
    for (const [doc, minutes] of [
      [created[0], 3],
      [created[1], 1],
      [created[2], 2],
    ] as const) {
      await deps.db.document.update({
        where: { id: doc!.id },
        data: { updatedAt: new Date(t0 + minutes * 60_000) },
      });
    }
    const titles = (rows: { title: string }[]) =>
      rows.map((r) => r.title).filter((t) => ['A', 'B', 'C'].includes(t));
    const base = { spaceId: org.spaceId, archived: false, limit: 500 };
    expect(titles(await docs.listDocuments(deps, ctx, { ...base, parentId: 'root' }))).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(titles(await docs.listDocuments(deps, ctx, { ...base, sort: 'updated' }))).toEqual([
      'A',
      'C',
      'B',
    ]);
  });
});

describe('tenant isolation', () => {
  it('ids from another organization are indistinguishable from missing ones', async () => {
    const victim = await createOrg(deps);
    const attacker = await createOrg(deps);
    const issue = await issues.createIssue(deps, victim.ownerCtx, {
      teamId: victim.generalTeamId,
      title: 'Theirs',
      priority: 0,
      labelIds: [],
    });
    const project = await projects.createProject(deps, victim.ownerCtx, {
      name: 'Their project',
      status: 'PLANNED',
      teamIds: [victim.generalTeamId],
      memberIds: [],
    });
    const channel = await chat.createChannel(deps, victim.ownerCtx, {
      name: uniq('v'),
      type: 'PUBLIC',
      memberIds: [],
    });
    const doc = await docs.createDocument(deps, victim.ownerCtx, {
      spaceId: victim.spaceId,
      title: 'Their doc',
    });
    const a = attacker.ownerCtx;
    await expectCode(issueQueries.getIssueDetail(deps, a, issue.id), 'NOT_FOUND');
    await expectCode(issues.updateIssue(deps, a, issue.id, { title: 'x' }), 'NOT_FOUND');
    await expectCode(projects.getProject(deps, a, project.id), 'NOT_FOUND');
    await expectCode(chat.getChannel(deps, a, channel.id), 'NOT_FOUND');
    await expectCode(
      chat.sendMessage(deps, a, channel.id, { body: 'x', clientMessageId: `t-${uniq()}` }),
      'NOT_FOUND',
    );
    await expectCode(docs.getDocument(deps, a, doc.id), 'NOT_FOUND');
    // Cross-tenant references inside otherwise valid input are rejected too.
    await expectCode(
      issues.createIssue(deps, a, {
        teamId: victim.generalTeamId,
        title: 'x',
        priority: 0,
        labelIds: [],
      }),
      'NOT_FOUND',
    );
    await expect(
      issues.createIssue(deps, a, {
        teamId: attacker.generalTeamId,
        title: 'x',
        priority: 0,
        labelIds: [],
        projectId: project.id,
      }),
    ).rejects.toBeInstanceOf(AppError);
  });
});
