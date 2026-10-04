import { and, eq, inArray } from 'drizzle-orm';
import { isUuid } from '@nexus/shared';
import type { AutomationRule } from '@nexus/shared/automation';
import { schema, type Executor } from '@nexus/db';
import { allowed, loadProject, type TeamRow } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { ValidationError, type FieldIssue } from '../../lib/errors';
import { checkAssignee } from '../issues/validation';

/**
 * Server-side reference checks of a rule (the zod schema only checks shapes). Every id a rule
 * mentions must exist in the organization and fit the rule's scope:
 *
 *  - states belong to one team, so `set_state` requires a team-scoped rule and a state of that
 *    team; `stateId` conditions of a team-scoped rule must use that team's states;
 *  - labels must be usable on the scope's issues (workspace labels, or the scope team's labels);
 *    org-wide rules may only add workspace labels;
 *  - users must be members of the organization; a fixed assignee of a team-scoped rule must be
 *    able to read the team (the issue service enforces the same rule when the action runs);
 *  - projects and teams must exist in the organization (ids of other tenants are "not found");
 *    projects must also be readable by the rule's author: rules execute with a system
 *    context, so an unreadable project would let a team lead move issues into it (and probe
 *    which project ids exist) — it is reported exactly like an unknown project.
 *
 * All problems are reported at once as a 400 with paths like `body.rule.actions.0.stateId`.
 */
type Ref = { id: string; path: string };

interface Refs {
  states: Ref[];
  /** `add`: must be addable (not archived); `match`: only needs to exist in scope. */
  labels: Array<Ref & { use: 'add' | 'remove' | 'match' }>;
  users: Array<Ref & { assignee?: boolean }>;
  projects: Ref[];
  teams: Ref[];
  /** `set_state` paths (require a team scope). */
  setStates: Ref[];
}

function collect(rule: AutomationRule, base: string): Refs {
  const refs: Refs = { states: [], labels: [], users: [], projects: [], teams: [], setStates: [] };
  rule.conditions.forEach((c, i) => {
    if (c.value === undefined) return;
    const values = Array.isArray(c.value) ? c.value : [c.value];
    values.forEach((v, j) => {
      if (typeof v !== 'string' || !isUuid(v)) return;
      const path = `${base}.conditions.${i}.value${Array.isArray(c.value) ? `.${j}` : ''}`;
      switch (c.field) {
        case 'stateId':
          refs.states.push({ id: v, path });
          break;
        case 'labelIds':
          refs.labels.push({ id: v, path, use: 'match' });
          break;
        case 'assigneeId':
          refs.users.push({ id: v, path });
          break;
        case 'projectId':
          refs.projects.push({ id: v, path });
          break;
        case 'teamId':
          refs.teams.push({ id: v, path });
          break;
        default:
          break;
      }
    });
  });
  rule.actions.forEach((a, i) => {
    const path = `${base}.actions.${i}`;
    switch (a.type) {
      case 'notify_users':
        a.userIds.forEach((id, j) => refs.users.push({ id, path: `${path}.userIds.${j}` }));
        break;
      case 'assign':
        if (a.assignee && isUuid(a.assignee))
          refs.users.push({ id: a.assignee, path: `${path}.assignee`, assignee: true });
        break;
      case 'set_state':
        refs.setStates.push({ id: a.stateId, path: `${path}.stateId` });
        break;
      case 'add_label':
        refs.labels.push({ id: a.labelId, path: `${path}.labelId`, use: 'add' });
        break;
      case 'remove_label':
        refs.labels.push({ id: a.labelId, path: `${path}.labelId`, use: 'remove' });
        break;
      case 'move_to_project':
        if (a.projectId) refs.projects.push({ id: a.projectId, path: `${path}.projectId` });
        break;
      default:
        break;
    }
  });
  return refs;
}

const ids = (refs: Ref[]) => [...new Set(refs.map((r) => r.id))];

