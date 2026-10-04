import { and, eq, inArray } from 'drizzle-orm';
import { formatIssueIdentifier } from '@nexus/shared';
import type { automationsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';

type Automation = automationsContract.Automation;
type AutomationRun = automationsContract.AutomationRun;

export type AutomationRow = typeof schema.automations.$inferSelect;
export type AutomationRunRow = typeof schema.automationRuns.$inferSelect;

type UserRef = { id: string; name: string; avatarUrl: string | null };

async function userSummaries(
  db: Executor,
  ids: Array<string | null>,
): Promise<Map<string, UserRef>> {
  const unique = [...new Set(ids.filter((x): x is string => x !== null))];
  if (unique.length === 0) return new Map();
  const rows = await db
    .select({ id: schema.users.id, name: schema.users.name, avatarUrl: schema.users.avatarUrl })
    .from(schema.users)
    .where(inArray(schema.users.id, unique));
  return new Map(rows.map((r) => [r.id, r]));
}

function automationDto(row: AutomationRow, users: Map<string, UserRef>): Automation {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    enabled: row.enabled,
    teamId: row.teamId,
    rule: row.rule,
    createdBy: (row.createdById && users.get(row.createdById)) || null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lastRunAt: row.lastRunAt?.toISOString() ?? null,
    runCount: row.runCount,
    failureCount: row.failureCount,
    consecutiveFailures: row.consecutiveFailures,
    disabledReason: row.disabledReason,
    version: row.version,
  };
}

export async function toAutomationDtos(db: Executor, rows: AutomationRow[]): Promise<Automation[]> {
  const users = await userSummaries(
    db,
    rows.map((r) => r.createdById),
  );
  return rows.map((r) => automationDto(r, users));
}

export async function toAutomationDto(db: Executor, row: AutomationRow): Promise<Automation> {
  return (await toAutomationDtos(db, [row]))[0]!;
}

/**
 * Run DTOs. The acted-on issue is resolved at read time (it may have been renamed or deleted)
 * and only shown when its team is readable by the viewer: an org-wide rule's history must not
 * reveal issues of private teams.
 */
export async function toRunDtos(
  db: Executor,
  orgId: string,
  rows: AutomationRunRow[],
  readableTeamIds: ReadonlySet<string>,
): Promise<AutomationRun[]> {
  const issueIds = [...new Set(rows.map((r) => r.entityId).filter((x): x is string => !!x))];
  const issues = issueIds.length
    ? await db
        .select({
          id: schema.issues.id,
          number: schema.issues.number,
          title: schema.issues.title,
          teamId: schema.issues.teamId,
          teamKey: schema.teams.key,
        })
        .from(schema.issues)
        .innerJoin(schema.teams, eq(schema.teams.id, schema.issues.teamId))
        .where(and(eq(schema.issues.organizationId, orgId), inArray(schema.issues.id, issueIds)))
    : [];
  const byId = new Map(issues.map((i) => [i.id, i]));
  return rows.map((r) => {
    const issue = r.entityId ? byId.get(r.entityId) : undefined;
    const visible = !issue || readableTeamIds.has(issue.teamId);
    return {
      id: r.id,
      automationId: r.automationId,
      eventId: r.eventId,
      eventType: r.eventType,
      issue:
        issue && visible
          ? {
              id: issue.id,
              identifier: formatIssueIdentifier(issue.teamKey, issue.number),
              title: issue.title,
            }
          : null,
      entityId: visible ? r.entityId : null,
      status: r.status,
      reason: r.reason,
      depth: r.depth,
      actions: r.actionsResult,
      error: r.error,
      createdAt: r.createdAt.toISOString(),
    };
  });
}
