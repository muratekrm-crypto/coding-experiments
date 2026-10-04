import type { Db } from '../client.js';
import type { Dataset } from './generate.js';

/** Max bind parameters per statement is 65535; stay well below it. */
const MAX_PARAMS = 30_000;

function chunk<T>(rows: readonly T[], columns: number): T[][] {
  const size = Math.max(1, Math.floor(MAX_PARAMS / Math.max(1, columns)));
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

function width(rows: readonly object[]): number {
  return rows.reduce((max, r) => Math.max(max, Object.keys(r).length), 1);
}

async function insert<T extends object>(
  label: string,
  rows: readonly T[],
  create: (batch: T[]) => Promise<unknown>,
  log: (msg: string) => void,
): Promise<void> {
  if (rows.length === 0) return;
  const started = Date.now();
  for (const batch of chunk(rows, width(rows))) await create(batch);
  log(`  ${label.padEnd(22)} ${String(rows.length).padStart(7)} rows  ${Date.now() - started}ms`);
}

/**
 * Inserts a generated dataset in foreign-key order. Arrays inside the dataset are
 * already ordered so that self-referencing rows (sub-issues, replies, child pages)
 * follow their parents.
 */
export async function insertDataset(
  prisma: Db,
  ds: Dataset,
  log: (msg: string) => void = () => undefined,
): Promise<void> {
  await insert('users', ds.users, (data) => prisma.user.createMany({ data }), log);
  await insert(
    'organizations',
    ds.organizations,
    (data) => prisma.organization.createMany({ data }),
    log,
  );
  await insert(
    'memberships',
    ds.memberships,
    (data) => prisma.membership.createMany({ data }),
    log,
  );
  await insert('workflows', ds.workflows, (data) => prisma.workflow.createMany({ data }), log);
  await insert(
    'workflow_states',
    ds.workflowStates,
    (data) => prisma.workflowState.createMany({ data }),
    log,
  );
  await insert('teams', ds.teams, (data) => prisma.team.createMany({ data }), log);
  await insert(
    'team_memberships',
    ds.teamMemberships,
    (data) => prisma.teamMembership.createMany({ data }),
    log,
  );
  await insert('labels', ds.labels, (data) => prisma.label.createMany({ data }), log);
  await insert('projects', ds.projects, (data) => prisma.project.createMany({ data }), log);
  await insert(
    'project_teams',
    ds.projectTeams,
    (data) => prisma.projectTeam.createMany({ data }),
    log,
  );
  await insert(
    'project_members',
    ds.projectMembers,
    (data) => prisma.projectMember.createMany({ data }),
    log,
  );
  await insert('milestones', ds.milestones, (data) => prisma.milestone.createMany({ data }), log);
  await insert(
    'project_dependencies',
    ds.projectDependencies,
    (data) => prisma.projectDependency.createMany({ data }),
    log,
  );
  await insert(
    'project_updates',
    ds.projectUpdates,
    (data) => prisma.projectUpdate.createMany({ data }),
    log,
  );
  await insert('issues', ds.issues, (data) => prisma.issue.createMany({ data }), log);
  await insert(
    'issue_labels',
    ds.issueLabels,
    (data) => prisma.issueLabel.createMany({ data }),
    log,
  );
  await insert(
    'issue_relations',
    ds.issueRelations,
    (data) => prisma.issueRelation.createMany({ data }),
    log,
  );
  await insert(
    'issue_subscribers',
    ds.issueSubscribers,
    (data) => prisma.issueSubscriber.createMany({ data }),
    log,
  );
  await insert('comments', ds.comments, (data) => prisma.comment.createMany({ data }), log);
  await insert(
    'comment_reactions',
    ds.commentReactions,
    (data) => prisma.commentReaction.createMany({ data }),
    log,
  );
  await insert(
    'attachments',
    ds.attachments,
    (data) => prisma.attachment.createMany({ data }),
    log,
  );
  await insert('spaces', ds.spaces, (data) => prisma.space.createMany({ data }), log);
  await insert(
    'space_members',
    ds.spaceMembers,
    (data) => prisma.spaceMember.createMany({ data, skipDuplicates: true }),
    log,
  );
  await insert('documents', ds.documents, (data) => prisma.document.createMany({ data }), log);
  await insert(
    'document_versions',
    ds.documentVersions,
    (data) => prisma.documentVersion.createMany({ data }),
    log,
  );
  await insert('databases', ds.databases, (data) => prisma.database.createMany({ data }), log);
  await insert(
    'database_properties',
    ds.databaseProperties,
    (data) => prisma.databaseProperty.createMany({ data }),
    log,
  );
  await insert(
    'database_rows',
    ds.databaseRows,
    (data) => prisma.databaseRow.createMany({ data }),
    log,
  );
  await insert(
    'database_views',
    ds.databaseViews,
    (data) => prisma.databaseView.createMany({ data }),
    log,
  );
  await insert('channels', ds.channels, (data) => prisma.channel.createMany({ data }), log);
  await insert(
    'channel_members',
    ds.channelMembers,
    (data) => prisma.channelMember.createMany({ data }),
    log,
  );
  await insert('messages', ds.messages, (data) => prisma.message.createMany({ data }), log);
  await insert(
    'message_reactions',
    ds.messageReactions,
    (data) => prisma.messageReaction.createMany({ data }),
    log,
  );
  await insert(
    'thread_subscriptions',
    ds.threadSubscriptions,
    (data) => prisma.threadSubscription.createMany({ data }),
    log,
  );
  await insert(
    'notifications',
    ds.notifications,
    (data) => prisma.notification.createMany({ data }),
    log,
  );
  await insert('activities', ds.activities, (data) => prisma.activity.createMany({ data }), log);
  await insert('audit_logs', ds.auditLogs, (data) => prisma.auditLog.createMany({ data }), log);
  await insert(
    'automation_rules',
    ds.automationRules,
    (data) => prisma.automationRule.createMany({ data }),
    log,
  );
  await insert('saved_views', ds.savedViews, (data) => prisma.savedView.createMany({ data }), log);
  await insert('favorites', ds.favorites, (data) => prisma.favorite.createMany({ data }), log);
  await insert('dashboards', ds.dashboards, (data) => prisma.dashboard.createMany({ data }), log);
}

/** Rebuilds the search index for every organization (or one). */
export async function reindexSearch(prisma: Db, organizationId?: string): Promise<number> {
  const orgs = organizationId
    ? [{ id: organizationId }]
    : await prisma.organization.findMany({ select: { id: true }, where: { deletedAt: null } });
  let total = 0;
  for (const org of orgs) {
    const rows = await prisma.$queryRaw<
      { n: number }[]
    >`SELECT nexus_search_reindex(${org.id}::uuid) AS n`;
    total += Number(rows[0]?.n ?? 0);
  }
  return total;
}

/** Removes all application data (keeps the migrations table). Development/test only. */
export async function truncateAll(prisma: Db): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"${t.tablename.replace(/"/g, '""')}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}
