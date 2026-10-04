import { and, asc, count, eq } from 'drizzle-orm';
import { expect } from 'vitest';
import { automationsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { processJob } from '../../src/jobs/process';
import { apiClient, type TestApp, type TestUser } from '../helpers/app';
import type { OrgFixture } from '../helpers/fixtures';

/** Helpers for the automation suites (API wrappers + inline outbox draining). */

export const automationsUrl = (orgId: string) => `/api/v1/orgs/${orgId}/automations`;

export async function createAutomation(
  t: TestApp,
  f: Pick<OrgFixture, 'orgId' | 'admin'>,
  body: Record<string, unknown>,
  as: TestUser = f.admin,
): Promise<automationsContract.Automation> {
  const res = await apiClient(t.app)
    .as(as)
    .post(automationsUrl(f.orgId), {
      name: 'Rule',
      ...body,
    });
  if (res.statusCode !== 201) throw new Error(`create failed: ${res.statusCode} ${res.body}`);
  return automationsContract.automationSchema.parse(res.json().data);
}

/**
 * Run the automations consumer inline (the same `processJob` path as the BullMQ worker) for
 * every outbox event of the organization it has not seen yet, until no new events appear —
 * i.e. follow automation chains to quiescence. Returns the number of events processed.
 */
export function outboxDrainer(t: TestApp) {
  const seen = new Set<string>();
  return async function drain(orgId: string, maxRounds = 20): Promise<number> {
    let processed = 0;
    for (let round = 0; round < maxRounds; round++) {
      const events = await t.ctx.db
        .select({ id: schema.outboxEvents.id })
        .from(schema.outboxEvents)
        .where(eq(schema.outboxEvents.organizationId, orgId))
        .orderBy(asc(schema.outboxEvents.id));
      const fresh = events.filter((e) => !seen.has(e.id));
      if (fresh.length === 0) return processed;
      for (const e of fresh) {
        seen.add(e.id);
        await processJob(t.ctx, 'automations:event', { eventId: e.id });
        processed += 1;
      }
    }
    throw new Error('outbox did not quiesce');
  };
}

export async function runsOf(t: TestApp, automationId: string) {
  return t.ctx.db
    .select()
    .from(schema.automationRuns)
    .where(eq(schema.automationRuns.automationId, automationId))
    .orderBy(asc(schema.automationRuns.id));
}

export async function automationRow(t: TestApp, id: string) {
  const [row] = await t.ctx.db
    .select()
    .from(schema.automations)
    .where(eq(schema.automations.id, id));
  return row!;
}

export async function issueRow(t: TestApp, id: string) {
  const [row] = await t.ctx.db.select().from(schema.issues).where(eq(schema.issues.id, id));
  return row!;
}

export async function issueLabels(t: TestApp, issueId: string): Promise<string[]> {
  const rows = await t.ctx.db
    .select({ id: schema.issueLabels.labelId })
    .from(schema.issueLabels)
    .where(eq(schema.issueLabels.issueId, issueId));
  return rows.map((r) => r.id).sort();
}

export async function automationNotifications(t: TestApp, userId: string, issueId: string) {
  return t.ctx.db
    .select()
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.userId, userId),
        eq(schema.notifications.type, 'automation'),
        eq(schema.notifications.entityId, issueId),
      ),
    );
}

/** Row counts of the tables a run (or dry run) may write to, for "no side effects" checks. */
export async function sideEffectCounts(t: TestApp, orgId: string) {
  const tables = {
    outbox: schema.outboxEvents,
    activities: schema.activities,
    notifications: schema.notifications,
    comments: schema.comments,
    runs: schema.automationRuns,
    audit: schema.auditLogs,
    emails: schema.emailOutbox,
  } as const;
  const out: Record<string, number> = {};
  for (const [name, table] of Object.entries(tables)) {
    const [row] = await t.ctx.db
      .select({ n: count() })
      .from(table)
      .where(eq(table.organizationId, orgId));
    out[name] = Number(row?.n ?? 0);
  }
  return out;
}

export function expectStatus(res: { statusCode: number; body: string }, status: number) {
  expect(res.statusCode, res.body).toBe(status);
}
