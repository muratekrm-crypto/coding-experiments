import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, isUniqueViolation, classifyDbError, type DbHandle } from '../src/index.js';
import { uuidv7 } from '../src/uuid.js';

/**
 * Database-level invariants. These guard the parts of the schema Prisma cannot express
 * (hand-edited migrations): if a future migration loses one of them, CI fails here.
 */
let db: DbHandle;

beforeAll(() => {
  db = createDb({ url: process.env['DATABASE_URL'] as string, poolMax: 3 });
});
afterAll(async () => {
  await db.close();
});

async function makeOrg(suffix = uuidv7().slice(-12)) {
  const p = db.prisma;
  const owner = await p.user.create({
    data: { email: `owner-${suffix}@test.local`, name: 'Owner' },
  });
  const org = await p.organization.create({
    data: { name: `Org ${suffix}`, slug: `org-${suffix}` },
  });
  await p.membership.create({ data: { organizationId: org.id, userId: owner.id, role: 'OWNER' } });
  const workflow = await p.workflow.create({ data: { organizationId: org.id, name: 'wf' } });
  const state = await p.workflowState.create({
    data: {
      organizationId: org.id,
      workflowId: workflow.id,
      name: 'Todo',
      type: 'UNSTARTED',
      color: '#000000',
      position: 0,
      isDefault: true,
    },
  });
  const team = await p.team.create({
    data: { organizationId: org.id, name: 'Eng', key: 'ENG', workflowId: workflow.id },
  });
  return { org, owner, workflow, state, team };
}

describe('schema invariants (catalog)', () => {
  it('every multi-column ON DELETE SET NULL foreign key nulls only the referencing id', async () => {
    const rows = await db.prisma.$queryRaw<
      { conname: string; cols: number; setcols: number | null }[]
    >`
      SELECT conname, array_length(conkey, 1) AS cols, array_length(confdelsetcols, 1) AS setcols
        FROM pg_constraint
       WHERE contype = 'f' AND confdeltype = 'n' AND array_length(conkey, 1) > 1`;
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.setcols, r.conname).toBe(1);
  });

  it('every tenant-to-tenant foreign key includes organization_id', async () => {
    // Any FK from a table with organization_id to another table with organization_id
    // (other than organizations itself) must be composite, so cross-tenant references are impossible.
    const rows = await db.prisma.$queryRaw<
      { conname: string; src: string; dst: string; cols: string[] }[]
    >`
      SELECT c.conname, src.relname AS src, dst.relname AS dst,
             ARRAY(SELECT attname FROM pg_attribute a WHERE a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey))::text[] AS cols
        FROM pg_constraint c
        JOIN pg_class src ON src.oid = c.conrelid
        JOIN pg_class dst ON dst.oid = c.confrelid
       WHERE c.contype = 'f'
         AND dst.relname <> 'organizations'
         AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.conrelid AND a.attname = 'organization_id')
         AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.confrelid AND a.attname = 'organization_id')`;
    expect(rows.length).toBeGreaterThan(30);
    for (const r of rows)
      expect(r.cols, `${r.conname} (${r.src} -> ${r.dst})`).toContain('organization_id');
  });

  it('fractional sort keys use byte-order collation', async () => {
    const rows = await db.prisma.$queryRaw<
      { table_name: string; column_name: string; collation_name: string | null }[]
    >`
      SELECT table_name, column_name, collation_name FROM information_schema.columns
       WHERE table_schema = 'public' AND column_name IN ('sort_order', 'position') AND data_type = 'character varying'`;
    expect(rows.length).toBe(9);
    for (const r of rows) expect(r.collation_name, `${r.table_name}.${r.column_name}`).toBe('C');
  });
});