export async function assertRuleReferences(
  db: Executor,
  org: OrgContext,
  scopeTeam: Pick<TeamRow, 'id' | 'visibility' | 'archivedAt'> | null,
  rule: AutomationRule,
  base = 'body.rule',
): Promise<void> {
  const orgId = org.id;
  const refs = collect(rule, base);
  const issues: FieldIssue[] = [];
  const problem = (path: string, message: string) => issues.push({ path, message });

  const stateRefs = [...refs.states, ...refs.setStates];
  if (stateRefs.length > 0) {
    const rows = await db
      .select({ id: schema.workflowStates.id, teamId: schema.workflowStates.teamId })
      .from(schema.workflowStates)
      .where(
        and(
          eq(schema.workflowStates.organizationId, orgId),
          inArray(schema.workflowStates.id, ids(stateRefs)),
        ),
      );
    const teamOf = new Map(rows.map((r) => [r.id, r.teamId]));
    for (const ref of refs.setStates) {
      if (!scopeTeam)
        problem(
          ref.path,
          'Workflow states belong to one team: setting a state requires a team-scoped automation',
        );
    }
    for (const ref of stateRefs) {
      const teamId = teamOf.get(ref.id);
      if (teamId === undefined) problem(ref.path, 'Unknown workflow state');
      else if (scopeTeam && teamId !== scopeTeam.id)
        problem(ref.path, "The state does not belong to the automation's team");
    }
  }

  if (refs.labels.length > 0) {
    const rows = await db
      .select({
        id: schema.labels.id,
        teamId: schema.labels.teamId,
        archivedAt: schema.labels.archivedAt,
      })
      .from(schema.labels)
      .where(
        and(eq(schema.labels.organizationId, orgId), inArray(schema.labels.id, ids(refs.labels))),
      );
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const ref of refs.labels) {
      const label = byId.get(ref.id);
      if (!label) problem(ref.path, 'Unknown label');
      else if (ref.use === 'add' && label.archivedAt) problem(ref.path, 'The label is archived');
      else if (scopeTeam && label.teamId !== null && label.teamId !== scopeTeam.id)
        problem(ref.path, "The label belongs to another team than the automation's team");
      else if (!scopeTeam && ref.use === 'add' && label.teamId !== null)
        problem(ref.path, 'Org-wide automations can only add workspace labels');
    }
  }

  if (refs.users.length > 0) {
    const rows = await db
      .select({ userId: schema.memberships.userId })
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.organizationId, orgId),
          inArray(schema.memberships.userId, ids(refs.users)),
        ),
      );
    const members = new Set(rows.map((r) => r.userId));
    for (const ref of refs.users) {
      if (!members.has(ref.id)) problem(ref.path, 'Not a member of this organization');
      else if (ref.assignee && scopeTeam) {
        const check = await checkAssignee(db, orgId, scopeTeam, ref.id);
        if (check !== 'ok') problem(ref.path, 'The assignee cannot access this team');
      }
    }
  }

  if (refs.projects.length > 0) {
    const rows = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(
        and(
          eq(schema.projects.organizationId, orgId),
          inArray(schema.projects.id, ids(refs.projects)),
        ),
      );
    const found = new Set<string>();
    for (const row of rows) {
      const { resource } = await loadProject(db, org, row.id);
      if (allowed(org, 'read', resource)) found.add(row.id);
    }
    for (const ref of refs.projects) if (!found.has(ref.id)) problem(ref.path, 'Unknown project');
  }

  if (refs.teams.length > 0) {
    const rows = await db
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(
        and(eq(schema.teams.organizationId, orgId), inArray(schema.teams.id, ids(refs.teams))),
      );
    const found = new Set(rows.map((r) => r.id));
    for (const ref of refs.teams) {
      if (!found.has(ref.id)) problem(ref.path, 'Unknown team');
      else if (scopeTeam && ref.id !== scopeTeam.id)
        problem(ref.path, "A team-scoped automation only sees its own team's issues");
    }
  }

  if (issues.length > 0)
    throw new ValidationError('The rule references unknown or incompatible items', issues);
}
