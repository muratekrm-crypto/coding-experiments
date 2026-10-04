import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { isUuid, QUOTAS, type RichTextDoc } from '@nexus/shared';
import type { TeamCtx } from '@nexus/shared/authz';
import { teamsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import {
  assertMembers,
  authorize,
  loadProject,
  loadTeam,
  type TeamRow,
} from '../../authz/resources';
import { NotFoundError } from '../../lib/errors';
import { assertQuota, lockQuotaScope } from '../../lib/quota';
import type { OrgContext } from '../../http/route';
import { lockAndLoadTeam, publishToTeam } from './shared';

/** Team-scoped issue templates (title, description and default field values for new issues). */
type TemplateRow = typeof schema.issueTemplates.$inferSelect;
type IssueTemplate = teamsContract.IssueTemplate;
type IssueTemplateDefaults = teamsContract.IssueTemplateDefaults;

function toTemplateDto(row: TemplateRow): IssueTemplate {
  // Stored defaults may predate a referenced row's deletion; unknown keys are never stored.
  const defaults = teamsContract.issueTemplateDefaultsSchema.safeParse(row.defaults);
  return {
    id: row.id,
    teamId: row.teamId!,
    name: row.name,
    title: row.title,
    description: row.description ?? null,
    defaults: defaults.success ? defaults.data : {},
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Every id inside the defaults must belong to this org (and, for states and labels, be usable
 * by this team). Returns the canonical defaults (deduplicated label ids).
 */
async function validateDefaults(
  tx: Executor,
  org: OrgContext,
  teamId: string,
  d: IssueTemplateDefaults,
): Promise<IssueTemplateDefaults> {
  if (d.stateId !== undefined) {
    const [state] = await tx
      .select({ id: schema.workflowStates.id })
      .from(schema.workflowStates)
      .where(
        and(
          eq(schema.workflowStates.id, d.stateId),
          eq(schema.workflowStates.organizationId, org.id),
          eq(schema.workflowStates.teamId, teamId),
        ),
      )
      .limit(1);
    if (!state) throw new NotFoundError('Workflow state');
  }
  const labelIds = d.labelIds ? [...new Set(d.labelIds)] : undefined;
  if (labelIds && labelIds.length > 0) {
    const l = schema.labels;
    const rows = await tx
      .select({ id: l.id })
      .from(l)
      .where(
        and(
          eq(l.organizationId, org.id),
          inArray(l.id, labelIds),
          or(isNull(l.teamId), eq(l.teamId, teamId)),
          isNull(l.archivedAt),
        ),
      );
    if (rows.length !== labelIds.length) throw new NotFoundError('Label');
  }
  if (d.assigneeId !== undefined) await assertMembers(tx, org.id, [d.assigneeId]);
  if (d.projectId !== undefined) {
    // Tenant-scoped, and concealed (404) unless the caller can read the project.
    const { resource } = await loadProject(tx, org, d.projectId);
    authorize(org, 'read', resource, 'Project');
  }
  return { ...d, ...(labelIds ? { labelIds } : {}) };
}

async function loadTemplate(
  db: Executor,
  org: OrgContext,
  team: TeamRow,
  teamCtx: TeamCtx,
  templateId: string,
): Promise<{
  template: TemplateRow;
  resource: { kind: 'issueTemplate'; team: TeamCtx; isCreator: boolean };
}> {
  // Conceal templates of teams the caller cannot read before looking the template up.
  authorize(org, 'read', { kind: 'issueTemplate', team: teamCtx, isCreator: false }, 'Team');
  if (!isUuid(templateId)) throw new NotFoundError('Issue template');
  const [template] = await db
    .select()
    .from(schema.issueTemplates)
    .where(
      and(
        eq(schema.issueTemplates.id, templateId),
        eq(schema.issueTemplates.organizationId, org.id),
        eq(schema.issueTemplates.teamId, team.id),
      ),
    )
    .limit(1);
  if (!template) throw new NotFoundError('Issue template');
  return {
    template,
    resource: {
      kind: 'issueTemplate',
      team: teamCtx,
      isCreator: template.createdById === org.subject.userId,
    },
  };
}

export async function listTemplates(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
): Promise<IssueTemplate[]> {
  const { team, ctx: teamCtx } = await loadTeam(ctx.db, org, teamId);
  authorize(org, 'read', { kind: 'issueTemplate', team: teamCtx, isCreator: false }, 'Team');
  const rows = await ctx.db
    .select()
    .from(schema.issueTemplates)
    .where(
      and(
        eq(schema.issueTemplates.organizationId, org.id),
        eq(schema.issueTemplates.teamId, team.id),
      ),
    )
    .orderBy(sql`lower(${schema.issueTemplates.name})`, asc(schema.issueTemplates.id));
  return rows.map(toTemplateDto);
}

export async function getTemplate(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  templateId: string,
): Promise<IssueTemplate> {
  const { team, ctx: teamCtx } = await loadTeam(ctx.db, org, teamId);
  const { template } = await loadTemplate(ctx.db, org, team, teamCtx, templateId);
  return toTemplateDto(template);
}

export async function createTemplate(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  input: {
    name: string;
    title: string;
    description?: RichTextDoc | null;
    defaults: IssueTemplateDefaults;
  },
): Promise<IssueTemplate> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
    authorize(org, 'create', { kind: 'issueTemplate', team: teamCtx, isCreator: true }, 'Team');
    const defaults = await validateDefaults(tx, org, team.id, input.defaults);
    await lockQuotaScope(tx, 'issue-templates', team.id);
    await assertQuota(
      tx,
      schema.issueTemplates,
      and(
        eq(schema.issueTemplates.organizationId, org.id),
        eq(schema.issueTemplates.teamId, team.id),
      ),
      QUOTAS.issueTemplatesPerTeam,
      'templates per team',
    );
    const [row] = await tx
      .insert(schema.issueTemplates)
      .values({
        organizationId: org.id,
        teamId: team.id,
        name: input.name,
        title: input.title,
        description: input.description ?? null,
        defaults,
        createdById: org.subject.userId,
      })
      .returning();
    const dto = toTemplateDto(row!);
    hooks.afterCommit(() =>
      publishToTeam(ctx, org, team.id, 'template.created', { template: dto }),
    );
    return dto;
  });
}

