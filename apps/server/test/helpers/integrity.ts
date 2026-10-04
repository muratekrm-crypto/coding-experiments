import { sql } from 'drizzle-orm';
import type { Executor } from '@nexus/db';

/**
 * Database-wide integrity audit used after fuzzing, the security scanners and on seeded data.
 * Returns one human-readable line per violated invariant (empty = consistent).
 *
 * 1. Tenant consistency of every single-column foreign key between two tenant tables: a child row
 *    must belong to the same organization as the row it references (a mismatch means an id from
 *    another organization was accepted somewhere).
 * 2. Domain invariants that the schema cannot express with constraints.
 */
export async function findIntegrityViolations(
  db: Executor,
  options: { orgIds?: readonly string[] } = {},
): Promise<string[]> {
  const violations: string[] = [];
  /** Restrict checks to the given organizations (tests share a database with other suites). */
  const orgArray = options.orgIds
    ? sql`ARRAY[${sql.join(
        options.orgIds.map((id) => sql`${id}`),
        sql`, `,
      )}]::uuid[]`
    : null;
  const scoped = (alias: string) =>
    orgArray ? sql` AND ${sql.raw(alias)}.organization_id = ANY(${orgArray})` : sql``;
  const count = async (label: string, query: ReturnType<typeof sql>) => {
    const res = await db.execute(query);
    const n = Number((res.rows[0] as { n: string | number } | undefined)?.n ?? 0);
    if (n > 0) violations.push(`${label}: ${n}`);
  };

  const fks = await db.execute(sql`
    SELECT c.conrelid::regclass::text AS child, c.confrelid::regclass::text AS parent,
           a.attname AS col, af.attname AS pcol
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      JOIN pg_attribute af ON af.attrelid = c.confrelid AND af.attnum = c.confkey[1]
     WHERE c.contype = 'f' AND array_length(c.conkey, 1) = 1
       AND a.attname <> 'organization_id'
       AND c.connamespace = 'public'::regnamespace
       AND EXISTS (SELECT 1 FROM pg_attribute x WHERE x.attrelid = c.conrelid
                   AND x.attname = 'organization_id' AND NOT x.attisdropped)
       AND EXISTS (SELECT 1 FROM pg_attribute x WHERE x.attrelid = c.confrelid
                   AND x.attname = 'organization_id' AND NOT x.attisdropped)
     ORDER BY 1, 3`);
  for (const fk of fks.rows as Array<{
    child: string;
    parent: string;
    col: string;
    pcol: string;
  }>) {
    await count(
      `cross-tenant reference ${fk.child}.${fk.col} -> ${fk.parent}.${fk.pcol}`,
      sql`SELECT count(*) AS n FROM ${sql.identifier(fk.child)} ch
            JOIN ${sql.identifier(fk.parent)} p ON p.${sql.identifier(fk.pcol)} = ch.${sql.identifier(fk.col)}
           WHERE ch.organization_id <> p.organization_id${scoped('ch')}`,
    );
  }

  // Issues
  await count(
    'issue state belongs to another team',
    sql`SELECT count(*) AS n FROM issues i JOIN workflow_states s ON s.id = i.state_id
         WHERE s.team_id <> i.team_id${scoped('i')}`,
  );
  await count(
    "issue milestone outside the issue's project",
    sql`SELECT count(*) AS n FROM issues i JOIN milestones m ON m.id = i.milestone_id
         WHERE i.project_id IS DISTINCT FROM m.project_id${scoped('i')}`,
  );
  await count(
    'team label applied to an issue of another team',
    sql`SELECT count(*) AS n FROM issue_labels il JOIN labels l ON l.id = il.label_id
          JOIN issues i ON i.id = il.issue_id
         WHERE l.team_id IS NOT NULL AND l.team_id <> i.team_id${scoped('i')}`,
  );
  await count(
    'issue created after its team was archived',
    sql`SELECT count(*) AS n FROM issues i JOIN teams t ON t.id = i.team_id
         WHERE t.archived_at IS NOT NULL AND i.created_at > t.archived_at${scoped('i')}`,
  );
  await count(
    'issue number above its team counter',
    sql`SELECT count(*) AS n FROM issues i JOIN teams t ON t.id = i.team_id
         WHERE i.number > t.issue_counter${scoped('i')}`,
  );
  await count(
    'issue is its own ancestor',
    sql`WITH RECURSIVE up(id, ancestor, depth) AS (
          SELECT id, parent_id, 1 FROM issues i WHERE parent_id IS NOT NULL${scoped('i')}
          UNION ALL
          SELECT up.id, i.parent_id, up.depth + 1 FROM up JOIN issues i ON i.id = up.ancestor
           WHERE i.parent_id IS NOT NULL AND up.depth < 100)
        SELECT count(*) AS n FROM up WHERE ancestor = id`,
  );

  // Documents and chat
  await count(
    'page parent in another space',
    sql`SELECT count(*) AS n FROM documents d JOIN documents p ON p.id = d.parent_id
         WHERE p.space_id <> d.space_id${scoped('d')}`,
  );
  await count(
    'page is its own ancestor',
    sql`WITH RECURSIVE up(id, ancestor, depth) AS (
          SELECT id, parent_id, 1 FROM documents d WHERE parent_id IS NOT NULL${scoped('d')}
          UNION ALL
          SELECT up.id, d.parent_id, up.depth + 1 FROM up JOIN documents d ON d.id = up.ancestor
           WHERE d.parent_id IS NOT NULL AND up.depth < 1000)
        SELECT count(*) AS n FROM up WHERE ancestor = id`,
  );
  await count(
    'thread reply in another channel than its root',
    sql`SELECT count(*) AS n FROM messages m JOIN messages r ON r.id = m.thread_root_id
         WHERE r.channel_id <> m.channel_id${scoped('m')}`,
  );

  // Memberships: scoped memberships imply organization membership. Direct-message rows of a
  // departed member are kept on purpose (the other participants' history stays intact).
  const notOrgMember = sql`NOT EXISTS (SELECT 1 FROM memberships m
                              WHERE m.user_id = x.user_id AND m.organization_id = x.organization_id)`;
  for (const table of ['team_members', 'space_members', 'project_members']) {
    await count(
      `${table} row for someone who is not a member of the organization`,
      sql`SELECT count(*) AS n FROM ${sql.identifier(table)} x WHERE ${notOrgMember}${scoped('x')}`,
    );
  }
  await count(
    'channel_members row (outside direct messages) for someone who is not a member of the organization',
    sql`SELECT count(*) AS n FROM channel_members x JOIN channels c ON c.id = x.channel_id
         WHERE c.type NOT IN ('dm', 'group_dm') AND ${notOrgMember}${scoped('x')}`,
  );
  await count(
    'project lead who is not a member of the project',
    sql`SELECT count(*) AS n FROM projects x
         WHERE x.lead_id IS NOT NULL${scoped('x')}
           AND NOT EXISTS (SELECT 1 FROM project_members pm
                            WHERE pm.project_id = x.id AND pm.user_id = x.lead_id)`,
  );
  await count(
    'organization without an owner',
    sql`SELECT count(*) AS n FROM organizations o
         WHERE o.deleted_at IS NULL${orgArray ? sql` AND o.id = ANY(${orgArray})` : sql``}
           AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.organization_id = o.id AND m.role = 'owner')`,
  );
  return violations;
}
