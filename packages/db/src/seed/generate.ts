import {
  DEFAULT_WORKFLOW_STATES,
  keysBetween,
  slugify,
  type WorkflowStateType,
} from '@nexus/shared';
import type { Prisma } from '../generated/prisma/client.js';
import type { OrgRole } from '../generated/prisma/enums.js';
import {
  CHANNEL_NAMES,
  DOC_TEMPLATES,
  FIRST_NAMES,
  LABEL_DEFS,
  LAST_NAMES,
  ORG_NAMES,
  TEAM_DEFS,
  chatLine,
  issueDescription,
  issueTitle,
  plainTextOf,
  projectName,
  richParagraphs,
  type RichNode,
} from './content.js';
import { Random } from './random.js';
import type { SeedSize } from './sizes.js';

export const DEMO_PASSWORD = 'nexus-demo-password';

/** Fixed development accounts in the first organization ("Acme"), one per role. */
export const DEMO_ACCOUNTS: readonly { email: string; name: string; role: OrgRole }[] = [
  { email: 'demo@nexus.local', name: 'Dana Demo', role: 'OWNER' },
  { email: 'admin@nexus.local', name: 'Alex Admin', role: 'ADMIN' },
  { email: 'member@nexus.local', name: 'Morgan Member', role: 'MEMBER' },
  { email: 'guest@nexus.local', name: 'Gale Guest', role: 'GUEST' },
  { email: 'viewer@nexus.local', name: 'Vic Viewer', role: 'VIEWER' },
];

export interface Dataset {
  users: Prisma.UserCreateManyInput[];
  organizations: Prisma.OrganizationCreateManyInput[];
  memberships: Prisma.MembershipCreateManyInput[];
  workflows: Prisma.WorkflowCreateManyInput[];
  workflowStates: Prisma.WorkflowStateCreateManyInput[];
  teams: Prisma.TeamCreateManyInput[];
  teamMemberships: Prisma.TeamMembershipCreateManyInput[];
  labels: Prisma.LabelCreateManyInput[];
  projects: Prisma.ProjectCreateManyInput[];
  projectTeams: Prisma.ProjectTeamCreateManyInput[];
  projectMembers: Prisma.ProjectMemberCreateManyInput[];
  milestones: Prisma.MilestoneCreateManyInput[];
  projectDependencies: Prisma.ProjectDependencyCreateManyInput[];
  projectUpdates: Prisma.ProjectUpdateCreateManyInput[];
  issues: Prisma.IssueCreateManyInput[];
  issueLabels: Prisma.IssueLabelCreateManyInput[];
  issueRelations: Prisma.IssueRelationCreateManyInput[];
  issueSubscribers: Prisma.IssueSubscriberCreateManyInput[];
  comments: Prisma.CommentCreateManyInput[];
  commentReactions: Prisma.CommentReactionCreateManyInput[];
  attachments: Prisma.AttachmentCreateManyInput[];
  spaces: Prisma.SpaceCreateManyInput[];
  spaceMembers: Prisma.SpaceMemberCreateManyInput[];
  documents: Prisma.DocumentCreateManyInput[];
  documentVersions: Prisma.DocumentVersionCreateManyInput[];
  databases: Prisma.DatabaseCreateManyInput[];
  databaseProperties: Prisma.DatabasePropertyCreateManyInput[];
  databaseRows: Prisma.DatabaseRowCreateManyInput[];
  databaseViews: Prisma.DatabaseViewCreateManyInput[];
  channels: Prisma.ChannelCreateManyInput[];
  channelMembers: Prisma.ChannelMemberCreateManyInput[];
  messages: Prisma.MessageCreateManyInput[];
  messageReactions: Prisma.MessageReactionCreateManyInput[];
  threadSubscriptions: Prisma.ThreadSubscriptionCreateManyInput[];
  notifications: Prisma.NotificationCreateManyInput[];
  activities: Prisma.ActivityCreateManyInput[];
  auditLogs: Prisma.AuditLogCreateManyInput[];
  automationRules: Prisma.AutomationRuleCreateManyInput[];
  savedViews: Prisma.SavedViewCreateManyInput[];
  favorites: Prisma.FavoriteCreateManyInput[];
  dashboards: Prisma.DashboardCreateManyInput[];
}

export function emptyDataset(): Dataset {
  return {
    users: [],
    organizations: [],
    memberships: [],
    workflows: [],
    workflowStates: [],
    teams: [],
    teamMemberships: [],
    labels: [],
    projects: [],
    projectTeams: [],
    projectMembers: [],
    milestones: [],
    projectDependencies: [],
    projectUpdates: [],
    issues: [],
    issueLabels: [],
    issueRelations: [],
    issueSubscribers: [],
    comments: [],
    commentReactions: [],
    attachments: [],
    spaces: [],
    spaceMembers: [],
    documents: [],
    documentVersions: [],
    databases: [],
    databaseProperties: [],
    databaseRows: [],
    databaseViews: [],
    channels: [],
    channelMembers: [],
    messages: [],
    messageReactions: [],
    threadSubscriptions: [],
    notifications: [],
    activities: [],
    auditLogs: [],
    automationRules: [],
    savedViews: [],
    favorites: [],
    dashboards: [],
  };
}

const DAY = 86_400_000;
const EMOJIS = ['👍', '🎉', '❤️', '🚀', '👀', '✅', '😄', '🙏'];
const TIMEZONES = [
  'UTC',
  'Europe/Istanbul',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'Asia/Tokyo',
  'Asia/Kolkata',
  'Australia/Sydney',
];

/** Integer counts summing to `total`, proportional to weights (largest remainder), each ≥ min. */
export function distribute(total: number, weights: readonly number[], min = 0): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const base = Math.min(min, Math.floor(total / n));
  let remaining = total - base * n;
  const wsum = weights.reduce((a, b) => a + b, 0) || 1;
  const exact = weights.map((w) => (remaining * w) / wsum);
  const counts = exact.map((x) => Math.floor(x));
  remaining -= counts.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < remaining; k++) counts[(order[k % n] as readonly [number, number])[1]]! += 1;
  return counts.map((c) => c + base);
}

const isoDate = (ms: number): Date => new Date(Math.floor(ms / DAY) * DAY);

interface OrgCtx {
  id: string;
  index: number;
  createdAt: number;
  members: { userId: string; role: OrgRole; name: string }[];
  writers: string[];
  teams: {
    id: string;
    key: string;
    name: string;
    visibility: 'PUBLIC' | 'PRIVATE';
    memberIds: string[];
    leadId: string;
    states: { id: string; type: WorkflowStateType; name: string }[];
    labelIds: string[];
  }[];
  orgLabelIds: string[];
  projects: { id: string; teamIds: string[]; milestoneIds: string[] }[];
  issues: {
    id: string;
    teamId: string;
    creatorId: string;
    assigneeId: string | null;
    createdAt: number;
    title: string;
    identifier: string;
  }[];
}

export interface GenerateOptions {
  seed: string;
  anchor: Date;
  passwordHash: string;
}