export async function updateTemplate(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  templateId: string,
  input: {
    name?: string;
    title?: string;
    description?: RichTextDoc | null;
    defaults?: IssueTemplateDefaults;
  },
): Promise<IssueTemplate> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
    const { template, resource } = await loadTemplate(tx, org, team, teamCtx, templateId);
    authorize(org, 'update', resource, 'Issue template');
    const defaults =
      input.defaults !== undefined
        ? await validateDefaults(tx, org, team.id, input.defaults)
        : undefined;
    const [row] = await tx
      .update(schema.issueTemplates)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(defaults !== undefined ? { defaults } : {}),
        updatedAt: ctx.clock.now(),
      })
      .where(
        and(
          eq(schema.issueTemplates.id, template.id),
          eq(schema.issueTemplates.organizationId, org.id),
        ),
      )
      .returning();
    const dto = toTemplateDto(row!);
    hooks.afterCommit(() =>
      publishToTeam(ctx, org, team.id, 'template.updated', { template: dto }),
    );
    return dto;
  });
}

export async function deleteTemplate(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  templateId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
    const { template, resource } = await loadTemplate(tx, org, team, teamCtx, templateId);
    authorize(org, 'delete', resource, 'Issue template');
    await tx
      .delete(schema.issueTemplates)
      .where(
        and(
          eq(schema.issueTemplates.id, template.id),
          eq(schema.issueTemplates.organizationId, org.id),
        ),
      );
    hooks.afterCommit(() =>
      publishToTeam(ctx, org, team.id, 'template.deleted', { templateId: template.id }),
    );
  });
}