describe('schema invariants (behaviour)', () => {
  it('rejects cross-tenant references at the database level', async () => {
    const a = await makeOrg();
    const b = await makeOrg();
    await expect(
      db.prisma.issue.create({
        data: {
          organizationId: b.org.id,
          teamId: a.team.id,
          number: 1,
          title: 'x',
          stateId: a.state.id,
          sortOrder: 'a0',
        },
      }),
    ).rejects.toSatisfy((e: unknown) => classifyDbError(e).kind === 'foreign_key_violation');
  });

  it('allows exactly one owner per organization', async () => {
    const { org } = await makeOrg();
    const other = await db.prisma.user.create({
      data: { email: `second-${uuidv7()}@test.local`, name: 'Second' },
    });
    await expect(
      db.prisma.membership.create({
        data: { organizationId: org.id, userId: other.id, role: 'OWNER' },
      }),
    ).rejects.toSatisfy((e: unknown) => isUniqueViolation(e, 'memberships_one_owner_per_org'));
  });

  it('allows at most one pending invitation per email, but many historical ones', async () => {
    const { org } = await makeOrg();
    const base = {
      organizationId: org.id,
      email: 'dup@test.local',
      role: 'MEMBER' as const,
      expiresAt: new Date(Date.now() + 86_400_000),
    };
    await db.prisma.invitation.create({ data: { ...base, tokenHash: 'a'.repeat(64) } });
    await expect(
      db.prisma.invitation.create({ data: { ...base, tokenHash: 'b'.repeat(64) } }),
    ).rejects.toSatisfy((e: unknown) => isUniqueViolation(e, 'invitations_one_pending_per_email'));
    await db.prisma.invitation.create({
      data: { ...base, tokenHash: 'c'.repeat(64), status: 'REVOKED' },
    });
  });

  it('deleting a project nulls issue.project_id but keeps organization_id', async () => {
    const { org, team, state } = await makeOrg();
    const project = await db.prisma.project.create({ data: { organizationId: org.id, name: 'P' } });
    const issue = await db.prisma.issue.create({
      data: {
        organizationId: org.id,
        teamId: team.id,
        number: 1,
        title: 'x',
        stateId: state.id,
        sortOrder: 'a0',
        projectId: project.id,
      },
    });
    await db.prisma.project.delete({ where: { id: project.id } });
    const after = await db.prisma.issue.findUniqueOrThrow({ where: { id: issue.id } });
    expect(after.projectId).toBeNull();
    expect(after.organizationId).toBe(org.id);
  });

  it('removing a member unassigns their issues and removes their team memberships', async () => {
    const { org, team, state } = await makeOrg();
    const u = await db.prisma.user.create({
      data: { email: `m-${uuidv7()}@test.local`, name: 'M' },
    });
    await db.prisma.membership.create({
      data: { organizationId: org.id, userId: u.id, role: 'MEMBER' },
    });
    await db.prisma.teamMembership.create({
      data: { organizationId: org.id, teamId: team.id, userId: u.id },
    });
    const issue = await db.prisma.issue.create({
      data: {
        organizationId: org.id,
        teamId: team.id,
        number: 1,
        title: 'x',
        stateId: state.id,
        sortOrder: 'a0',
        assigneeId: u.id,
      },
    });
    await db.prisma.membership.delete({
      where: { organizationId_userId: { organizationId: org.id, userId: u.id } },
    });
    expect(
      (await db.prisma.issue.findUniqueOrThrow({ where: { id: issue.id } })).assigneeId,
    ).toBeNull();
    expect(await db.prisma.teamMembership.count({ where: { userId: u.id } })).toBe(0);
  });

  it('rejects assigning an issue to someone outside the organization', async () => {
    const a = await makeOrg();
    const b = await makeOrg();
    await expect(
      db.prisma.issue.create({
        data: {
          organizationId: a.org.id,
          teamId: a.team.id,
          number: 1,
          title: 'x',
          stateId: a.state.id,
          sortOrder: 'a0',
          assigneeId: b.owner.id,
        },
      }),
    ).rejects.toSatisfy((e: unknown) => classifyDbError(e).kind === 'foreign_key_violation');
  });

  it('activity and audit history are append-only', async () => {
    const { org, owner } = await makeOrg();
    const act = await db.prisma.activity.create({
      data: {
        organizationId: org.id,
        entityType: 'issue',
        entityId: uuidv7(),
        actorType: 'USER',
        actorId: owner.id,
        action: 'issue.created',
      },
    });
    await expect(
      db.prisma.activity.update({ where: { id: act.id }, data: { action: 'tampered' } }),
    ).rejects.toThrow();
    const audit = await db.prisma.auditLog.create({
      data: { organizationId: org.id, actorType: 'USER', action: 'auth.login' },
    });
    await expect(
      db.prisma.auditLog.update({ where: { id: audit.id }, data: { action: 'x' } }),
    ).rejects.toThrow();
    // Deletion stays possible for retention jobs.
    await db.prisma.auditLog.delete({ where: { id: audit.id } });
  });

  it('enforces CHECK constraints (priority range, exactly-one comment parent, self-relations)', async () => {
    const { org, team, state, owner } = await makeOrg();
    await expect(
      db.prisma.issue.create({
        data: {
          organizationId: org.id,
          teamId: team.id,
          number: 1,
          title: 'x',
          stateId: state.id,
          sortOrder: 'a0',
          priority: 9,
        },
      }),
    ).rejects.toSatisfy((e: unknown) => classifyDbError(e).kind === 'check_violation');
    await expect(
      db.prisma.comment.create({ data: { organizationId: org.id, authorId: owner.id } }),
    ).rejects.toSatisfy((e: unknown) => classifyDbError(e).kind === 'check_violation');
    const issue = await db.prisma.issue.create({
      data: {
        organizationId: org.id,
        teamId: team.id,
        number: 2,
        title: 'y',
        stateId: state.id,
        sortOrder: 'a1',
      },
    });
    await expect(
      db.prisma.issueRelation.create({
        data: {
          organizationId: org.id,
          type: 'BLOCKS',
          issueId: issue.id,
          relatedIssueId: issue.id,
        },
      }),
    ).rejects.toSatisfy((e: unknown) => classifyDbError(e).kind === 'check_violation');
  });

  it('deleting an organization cascades to all tenant data (no orphans)', async () => {
    const { org, team, state, owner } = await makeOrg();
    const issue = await db.prisma.issue.create({
      data: {
        organizationId: org.id,
        teamId: team.id,
        number: 1,
        title: 'x',
        stateId: state.id,
        sortOrder: 'a0',
      },
    });
    await db.prisma.comment.create({
      data: { organizationId: org.id, issueId: issue.id, authorId: owner.id, bodyText: 'hi' },
    });
    await db.prisma.organization.delete({ where: { id: org.id } });
    const leftovers = await db.prisma.$queryRaw<{ table_name: string; n: bigint }[]>`
      SELECT 'issues' AS table_name, count(*) AS n FROM issues WHERE organization_id = ${org.id}::uuid
      UNION ALL SELECT 'comments', count(*) FROM comments WHERE organization_id = ${org.id}::uuid
      UNION ALL SELECT 'teams', count(*) FROM teams WHERE organization_id = ${org.id}::uuid
      UNION ALL SELECT 'workflow_states', count(*) FROM workflow_states WHERE organization_id = ${org.id}::uuid
      UNION ALL SELECT 'memberships', count(*) FROM memberships WHERE organization_id = ${org.id}::uuid`;
    for (const row of leftovers) expect(Number(row.n), row.table_name).toBe(0);
    // Users are global and survive.
    expect(await db.prisma.user.count({ where: { id: owner.id } })).toBe(1);
  });

  it('search vectors are maintained by trigger and accent-insensitive', async () => {
    const { org, team, state } = await makeOrg();
    await db.prisma.issue.create({
      data: {
        organizationId: org.id,
        teamId: team.id,
        number: 1,
        title: 'Çözüm önerisi için şema',
        stateId: state.id,
        sortOrder: 'a0',
      },
    });
    await db.prisma.$queryRaw`SELECT nexus_search_reindex(${org.id}::uuid)`;
    const hits = await db.prisma.$queryRaw<{ title: string }[]>`
      SELECT title FROM search_documents
       WHERE organization_id = ${org.id}::uuid AND tsv @@ to_tsquery('simple', nexus_unaccent('cozum:*'))`;
    expect(hits.map((h) => h.title)).toEqual(['ENG-1 Çözüm önerisi için şema']);
    const fuzzy = await db.prisma.$queryRaw<{ title: string }[]>`
      SELECT title FROM search_documents WHERE organization_id = ${org.id}::uuid AND search_title % 'cozum onerisi'`;
    expect(fuzzy.length).toBe(1);
  });
});