export function generateDataset(size: SeedSize, options: GenerateOptions): Dataset {
  const rng = new Random(options.seed);
  const ds = emptyDataset();
  const anchor = options.anchor.getTime();
  const yearAgo = anchor - 365 * DAY;
  const between = (a: number, b: number) => a + rng.next() * Math.max(0, b - a);

  // ---------------------------------------------------------------------------------
  // Users
  // ---------------------------------------------------------------------------------
  const users: { id: string; name: string; email: string }[] = [];
  for (let i = 0; i < size.users; i++) {
    const createdAt = between(yearAgo - 60 * DAY, anchor - 30 * DAY);
    const demo = DEMO_ACCOUNTS[i];
    let name: string;
    let email: string;
    if (demo) {
      name = demo.name;
      email = demo.email;
    } else {
      const first = FIRST_NAMES[i % FIRST_NAMES.length] as string;
      const last = LAST_NAMES[Math.floor(i / FIRST_NAMES.length + i) % LAST_NAMES.length] as string;
      name = `${first} ${last}`;
      email = `${slugify(first)}.${slugify(last)}.${i}@example.com`;
    }
    const id = rng.uuid(createdAt);
    users.push({ id, name, email });
    ds.users.push({
      id,
      email,
      name,
      passwordHash: options.passwordHash,
      emailVerifiedAt: new Date(createdAt + 60_000),
      locale: rng.chance(0.15) ? 'tr' : 'en',
      timezone: demo ? 'Europe/Istanbul' : rng.pick(TIMEZONES),
      createdAt: new Date(createdAt),
      updatedAt: new Date(createdAt),
      lastLoginAt: new Date(between(anchor - 14 * DAY, anchor)),
    });
  }

  // ---------------------------------------------------------------------------------
  // Organizations & memberships
  // ---------------------------------------------------------------------------------
  const orgWeights = Array.from({ length: size.orgs }, (_, i) => (i === 0 ? 6 : i === 1 ? 2.5 : 1));
  const homeOrg = users.map((_, i) =>
    i < DEMO_ACCOUNTS.length ? 0 : rng.weighted(orgWeights.map((w, o) => [o, w] as const)),
  );
  const orgs: OrgCtx[] = [];
  const usedSlugs = new Set<string>();
  for (let o = 0; o < size.orgs; o++) {
    const createdAt = yearAgo + o * DAY;
    const name =
      ORG_NAMES[o % ORG_NAMES.length] +
      (o >= ORG_NAMES.length ? ` ${Math.floor(o / ORG_NAMES.length) + 1}` : '');
    let slug = slugify(name);
    while (usedSlugs.has(slug)) slug = `${slug}-x`;
    usedSlugs.add(slug);
    const id = rng.uuid(createdAt);
    ds.organizations.push({
      id,
      name,
      slug,
      icon: rng.pick(['🚀', '🌊', '🧪', '🛰️', '🦄', '🌳', '⚡', '🧭']),
      settings: {
        membersCanInvite: true,
        allowedEmailDomains: [],
        trashRetentionDays: 30,
        auditRetentionDays: 365,
        defaultTimezone: 'UTC',
      },
      createdAt: new Date(createdAt),
      updatedAt: new Date(createdAt),
    });
    orgs.push({
      id,
      index: o,
      createdAt,
      members: [],
      writers: [],
      teams: [],
      orgLabelIds: [],
      projects: [],
      issues: [],
    });
  }

  const addMember = (org: OrgCtx, userIndex: number, role: OrgRole) => {
    const user = users[userIndex] as { id: string; name: string };
    if (org.members.some((m) => m.userId === user.id)) return;
    org.members.push({ userId: user.id, role, name: user.name });
    if (role !== 'VIEWER') org.writers.push(user.id);
    const joined = org.createdAt + org.members.length * 3_600_000;
    ds.memberships.push({
      id: rng.uuid(joined),
      organizationId: org.id,
      userId: user.id,
      role,
      createdAt: new Date(joined),
      updatedAt: new Date(joined),
    });
  };

  // Demo accounts in Acme with their fixed roles; the demo owner is also a member of Globex.
  DEMO_ACCOUNTS.forEach((d, i) => addMember(orgs[0] as OrgCtx, i, d.role));
  users.forEach((_, i) => {
    if (i < DEMO_ACCOUNTS.length) return;
    const org = orgs[homeOrg[i] as number] as OrgCtx;
    const hasOwner = org.members.some((m) => m.role === 'OWNER');
    const role: OrgRole = !hasOwner
      ? 'OWNER'
      : rng.weighted<OrgRole>([
          ['ADMIN', 6],
          ['MEMBER', 72],
          ['GUEST', 11],
          ['VIEWER', 11],
        ]);
    addMember(org, i, role);
    if (rng.chance(0.15) && size.orgs > 1) {
      const other = orgs[rng.int(0, size.orgs - 1)] as OrgCtx;
      if (other !== org && other.members.some((m) => m.role === 'OWNER'))
        addMember(other, i, rng.chance(0.7) ? 'MEMBER' : 'GUEST');
    }
  });
  if (orgs[1])
    addMember(orgs[1], 0, orgs[1].members.some((m) => m.role === 'OWNER') ? 'MEMBER' : 'OWNER');
  for (const org of orgs) {
    // Every org needs an owner; give any ownerless org's first member (or the demo owner) ownership.
    if (!org.members.some((m) => m.role === 'OWNER')) addMember(org, 0, 'OWNER');
  }

  // ---------------------------------------------------------------------------------
  // Teams, workflows, labels
  // ---------------------------------------------------------------------------------
  const teamCounts = distribute(size.teams, orgWeights, 1);
  for (const org of orgs) {
    const template = rng.uuid(org.createdAt);
    ds.workflows.push({
      id: template,
      organizationId: org.id,
      name: 'Default workflow',
      isTemplate: true,
      createdAt: new Date(org.createdAt),
      updatedAt: new Date(org.createdAt),
    });
    DEFAULT_WORKFLOW_STATES.forEach((s) => {
      ds.workflowStates.push({
        id: rng.uuid(org.createdAt),
        organizationId: org.id,
        workflowId: template,
        name: s.name,
        type: s.type,
        color: s.color,
        position: s.position,
        isDefault: s.isDefault,
        createdAt: new Date(org.createdAt),
        updatedAt: new Date(org.createdAt),
      });
    });

    for (const def of LABEL_DEFS.slice(0, 4)) {
      const id = rng.uuid(org.createdAt);
      org.orgLabelIds.push(id);
      ds.labels.push({
        id,
        organizationId: org.id,
        teamId: null,
        name: def.name,
        nameKey: def.name.toLowerCase(),
        color: def.color,
        createdAt: new Date(org.createdAt),
        updatedAt: new Date(org.createdAt),
      });
    }

    const nTeams = teamCounts[org.index] as number;
    const leaders = org.members.filter(
      (m) => m.role === 'OWNER' || m.role === 'ADMIN' || m.role === 'MEMBER',
    );
    for (let t = 0; t < nTeams; t++) {
      const def = TEAM_DEFS[t % TEAM_DEFS.length] as (typeof TEAM_DEFS)[number];
      const cycle = Math.floor(t / TEAM_DEFS.length);
      const createdAt = org.createdAt + (t + 1) * DAY;
      const workflowId = rng.uuid(createdAt);
      ds.workflows.push({
        id: workflowId,
        organizationId: org.id,
        name: `${def.name} workflow`,
        isTemplate: false,
        createdAt: new Date(createdAt),
        updatedAt: new Date(createdAt),
      });
      const states = DEFAULT_WORKFLOW_STATES.map((s) => {
        const id = rng.uuid(createdAt);
        ds.workflowStates.push({
          id,
          organizationId: org.id,
          workflowId,
          name: s.name,
          type: s.type,
          color: s.color,
          position: s.position,
          isDefault: s.isDefault,
          createdAt: new Date(createdAt),
          updatedAt: new Date(createdAt),
        });
        return { id, type: s.type, name: s.name };
      });
      // In Acme the Security team is private, so tests can check private-team isolation.
      const isPrivate =
        (org.index === 0 && def.key === 'SEC') || (t > 0 && org.index !== 0 && rng.chance(0.15));
      const id = rng.uuid(createdAt);
      const key = cycle === 0 ? def.key : `${def.key}${cycle + 1}`;
      const team = {
        id,
        key,
        name: cycle === 0 ? def.name : `${def.name} ${cycle + 1}`,
        visibility: (isPrivate ? 'PRIVATE' : 'PUBLIC') as 'PUBLIC' | 'PRIVATE',
        memberIds: [] as string[],
        leadId: '',
        states,
        labelIds: [] as string[],
      };
      org.teams.push(team);
      ds.teams.push({
        id,
        organizationId: org.id,
        name: team.name,
        key,
        description: `${team.name} team`,
        icon: def.icon,
        color: def.color,
        visibility: team.visibility,
        issueCounter: 0,
        workflowId,
        createdAt: new Date(createdAt),
        updatedAt: new Date(createdAt),
      });
      for (const ldef of rng.sample(LABEL_DEFS.slice(4), 3)) {
        const lid = rng.uuid(createdAt);
        team.labelIds.push(lid);
        ds.labels.push({
          id: lid,
          organizationId: org.id,
          teamId: id,
          name: ldef.name,
          nameKey: ldef.name.toLowerCase(),
          color: ldef.color,
          createdAt: new Date(createdAt),
          updatedAt: new Date(createdAt),
        });
      }
      const lead =
        org.index === 0 && t === 0
          ? (org.members[0] as OrgCtx['members'][number])
          : rng.pick(leaders.length ? leaders : org.members);
      team.leadId = lead.userId;
      team.memberIds.push(lead.userId);
    }

    // Team memberships.
    for (const m of org.members) {
      const isDemoMember =
        org.index === 0 &&
        (m.role === 'GUEST' || m.role === 'MEMBER') &&
        ds.users.find((u) => u.id === m.userId)?.email.endsWith('@nexus.local');
      let picks: typeof org.teams;
      if (m.role === 'GUEST') {
        picks = [org.teams[0] as OrgCtx['teams'][number]];
      } else if (isDemoMember) {
        picks = org.teams.filter((t) => t.visibility === 'PUBLIC').slice(0, 2);
      } else {
        picks = rng.sample(
          org.teams.filter((t) => t.visibility === 'PUBLIC' || rng.chance(0.3)),
          rng.int(1, 3),
        );
      }
      for (const team of picks)
        if (!team.memberIds.includes(m.userId)) team.memberIds.push(m.userId);
    }
    for (const team of org.teams) {
      for (const userId of team.memberIds) {
        const at = org.createdAt + 2 * DAY;
        ds.teamMemberships.push({
          id: rng.uuid(at),
          organizationId: org.id,
          teamId: team.id,
          userId,
          role: userId === team.leadId ? 'LEAD' : 'MEMBER',
          createdAt: new Date(at),
        });
      }
    }
  }

  // ---------------------------------------------------------------------------------
  // Projects
  // ---------------------------------------------------------------------------------
  const projectCounts = distribute(size.projects, orgWeights, 1);
  for (const org of orgs) {
    const n = projectCounts[org.index] as number;
    const sortKeys = keysBetween(null, null, n);
    for (let p = 0; p < n; p++) {
      const createdAt = between(org.createdAt + 7 * DAY, anchor - 20 * DAY);
      const id = rng.uuid(createdAt);
      const teamIds = rng.chance(0.1)
        ? []
        : rng
            .sample(
              org.teams.filter((t) => t.visibility === 'PUBLIC' || p % 5 === 0),
              rng.int(1, 2),
            )
            .map((t) => t.id);
      const candidates = org.members.filter(
        (m) => m.role === 'OWNER' || m.role === 'ADMIN' || m.role === 'MEMBER',
      );
      const lead = rng.chance(0.85) ? rng.pick(candidates) : null;
      const status = rng.weighted<
        'BACKLOG' | 'PLANNED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELED'
      >([
        ['BACKLOG', 1],
        ['PLANNED', 2],
        ['IN_PROGRESS', 4],
        ['PAUSED', 0.5],
        ['COMPLETED', 2],
        ['CANCELED', 0.5],
      ]);
      const start = createdAt + rng.int(0, 20) * DAY;
      const target = start + rng.int(14, 120) * DAY;
      const description = richParagraphs(rng, rng.int(1, 2));
      ds.projects.push({
        id,
        organizationId: org.id,
        name: projectName(rng, p),
        description: description as Prisma.InputJsonValue,
        descriptionText: plainTextOf(description),
        icon: rng.pick(['🚀', '🧭', '🛠️', '📈', '🔒', '🌍', '⚡', '🎯']),
        color: rng.pick(['#5e6ad2', '#26b5ce', '#4cb782', '#f2994a', '#eb5757', '#bb87fc']),
        status,
        health:
          status === 'IN_PROGRESS'
            ? rng.weighted<'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK'>([
                ['ON_TRACK', 6],
                ['AT_RISK', 2],
                ['OFF_TRACK', 1],
              ])
            : null,
        leadId: lead?.userId ?? null,
        startDate: isoDate(start),
        targetDate: isoDate(target),
        sortOrder: sortKeys[p] as string,
        createdById: lead?.userId ?? org.members[0]?.userId ?? null,
        completedAt: status === 'COMPLETED' ? new Date(Math.min(target, anchor - DAY)) : null,
        canceledAt: status === 'CANCELED' ? new Date(Math.min(target, anchor - DAY)) : null,
        createdAt: new Date(createdAt),
        updatedAt: new Date(between(createdAt, anchor)),
      });
      for (const teamId of teamIds)
        ds.projectTeams.push({ organizationId: org.id, projectId: id, teamId });
      const memberIds = rng.sample(
        candidates.map((c) => c.userId).filter((u) => u !== lead?.userId),
        rng.int(0, 4),
      );
      for (const userId of memberIds)
        ds.projectMembers.push({
          organizationId: org.id,
          projectId: id,
          userId,
          createdAt: new Date(createdAt),
        });
      const milestoneIds: string[] = [];
      const mKeys = keysBetween(null, null, 4);
      for (let k = 0, nm = rng.int(0, 3); k < nm; k++) {
        const mid = rng.uuid(createdAt);
        milestoneIds.push(mid);
        ds.milestones.push({
          id: mid,
          organizationId: org.id,
          projectId: id,
          name: ['Alpha', 'Beta', 'GA', 'Polish'][k] as string,
          targetDate: isoDate(start + ((k + 1) * (target - start)) / 4),
          sortOrder: mKeys[k] as string,
          createdAt: new Date(createdAt),
          updatedAt: new Date(createdAt),
        });
      }
      for (let u = 0, nu = rng.int(0, 3); u < nu; u++) {
        const at = between(createdAt, anchor);
        const body = richParagraphs(rng, 1);
        ds.projectUpdates.push({
          id: rng.uuid(at),
          organizationId: org.id,
          projectId: id,
          authorId: lead?.userId ?? null,
          body: body as Prisma.InputJsonValue,
          bodyText: plainTextOf(body),
          health: rng.pick(['ON_TRACK', 'AT_RISK', 'OFF_TRACK'] as const),
          createdAt: new Date(at),
        });
      }
      const prev = org.projects[org.projects.length - 1];
      if (prev && rng.chance(0.15))
        ds.projectDependencies.push({
          id: rng.uuid(createdAt),
          organizationId: org.id,
          projectId: id,
          dependsOnProjectId: prev.id,
          createdAt: new Date(createdAt),
        });
      org.projects.push({ id, teamIds, milestoneIds });
      ds.activities.push({
        id: rng.uuid(createdAt),
        organizationId: org.id,
        entityType: 'project',
        entityId: id,
        actorId: lead?.userId ?? null,
        actorType: 'USER',
        action: 'project.created',
        changes: {},
        metadata: {},
        createdAt: new Date(createdAt),
      });
    }
  }

  // ---------------------------------------------------------------------------------
  // Issues
  // ---------------------------------------------------------------------------------
  const issueOrgCounts = distribute(
    size.issues,
    orgs.map((o) => orgWeights[o.index] as number),
    orgs.length > 0 ? Math.min(20, Math.floor(size.issues / orgs.length)) : 0,
  );
  const teamIssueCounters = new Map<string, number>();
  for (const org of orgs) {
    const perTeam = distribute(
      issueOrgCounts[org.index] as number,
      org.teams.map((_, i) => (i === 0 ? 3 : 1)),
      1,
    );
    org.teams.forEach((team, ti) => {
      const n = perTeam[ti] as number;
      const keys = keysBetween(null, null, n);
      const times = Array.from({ length: n }, () =>
        between(org.createdAt + 10 * DAY, anchor - 3_600_000),
      ).sort((a, b) => a - b);
      const teamProjects = org.projects.filter((p) => p.teamIds.includes(team.id));
      const teamLabels = [...team.labelIds, ...org.orgLabelIds];
      const teamWriters = team.memberIds.filter((u) => org.writers.includes(u));
      const creators = teamWriters.length ? teamWriters : org.writers;
      const topLevel: string[] = [];
      for (let k = 0; k < n; k++) {
        const createdAt = times[k] as number;
        const id = rng.uuid(createdAt);
        const number = k + 1;
        const stateType = rng.weighted<WorkflowStateType>([
          ['BACKLOG', 15],
          ['UNSTARTED', 25],
          ['STARTED', 20],
          ['COMPLETED', 30],
          ['CANCELED', 10],
        ]);
        const stateChoices = team.states.filter((s) => s.type === stateType);
        const state = rng.pick(stateChoices);
        const creatorId = rng.pick(creators);
        const assigneeId = rng.chance(0.7) ? rng.pick(team.memberIds) : null;
        const project = teamProjects.length && rng.chance(0.5) ? rng.pick(teamProjects) : null;
        const milestoneId =
          project && project.milestoneIds.length && rng.chance(0.5)
            ? rng.pick(project.milestoneIds)
            : null;
        const parentId =
          topLevel.length > 3 && rng.chance(0.08) ? rng.pick(topLevel.slice(-50)) : null;
        const closedAt = Math.min(createdAt + rng.int(1, 30) * DAY, anchor - 60_000);
        const title = issueTitle(rng);
        const description = rng.chance(0.75) ? issueDescription(rng) : null;
        const hasDue = rng.chance(0.3);
        const due = anchor + rng.int(-30, 60) * DAY;
        const updatedAt =
          stateType === 'COMPLETED' || stateType === 'CANCELED'
            ? closedAt
            : between(createdAt, anchor);
        ds.issues.push({
          id,
          organizationId: org.id,
          teamId: team.id,
          number,
          title,
          description: description ? (description as Prisma.InputJsonValue) : undefined,
          descriptionText: description ? plainTextOf(description) : '',
          stateId: state.id,
          priority: rng.weighted([
            [0, 3],
            [1, 0.6],
            [2, 2],
            [3, 3],
            [4, 1.5],
          ]),
          assigneeId,
          creatorId,
          projectId: project?.id ?? null,
          milestoneId,
          parentId,
          estimate: rng.chance(0.6) ? rng.pick([1, 2, 3, 5, 8]) : null,
          dueDate: hasDue ? isoDate(due) : null,
          startDate: hasDue && rng.chance(0.3) ? isoDate(due - rng.int(3, 14) * DAY) : null,
          sortOrder: keys[k] as string,
          startedAt:
            stateType === 'STARTED' || stateType === 'COMPLETED'
              ? new Date(Math.min(createdAt + DAY, closedAt))
              : null,
          completedAt: stateType === 'COMPLETED' ? new Date(closedAt) : null,
          canceledAt: stateType === 'CANCELED' ? new Date(closedAt) : null,
          archivedAt:
            stateType === 'COMPLETED' && closedAt < anchor - 120 * DAY && rng.chance(0.3)
              ? new Date(closedAt + 30 * DAY)
              : null,
          createdAt: new Date(createdAt),
          updatedAt: new Date(updatedAt),
        });
        if (!parentId) topLevel.push(id);
        for (const labelId of rng.sample(
          teamLabels,
          rng.weighted([
            [0, 3],
            [1, 4],
            [2, 2],
            [3, 1],
          ]),
        )) {
          ds.issueLabels.push({ organizationId: org.id, issueId: id, labelId });
        }
        const watchers = new Set([creatorId, ...(assigneeId ? [assigneeId] : [])]);
        for (const userId of watchers) {
          if (org.members.some((m) => m.userId === userId))
            ds.issueSubscribers.push({
              organizationId: org.id,
              issueId: id,
              userId,
              createdAt: new Date(createdAt),
            });
        }
        const identifier = `${team.key}-${number}`;
        org.issues.push({
          id,
          teamId: team.id,
          creatorId,
          assigneeId,
          createdAt,
          title,
          identifier,
        });
        ds.activities.push({
          id: rng.uuid(createdAt),
          organizationId: org.id,
          entityType: 'issue',
          entityId: id,
          actorId: creatorId,
          actorType: 'USER',
          action: 'issue.created',
          changes: {},
          metadata: { identifier },
          createdAt: new Date(createdAt),
        });
        if (stateType === 'COMPLETED' || stateType === 'CANCELED') {
          const todo = team.states.find((s) => s.type === 'UNSTARTED');
          ds.activities.push({
            id: rng.uuid(closedAt),
            organizationId: org.id,
            entityType: 'issue',
            entityId: id,
            actorId: assigneeId ?? creatorId,
            actorType: 'USER',
            action: 'issue.updated',
            changes: { state: { from: todo?.name ?? 'Todo', to: state.name } },
            metadata: { identifier },
            createdAt: new Date(closedAt),
          });
        }
        if (assigneeId && assigneeId !== creatorId) {
          ds.notifications.push({
            id: rng.uuid(createdAt + 1000),
            organizationId: org.id,
            userId: assigneeId,
            type: 'ISSUE_ASSIGNED',
            actorId: creatorId,
            entityType: 'issue',
            entityId: id,
            groupKey: `issue:${id}`,
            data: { identifier, title },
            readAt: rng.chance(0.65) ? new Date(createdAt + DAY) : null,
            emailStatus: 'SKIPPED',
            createdAt: new Date(createdAt + 1000),
          });
        }
        if (rng.chance(0.03)) {
          const attId = rng.uuid(createdAt);
          ds.attachments.push({
            id: attId,
            organizationId: org.id,
            uploaderId: creatorId,
            storageKey: `seed/${org.id}/${attId}`,
            filename: rng.pick(['screenshot.png', 'error-log.txt', 'spec.pdf', 'trace.json']),
            contentType: rng.pick([
              'image/png',
              'text/plain',
              'application/pdf',
              'application/json',
            ]),
            size: rng.int(2_000, 2_000_000),
            checksum: rng.hex(64),
            targetType: 'ISSUE',
            issueId: id,
            createdAt: new Date(createdAt),
          });
        }
      }
      teamIssueCounters.set(team.id, n);
    });

    // Relations between issues in the same org.
    const seen = new Set<string>();
    for (const issue of org.issues) {
      if (!rng.chance(0.06) || org.issues.length < 2) continue;
      const other = rng.pick(org.issues);
      const type = rng.chance(0.65) ? 'BLOCKS' : rng.chance(0.8) ? 'RELATES' : 'DUPLICATE';
      const key = `${issue.id}:${other.id}:${type}`;
      if (other.id === issue.id || seen.has(key)) continue;
      seen.add(key);
      ds.issueRelations.push({
        id: rng.uuid(issue.createdAt),
        organizationId: org.id,
        type,
        issueId: issue.id,
        relatedIssueId: other.id,
        createdById: issue.creatorId,
        createdAt: new Date(Math.max(issue.createdAt, other.createdAt)),
      });
    }
  }
  for (const t of ds.teams) t.issueCounter = teamIssueCounters.get(t.id as string) ?? 0;

  // ---------------------------------------------------------------------------------
  // Comments
  // ---------------------------------------------------------------------------------
  const commentOrgCounts = distribute(
    size.comments,
    orgs.map((o) => o.issues.length || 1),
  );
  for (const org of orgs) {
    const target = commentOrgCounts[org.index] as number;
    if (org.issues.length === 0) continue;
    const byIssue = new Map<string, { id: string; createdAt: number }[]>();
    const created: Prisma.CommentCreateManyInput[] = [];
    for (let k = 0; k < target; k++) {
      // Skew toward a subset of "hot" issues for realistic long tails.
      const issue = rng.chance(0.3)
        ? (org.issues[
            k % Math.max(1, Math.floor(org.issues.length / 10))
          ] as OrgCtx['issues'][number])
        : rng.pick(org.issues);
      const team = org.teams.find((t) => t.id === issue.teamId) as OrgCtx['teams'][number];
      const authors = team.memberIds.filter((u) => org.writers.includes(u));
      const authorId = rng.pick(authors.length ? authors : org.writers);
      const existing = byIssue.get(issue.id) ?? [];
      const parent = existing.length && rng.chance(0.15) ? rng.pick(existing) : null;
      const floor = parent ? parent.createdAt : issue.createdAt;
      const at = between(floor + 60_000, Math.max(floor + 120_000, anchor - 60_000));
      const body = richParagraphs(rng, rng.int(1, 2));
      const id = rng.uuid(at);
      created.push({
        id,
        organizationId: org.id,
        issueId: issue.id,
        parentId: parent?.id ?? null,
        authorId,
        body: body as Prisma.InputJsonValue,
        bodyText: plainTextOf(body),
        createdAt: new Date(at),
        updatedAt: new Date(at),
      });
      if (!parent) existing.push({ id, createdAt: at });
      byIssue.set(issue.id, existing);
      if (rng.chance(0.1)) {
        for (const emoji of rng.sample(EMOJIS, rng.int(1, 2))) {
          const userId = rng.pick(org.writers);
          ds.commentReactions.push({
            id: rng.uuid(at + 1000),
            organizationId: org.id,
            commentId: id,
            userId,
            emoji,
            createdAt: new Date(at + 1000),
          });
        }
      }
      if (issue.assigneeId && issue.assigneeId !== authorId && rng.chance(0.25)) {
        ds.notifications.push({
          id: rng.uuid(at + 2000),
          organizationId: org.id,
          userId: issue.assigneeId,
          type: 'ISSUE_COMMENT',
          actorId: authorId,
          entityType: 'issue',
          entityId: issue.id,
          groupKey: `issue:${issue.id}`,
          data: {
            identifier: issue.identifier,
            title: issue.title,
            excerpt: plainTextOf(body).slice(0, 140),
          },
          readAt: rng.chance(0.6) ? new Date(at + DAY) : null,
          emailStatus: 'SKIPPED',
          createdAt: new Date(at + 2000),
        });
      }
    }
    // Parents must be inserted before replies.
    created.sort((a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime());
    for (const c of created) ds.comments.push(c);
  }
  // Dedupe reactions (same user/emoji on the same comment).
  ds.commentReactions = dedupeBy(
    ds.commentReactions,
    (r) => `${r.commentId}:${r.userId}:${r.emoji}`,
  );

  // ---------------------------------------------------------------------------------
  // Docs: spaces, pages, versions, databases
  // ---------------------------------------------------------------------------------
  for (const org of orgs) {
    const owner = org.members.find((m) => m.role === 'OWNER') as OrgCtx['members'][number];
    const admins = org.members.filter((m) => m.role === 'OWNER' || m.role === 'ADMIN');
    const spaceDefs = [
      { name: 'Engineering', icon: '🛠️', visibility: 'PUBLIC' as const },
      { name: 'Product', icon: '🧭', visibility: 'PUBLIC' as const },
      { name: 'Company', icon: '🏢', visibility: 'PUBLIC' as const },
      { name: 'Leadership', icon: '🔒', visibility: 'PRIVATE' as const },
    ];
    const spaces = spaceDefs.map((def) => {
      const at = org.createdAt + DAY;
      const id = rng.uuid(at);
      ds.spaces.push({
        id,
        organizationId: org.id,
        name: def.name,
        description: `${def.name} documentation`,
        icon: def.icon,
        visibility: def.visibility,
        createdById: owner.userId,
        createdAt: new Date(at),
        updatedAt: new Date(at),
      });
      if (def.visibility === 'PRIVATE') {
        for (const a of admins)
          ds.spaceMembers.push({
            organizationId: org.id,
            spaceId: id,
            userId: a.userId,
            role: a.role === 'OWNER' ? 'ADMIN' : 'EDITOR',
            createdAt: new Date(at),
          });
      }
      return { id, ...def };
    });
    // Guests get explicit access to the Product space (EDITOR) so guest flows are testable.
    const productSpace = spaces[1] as (typeof spaces)[number];
    for (const g of org.members.filter((m) => m.role === 'GUEST').slice(0, 5)) {
      ds.spaceMembers.push({
        organizationId: org.id,
        spaceId: productSpace.id,
        userId: g.userId,
        role: 'EDITOR',
        createdAt: new Date(org.createdAt + DAY),
      });
    }

    const docsBySpace = new Map<string, { id: string; depth: number }[]>();
    const docKeys = keysBetween(null, null, size.documentsPerOrg);
    for (let d = 0; d < size.documentsPerOrg; d++) {
      const space = d < DOC_TEMPLATES.length ? spaces[d % 3] : rng.pick(spaces);
      const s = space as (typeof spaces)[number];
      const siblings = docsBySpace.get(s.id) ?? [];
      const parent =
        siblings.length && rng.chance(0.4)
          ? rng.pick(siblings.filter((x) => x.depth < 3))
          : undefined;
      const tpl = DOC_TEMPLATES[d % DOC_TEMPLATES.length] as (typeof DOC_TEMPLATES)[number];
      const at = between(org.createdAt + 2 * DAY, anchor - DAY);
      const content = tpl.build(rng);
      const title = d < DOC_TEMPLATES.length ? tpl.title : `${tpl.title} ${d}`;
      const id = rng.uuid(at);
      const authorId =
        s.visibility === 'PRIVATE'
          ? owner.userId
          : (rng.pick(
              org.writers.filter((u) => org.members.find((m) => m.userId === u)?.role !== 'GUEST'),
            ) ?? owner.userId);
      ds.documents.push({
        id,
        organizationId: org.id,
        spaceId: s.id,
        parentId: parent?.id ?? null,
        kind: 'PAGE',
        title,
        icon: tpl.icon,
        content: content as Prisma.InputJsonValue,
        contentText: plainTextOf(content),
        sortOrder: docKeys[d] as string,
        createdById: authorId,
        lastEditedById: authorId,
        projectId: org.projects.length && rng.chance(0.15) ? rng.pick(org.projects).id : null,
        version: 1,
        createdAt: new Date(at),
        updatedAt: new Date(between(at, anchor)),
      });
      siblings.push({ id, depth: (parent?.depth ?? 0) + 1 });
      docsBySpace.set(s.id, siblings);
      if (rng.chance(0.3)) {
        for (let v = 1, nv = rng.int(1, 3); v <= nv; v++) {
          const vat = at + v * 3_600_000;
          ds.documentVersions.push({
            id: rng.uuid(vat),
            organizationId: org.id,
            documentId: id,
            version: v,
            title,
            content: content as Prisma.InputJsonValue,
            reason: v === nv ? 'MANUAL' : 'AUTOSAVE',
            createdById: authorId,
            createdAt: new Date(vat),
          });
        }
      }
      ds.activities.push({
        id: rng.uuid(at),
        organizationId: org.id,
        entityType: 'document',
        entityId: id,
        actorId: authorId,
        actorType: 'USER',
        action: 'document.created',
        changes: {},
        metadata: {},
        createdAt: new Date(at),
      });
    }

    // Databases (two per org): feedback tracker (public) and hiring pipeline (private).
    const dbDefs = [
      { title: 'Customer Feedback', icon: '💬', space: productSpace },
      { title: 'Hiring Pipeline', icon: '🧑‍💼', space: spaces[3] as (typeof spaces)[number] },
    ];
    for (const def of dbDefs) {
      const at = org.createdAt + 5 * DAY;
      const docId = rng.uuid(at);
      ds.documents.push({
        id: docId,
        organizationId: org.id,
        spaceId: def.space.id,
        parentId: null,
        kind: 'DATABASE',
        title: def.title,
        icon: def.icon,
        content: { type: 'doc', content: [] },
        contentText: '',
        sortOrder: `z${dbDefs.indexOf(def)}`,
        createdById: owner.userId,
        lastEditedById: owner.userId,
        createdAt: new Date(at),
        updatedAt: new Date(at),
      });
      const dbId = rng.uuid(at);
      ds.databases.push({
        id: dbId,
        organizationId: org.id,
        documentId: docId,
        createdAt: new Date(at),
      });
      const propKeys = keysBetween(null, null, 9);
      const prop = (
        name: string,
        type: Prisma.DatabasePropertyCreateManyInput['type'],
        config: Record<string, unknown>,
        i: number,
        isPrimary = false,
      ) => {
        const id = rng.uuid(at);
        ds.databaseProperties.push({
          id,
          organizationId: org.id,
          databaseId: dbId,
          name,
          type,
          config: config as Prisma.InputJsonValue,
          position: propKeys[i] as string,
          isPrimary,
          createdAt: new Date(at),
          updatedAt: new Date(at),
        });
        return id;
      };
      const statusOptions = [
        { id: 'new', name: 'New', color: 'gray' },
        { id: 'triaged', name: 'Triaged', color: 'blue' },
        { id: 'planned', name: 'Planned', color: 'purple' },
        { id: 'done', name: 'Done', color: 'green' },
      ];
      const tagOptions = [
        { id: 'ux', name: 'UX', color: 'pink' },
        { id: 'perf', name: 'Performance', color: 'orange' },
        { id: 'bug', name: 'Bug', color: 'red' },
        { id: 'idea', name: 'Idea', color: 'yellow' },
      ];
      const pName = prop('Name', 'TEXT', {}, 0, true);
      const pStatus = prop('Status', 'SELECT', { options: statusOptions }, 1);
      const pPriority = prop(
        'Priority',
        'SELECT',
        {
          options: [
            { id: 'p1', name: 'High', color: 'red' },
            { id: 'p2', name: 'Medium', color: 'yellow' },
            { id: 'p3', name: 'Low', color: 'gray' },
          ],
        },
        2,
      );
      const pTags = prop('Tags', 'MULTI_SELECT', { options: tagOptions }, 3);
      const pScore = prop('Score', 'NUMBER', { format: 'number' }, 4);
      const pDue = prop('Due', 'DATE', { includeTime: false }, 5);
      const pDone = prop('Done', 'CHECKBOX', {}, 6);
      const pOwner = prop('Owner', 'PERSON', {}, 7);
      const pLink = prop('Link', 'URL', {}, 8);
      const rowKeys = keysBetween(null, null, size.databaseRowsPerDatabase);
      for (let r = 0; r < size.databaseRowsPerDatabase; r++) {
        const rat = between(at, anchor);
        const values: Record<string, unknown> = {
          [pName]:
            def.title === 'Hiring Pipeline'
              ? `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`
              : issueTitle(rng),
          [pStatus]: rng.pick(statusOptions).id,
          [pPriority]: rng.pick(['p1', 'p2', 'p3']),
          [pTags]: rng.sample(tagOptions, rng.int(0, 2)).map((t) => t.id),
          [pScore]: rng.int(1, 100),
          [pDone]: rng.chance(0.3),
          [pOwner]: [rng.pick(org.members).userId],
        };
        if (rng.chance(0.6))
          values[pDue] = isoDate(anchor + rng.int(-20, 40) * DAY)
            .toISOString()
            .slice(0, 10);
        if (rng.chance(0.4)) values[pLink] = `https://example.com/feedback/${r}`;
        if ((values[pTags] as unknown[]).length === 0) delete values[pTags];
        ds.databaseRows.push({
          id: rng.uuid(rat),
          organizationId: org.id,
          databaseId: dbId,
          values: values as Prisma.InputJsonValue,
          position: rowKeys[r] as string,
          createdById: owner.userId,
          createdAt: new Date(rat),
          updatedAt: new Date(rat),
        });
      }
      const viewKeys = keysBetween(null, null, 2);
      ds.databaseViews.push({
        id: rng.uuid(at),
        organizationId: org.id,
        databaseId: dbId,
        name: 'All',
        type: 'TABLE',
        config: {
          conjunction: 'and',
          filters: [],
          sorts: [{ propertyId: pScore, direction: 'desc' }],
          hiddenPropertyIds: [],
          propertyOrder: [],
          propertyWidths: {},
          groupByPropertyId: null,
        },
        position: viewKeys[0] as string,
        createdAt: new Date(at),
        updatedAt: new Date(at),
      });
      ds.databaseViews.push({
        id: rng.uuid(at),
        organizationId: org.id,
        databaseId: dbId,
        name: 'By status',
        type: 'BOARD',
        config: {
          conjunction: 'and',
          filters: [],
          sorts: [],
          hiddenPropertyIds: [pLink],
          propertyOrder: [],
          propertyWidths: {},
          groupByPropertyId: pStatus,
        },
        position: viewKeys[1] as string,
        createdAt: new Date(at),
        updatedAt: new Date(at),
      });
    }
  }

  // ---------------------------------------------------------------------------------
  // Chat
  // ---------------------------------------------------------------------------------
  const messageOrgCounts = distribute(
    size.messages,
    orgs.map((o) => o.members.length || 1),
  );
  for (const org of orgs) {
    const at = org.createdAt + DAY;
    const owner = org.members.find((m) => m.role === 'OWNER') as OrgCtx['members'][number];
    const channels: { id: string; memberIds: string[]; weight: number; isDirect: boolean }[] = [];
    const addChannel = (
      type: 'PUBLIC' | 'PRIVATE' | 'DM' | 'GROUP_DM',
      name: string | null,
      memberIds: string[],
      weight: number,
    ) => {
      const id = rng.uuid(at);
      const unique = [...new Set(memberIds)];
      const dmKey = type === 'DM' || type === 'GROUP_DM' ? [...unique].sort().join(':') : null;
      ds.channels.push({
        id,
        organizationId: org.id,
        type,
        name,
        nameKey: name,
        topic: name ? `Discussion about ${name}` : null,
        dmKey,
        createdById: unique[0] ?? owner.userId,
        createdAt: new Date(at),
        updatedAt: new Date(at),
      });
      channels.push({ id, memberIds: unique, weight, isDirect: dmKey !== null });
      unique.forEach((userId, i) =>
        ds.channelMembers.push({
          id: rng.uuid(at),
          organizationId: org.id,
          channelId: id,
          userId,
          role: i === 0 && name ? 'OWNER' : 'MEMBER',
          joinedAt: new Date(at),
        }),
      );
    };
    const all = org.members.map((m) => m.userId);
    const nonGuests = org.members.filter((m) => m.role !== 'GUEST').map((m) => m.userId);
    addChannel('PUBLIC', CHANNEL_NAMES[0] as string, [owner.userId, ...all], 5);
    addChannel(
      'PUBLIC',
      CHANNEL_NAMES[1] as string,
      [owner.userId, ...nonGuests.filter(() => rng.chance(0.7))],
      2,
    );
    addChannel('PUBLIC', CHANNEL_NAMES[2] as string, [owner.userId, ...nonGuests], 0.5);
    for (const team of org.teams.slice(0, 5)) {
      const name = slugify(team.name).slice(0, 70) || team.key.toLowerCase();
      if (
        channels.length < 20 &&
        !ds.channels.some((c) => c.organizationId === org.id && c.nameKey === name)
      ) {
        addChannel(
          team.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
          name,
          [team.leadId, ...team.memberIds],
          2,
        );
      }
    }
    const admins = org.members
      .filter((m) => m.role === 'OWNER' || m.role === 'ADMIN')
      .map((m) => m.userId);
    addChannel('PRIVATE', 'leadership', [owner.userId, ...admins], 1);
    const writers = org.writers;
    for (let k = 0; k < Math.min(5, Math.floor(writers.length / 2)); k++) {
      const a = writers[(k * 2) % writers.length] as string;
      const b = writers[(k * 2 + 1) % writers.length] as string;
      const key = [a, b].sort().join(':');
      if (a !== b && !ds.channels.some((c) => c.organizationId === org.id && c.dmKey === key))
        addChannel('DM', null, [a, b], 1);
    }
    if (writers.length >= 3) addChannel('GROUP_DM', null, writers.slice(0, 3), 0.5);

    const perChannel = distribute(
      messageOrgCounts[org.index] as number,
      channels.map((c) => c.weight),
    );
    channels.forEach((channel, ci) => {
      const n = perChannel[ci] as number;
      const posters = channel.memberIds.filter((u) => writers.includes(u));
      if (n === 0 || posters.length === 0) return;
      let seq = 0;
      const start = anchor - 60 * DAY;
      const step = (anchor - start) / (n + 1);
      let t = start;
      let lastAt = start;
      const channelMessages: Prisma.MessageCreateManyInput[] = [];
      const roots: {
        id: string;
        at: number;
        authorId: string;
        replies: number;
        lastReplyAt: number | null;
        repliers: Set<string>;
      }[] = [];
      for (let k = 0; k < n; k++) {
        t += step * (0.5 + rng.next());
        const authorId = rng.pick(posters);
        const root = roots.length > 5 && rng.chance(0.12) ? rng.pick(roots.slice(-30)) : null;
        const mention = rng.chance(0.08) ? rng.pick(channel.memberIds) : null;
        const body =
          mention && mention !== authorId ? `<@${mention}> ${chatLine(rng)}` : chatLine(rng);
        const at2 = Math.max(t, (root?.at ?? 0) + 1000);
        seq++;
        const id = rng.uuid(at2);
        channelMessages.push({
          id,
          organizationId: org.id,
          channelId: channel.id,
          seq,
          authorId,
          body,
          mentions: mention && mention !== authorId ? [mention] : [],
          parentId: root?.id ?? null,
          createdAt: new Date(at2),
          updatedAt: new Date(at2),
          pinnedAt: !root && rng.chance(0.004) ? new Date(at2 + 60_000) : null,
        });
        lastAt = Math.max(lastAt, at2);
        if (root) {
          root.replies++;
          root.lastReplyAt = at2;
          root.repliers.add(authorId);
        } else {
          roots.push({
            id,
            at: at2,
            authorId,
            replies: 0,
            lastReplyAt: null,
            repliers: new Set([authorId]),
          });
        }
        if (mention && mention !== authorId && rng.chance(0.6)) {
          ds.notifications.push({
            id: rng.uuid(at2 + 500),
            organizationId: org.id,
            userId: mention,
            type: 'MENTIONED',
            actorId: authorId,
            entityType: 'message',
            entityId: id,
            groupKey: `channel:${channel.id}`,
            data: { channelId: channel.id, excerpt: body.slice(0, 140) },
            readAt: rng.chance(0.6) ? new Date(at2 + DAY) : null,
            emailStatus: 'SKIPPED',
            createdAt: new Date(at2 + 500),
          });
        }
        if (rng.chance(0.12)) {
          for (const emoji of rng.sample(EMOJIS, rng.int(1, 2))) {
            ds.messageReactions.push({
              id: rng.uuid(at2 + 2000),
              organizationId: org.id,
              messageId: id,
              userId: rng.pick(channel.memberIds),
              emoji,
              createdAt: new Date(at2 + 2000),
            });
          }
        }
      }
      // Denormalized counters.
      const rootsById = new Map(roots.map((r) => [r.id, r]));
      for (const m of channelMessages) {
        const r = rootsById.get(m.id as string);
        if (r && r.replies > 0) {
          m.replyCount = r.replies;
          m.lastReplyAt = r.lastReplyAt ? new Date(r.lastReplyAt) : null;
          for (const userId of r.repliers)
            ds.threadSubscriptions.push({
              organizationId: org.id,
              messageId: r.id,
              userId,
              createdAt: new Date(r.at),
            });
        }
      }
      for (const m of channelMessages) ds.messages.push(m);
      const ch = ds.channels.find((c) => c.id === channel.id) as Prisma.ChannelCreateManyInput;
      ch.messageSeq = seq;
      ch.lastMessageAt = new Date(lastAt);
      for (const cm of ds.channelMembers) {
        if (cm.channelId !== channel.id) continue;
        const behind = rng.chance(0.35) ? rng.int(1, Math.min(25, seq)) : 0;
        cm.lastReadSeq = Math.max(0, seq - behind);
        cm.lastReadAt = new Date(lastAt);
      }
    });
  }
  ds.messageReactions = dedupeBy(
    ds.messageReactions,
    (r) => `${r.messageId}:${r.userId}:${r.emoji}`,
  );
  ds.threadSubscriptions = dedupeBy(ds.threadSubscriptions, (s) => `${s.messageId}:${s.userId}`);

  // Notifications: trim/pad to the target size deterministically (sorted by time).
  ds.notifications.sort(
    (a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime(),
  );
  if (ds.notifications.length > size.notifications) {
    const keep = new Set(
      rng.sample(
        ds.notifications.map((_, i) => i),
        size.notifications,
      ),
    );
    ds.notifications = ds.notifications.filter((_, i) => keep.has(i));
  }

  // ---------------------------------------------------------------------------------
  // Platform records: audit, automations, views, favorites, dashboards
  // ---------------------------------------------------------------------------------
  for (const org of orgs) {
    const owner = org.members.find((m) => m.role === 'OWNER') as OrgCtx['members'][number];
    const audit = (
      action: string,
      actorId: string | null,
      at: number,
      targetType: string | null,
      targetId: string | null,
      metadata: Record<string, unknown> = {},
    ) =>
      ds.auditLogs.push({
        id: rng.uuid(at),
        organizationId: org.id,
        actorId,
        actorType: 'USER',
        action,
        targetType,
        targetId,
        ipAddress: '203.0.113.' + rng.int(1, 254),
        metadata: metadata as Prisma.InputJsonValue,
        createdAt: new Date(at),
      });
    audit('org.created', owner.userId, org.createdAt, 'organization', org.id);
    for (const m of org.members)
      if (m.userId !== owner.userId)
        audit('member.joined', m.userId, org.createdAt + DAY, 'user', m.userId, { role: m.role });
    audit('org.settings_updated', owner.userId, org.createdAt + 3 * DAY, 'organization', org.id, {
      fields: ['membersCanInvite'],
    });

    const eng = org.teams[0];
    ds.automationRules.push({
      id: rng.uuid(org.createdAt + 4 * DAY),
      organizationId: org.id,
      teamId: null,
      name: 'Notify watchers when done',
      description: 'Let everyone following an issue know when it ships.',
      enabled: true,
      definition: {
        trigger: { type: 'issue.status_changed', toStateType: 'COMPLETED' },
        conditions: [],
        actions: [{ type: 'notify_watchers', message: 'This issue is done 🎉' }],
      },
      createdById: owner.userId,
      createdAt: new Date(org.createdAt + 4 * DAY),
      updatedAt: new Date(org.createdAt + 4 * DAY),
    });
    if (eng) {
      ds.automationRules.push({
        id: rng.uuid(org.createdAt + 4 * DAY),
        organizationId: org.id,
        teamId: eng.id,
        name: 'Urgent issues go to the team lead',
        description: null,
        enabled: true,
        definition: {
          trigger: { type: 'issue.priority_changed', toPriority: 1 },
          conditions: [{ field: 'assigneeId', op: 'is_empty' }],
          actions: [{ type: 'assign', target: 'TEAM_LEAD' }],
        },
        createdById: owner.userId,
        createdAt: new Date(org.createdAt + 4 * DAY),
        updatedAt: new Date(org.createdAt + 4 * DAY),
      });
    }

    const viewCfg = (filter: Prisma.InputJsonObject, layout: string): Prisma.InputJsonObject => ({
      filter,
      sort: 'priority',
      direction: 'asc',
      groupBy: 'state',
      layout,
      columns: ['identifier', 'title', 'status', 'priority', 'assignee', 'labels', 'dueDate'],
    });
    ds.savedViews.push({
      id: rng.uuid(org.createdAt + 5 * DAY),
      organizationId: org.id,
      ownerId: owner.userId,
      teamId: null,
      name: 'My open issues',
      shared: false,
      config: viewCfg({ assigneeIds: ['me'], stateTypes: ['UNSTARTED', 'STARTED'] }, 'list'),
      createdAt: new Date(org.createdAt + 5 * DAY),
      updatedAt: new Date(org.createdAt + 5 * DAY),
    });
    if (eng)
      ds.savedViews.push({
        id: rng.uuid(org.createdAt + 5 * DAY),
        organizationId: org.id,
        ownerId: owner.userId,
        teamId: eng.id,
        name: 'Urgent & high',
        shared: true,
        config: viewCfg({ teamIds: [eng.id], priorities: [1, 2] }, 'board'),
        createdAt: new Date(org.createdAt + 5 * DAY),
        updatedAt: new Date(org.createdAt + 5 * DAY),
      });

    const favKeys = keysBetween(null, null, 3);
    const firstProject = org.projects[0];
    if (firstProject)
      ds.favorites.push({
        id: rng.uuid(org.createdAt),
        organizationId: org.id,
        userId: owner.userId,
        projectId: firstProject.id,
        sortOrder: favKeys[0] as string,
        createdAt: new Date(org.createdAt + 6 * DAY),
      });
    const firstDoc = ds.documents.find((d) => d.organizationId === org.id && d.kind === 'PAGE');
    if (firstDoc)
      ds.favorites.push({
        id: rng.uuid(org.createdAt),
        organizationId: org.id,
        userId: owner.userId,
        documentId: firstDoc.id as string,
        sortOrder: favKeys[1] as string,
        createdAt: new Date(org.createdAt + 6 * DAY),
      });

    ds.dashboards.push({
      id: rng.uuid(org.createdAt + 6 * DAY),
      organizationId: org.id,
      ownerId: owner.userId,
      name: 'Team health',
      shared: true,
      widgets: [
        {
          id: 'w1',
          type: 'issues_by_state',
          teamId: eng?.id ?? null,
          projectId: null,
          days: 30,
          x: 0,
          y: 0,
          w: 6,
          h: 4,
        },
        {
          id: 'w2',
          type: 'created_vs_completed',
          teamId: eng?.id ?? null,
          projectId: null,
          days: 30,
          x: 6,
          y: 0,
          w: 6,
          h: 4,
        },
        {
          id: 'w3',
          type: 'issues_by_assignee',
          teamId: eng?.id ?? null,
          projectId: null,
          days: 30,
          x: 0,
          y: 4,
          w: 6,
          h: 4,
        },
        {
          id: 'w4',
          type: 'project_progress',
          teamId: null,
          projectId: firstProject?.id ?? null,
          days: 30,
          x: 6,
          y: 4,
          w: 6,
          h: 4,
        },
      ],
      createdAt: new Date(org.createdAt + 6 * DAY),
      updatedAt: new Date(org.createdAt + 6 * DAY),
    });
  }

  return ds;
}

function dedupeBy<T>(rows: T[], key: (row: T) => string): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = key(r);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function datasetCounts(ds: Dataset): Record<string, number> {
  return Object.fromEntries(Object.entries(ds).map(([k, v]) => [k, (v as unknown[]).length]));
}

export type { RichNode };
