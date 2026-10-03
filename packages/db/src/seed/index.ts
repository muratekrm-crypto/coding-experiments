import { sql } from 'drizzle-orm';
import { hash } from '@node-rs/argon2';
import {
  DEFAULT_WORKFLOW,
  suggestTeamKey,
  textToDoc,
  extractPlainText,
  type OrgRole,
} from '@nexus/shared';
import type { Database } from '../client';
import * as s from '../schema';
import { Rng } from './random';
import {
  CHANNEL_NAMES,
  COMPANY_WORDS,
  DOC_TITLES,
  FIRST_NAMES,
  LABEL_DEFS,
  LAST_NAMES,
  PROJECT_NAMES,
  TEAM_NAMES,
  issueTitle,
  paragraph,
} from './text';

/**
 * Deterministic seed generator.
 *
 *   small  — default for development: 2 orgs, a dozen users, a few hundred issues (seconds).
 *   medium — realistic demo/staging volume.
 *   large  — benchmark volume (25 orgs, 500 users, 150 teams, 500 projects, 20k issues,
 *            50k comments, 100k messages, 10k notifications). Opt-in only.
 *
 * Demo accounts (password DEMO_PASSWORD, local use only):
 *   owner@nexus.test, admin@nexus.test, member@nexus.test, guest@nexus.test, viewer@nexus.test
 * member@nexus.test also belongs to the second organization (org switching).
 */
export const DEMO_PASSWORD = 'nexus-demo-password';

export const SEED_SIZES = {
  small: {
    orgs: 2,
    users: 14,
    teams: 6,
    projects: 10,
    issues: 300,
    comments: 600,
    messages: 800,
    notifications: 200,
    docsPerOrg: 10,
    rowsPerDatabase: 25,
  },
  medium: {
    orgs: 5,
    users: 80,
    teams: 25,
    projects: 60,
    issues: 4_000,
    comments: 8_000,
    messages: 15_000,
    notifications: 2_000,
    docsPerOrg: 25,
    rowsPerDatabase: 120,
  },
  large: {
    orgs: 25,
    users: 500,
    teams: 150,
    projects: 500,
    issues: 20_000,
    comments: 50_000,
    messages: 100_000,
    notifications: 10_000,
    docsPerOrg: 40,
    rowsPerDatabase: 300,
  },
} as const;
export type SeedSize = keyof typeof SEED_SIZES;

const BASE_MS = Date.UTC(2026, 0, 5, 9, 0, 0);
const SPAN_MS = 260 * 24 * 3600 * 1000;
const DAY = 24 * 3600 * 1000;

type Row = Record<string, unknown>;

/** Insert rows in chunks that stay below Postgres' 65k bind-parameter limit. */
async function insertChunked(
  db: Database,
  table: Parameters<Database['insert']>[0],
  rows: Row[],
  log: (m: string) => void,
  label: string,
) {
  if (rows.length === 0) return;
  const columns = Object.keys(rows[0]!).length || 1;
  const chunk = Math.max(1, Math.floor(60_000 / columns));
  for (let i = 0; i < rows.length; i += chunk) {
    await db.insert(table).values(rows.slice(i, i + chunk) as never);
  }
  log(`  ${label}: ${rows.length}`);
}

function dateOnly(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export interface SeedResult {
  counts: Record<string, number>;
  durationMs: number;
}

export async function seed(
  db: Database,
  options: { size: SeedSize; seed?: number; log?: (m: string) => void },
): Promise<SeedResult> {
  const log = options.log ?? (() => undefined);
  const cfg = SEED_SIZES[options.size];
  const rng = new Rng(options.seed ?? 20260105);
  const started = Date.now();
  const t = (offsetMs: number) => new Date(BASE_MS + offsetMs);
  const randTime = (from = 0, to = SPAN_MS) => rng.int(from, to);
  const id = (ms: number) => rng.uuid(BASE_MS + ms);

  const countRows = (await db.execute(sql`select count(*)::int as count from users`))
    .rows as Array<{ count: number }>;
  const existing = countRows[0]?.count ?? 0;
  if (existing > 0) throw new Error('Database is not empty — run with --reset to recreate it');

  const passwordHash = await hash(DEMO_PASSWORD, {
    algorithm: 2,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  // ------------------------------------------------------------------ users
  const users: Row[] = [];
  const demoRoles: OrgRole[] = ['owner', 'admin', 'member', 'guest', 'viewer'];
  for (const role of demoRoles) {
    const created = randTime(0, 5 * DAY);
    users.push({
      id: id(created),
      email: `${role}@nexus.test`,
      name: `${role[0]!.toUpperCase()}${role.slice(1)} Demo`,
      passwordHash,
      passwordChangedAt: t(created),
      emailVerifiedAt: t(created),
      locale: role === 'member' ? 'tr' : 'en',
      timezone: rng.pick(['UTC', 'Europe/Istanbul', 'America/New_York', 'Asia/Tokyo']),
      createdAt: t(created),
      updatedAt: t(created),
    });
  }
  for (let i = users.length; i < cfg.users; i++) {
    const first = rng.pick(FIRST_NAMES);
    const last = rng.pick(LAST_NAMES);
    const created = randTime(0, SPAN_MS / 2);
    users.push({
      id: id(created),
      email:
        `${first}.${last}.${i}`
          .toLowerCase()
          .normalize('NFKD')
          .replace(/[^a-z0-9.]/g, '') + '@example.test',
      name: `${first} ${last}`,
      passwordHash,
      passwordChangedAt: t(created),
      emailVerifiedAt: rng.bool(0.95) ? t(created) : null,
      locale: rng.bool(0.25) ? 'tr' : 'en',
      timezone: rng.pick([
        'UTC',
        'Europe/Istanbul',
        'Europe/Berlin',
        'America/New_York',
        'America/Los_Angeles',
        'Asia/Tokyo',
        'Australia/Sydney',
      ]),
      theme: rng.pick(['system', 'light', 'dark']),
      createdAt: t(created),
      updatedAt: t(created),
    });
  }

  // ------------------------------------------------------------------ orgs & memberships
  const orgs: Row[] = [];
  const memberships: Row[] = [];
  const orgMembers = new Map<string, Array<{ userId: string; role: OrgRole }>>();
  const settings = {
    allowMemberInvites: false,
    defaultLocale: 'en',
    invitationTtlDays: 7,
    allowedEmailDomains: [],
  };
  for (let o = 0; o < cfg.orgs; o++) {
    const created = randTime(0, 3 * DAY);
    const name =
      o < COMPANY_WORDS.length
        ? `${COMPANY_WORDS[o]}${o === 0 ? ' Inc' : ''}`
        : `${rng.pick(COMPANY_WORDS)} ${o}`;
    const orgId = id(created);
    orgs.push({
      id: orgId,
      name,
      slug: name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
      icon: rng.pick(['🚀', '🏢', '⚡', '🌍', '🧪', '🛠️']),
      settings,
      createdById: null,
      createdAt: t(created),
      updatedAt: t(created),
    });
    const members: Array<{ userId: string; role: OrgRole }> = [];
    if (o === 0)
      demoRoles.forEach((role, i) => members.push({ userId: users[i]!.id as string, role }));
    else if (o === 1) members.push({ userId: users[2]!.id as string, role: 'member' });
    const pool = users.slice(demoRoles.length);
    const size = Math.max(3, Math.round(pool.length / Math.max(1, cfg.orgs - 1)) + rng.int(0, 5));
    for (const u of rng.sample(pool, Math.min(pool.length, size))) {
      const role: OrgRole = members.some((m) => m.role === 'owner')
        ? rng.pick(['admin', 'member', 'member', 'member', 'member', 'guest', 'viewer'])
        : 'owner';
      members.push({ userId: u.id as string, role });
    }
    orgMembers.set(orgId, members);
    orgs[o]!.createdById = members.find((m) => m.role === 'owner')!.userId;
    for (const m of members)
      memberships.push({
        id: id(created + 1000),
        organizationId: orgId,
        userId: m.userId,
        role: m.role,
        createdAt: t(created + rng.int(0, 20 * DAY)),
        updatedAt: t(created),
      });
  }

  // ------------------------------------------------------------------ teams, workflow, labels
  const teams: Row[] = [];
  const teamMembers: Row[] = [];
  const states: Row[] = [];
  const labels: Row[] = [];
  const teamsByOrg = new Map<
    string,
    Array<{
      id: string;
      key: string;
      memberIds: string[];
      states: Array<{ id: string; type: string }>;
      labelIds: string[];
    }>
  >();
  const orgLabelIds = new Map<string, string[]>();
  for (let i = 0; i < cfg.teams; i++) {
    const org = orgs[i % orgs.length]!;
    const orgId = org.id as string;
    const list = teamsByOrg.get(orgId) ?? [];
    const baseName = TEAM_NAMES[Math.floor(i / orgs.length) % TEAM_NAMES.length]!;
    const name = list.some((x) => x.key === suggestTeamKey(baseName))
      ? `${baseName} ${i}`
      : baseName;
    let key =
      suggestTeamKey(name)
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5) || 'TEAM';
    if (!/^[A-Z]/.test(key)) key = `T${key}`.slice(0, 5);
    while (list.some((x) => x.key === key)) key = `${key.slice(0, 4)}${rng.int(0, 9)}`;
    const created = randTime(0, 10 * DAY);
    const teamId = id(created);
    teams.push({
      id: teamId,
      organizationId: orgId,
      name,
      key,
      visibility: rng.bool(0.15) ? 'private' : 'public',
      color: rng.pick(['#4f4fc4', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899']),
      icon: rng.pick(['⚙️', '📱', '🎨', '🔒', '📈', '🧭']),
      createdAt: t(created),
      updatedAt: t(created),
    });
    const members = orgMembers.get(orgId)!;
    const nonViewers = members.filter((m) => m.role !== 'viewer');
    const chosen = rng.sample(nonViewers, Math.min(nonViewers.length, rng.int(3, 12)));
    if (i < orgs.length) for (const m of members) if (!chosen.includes(m)) chosen.push(m); // first team per org: everyone
    const lead = chosen.find((m) => m.role !== 'guest' && m.role !== 'viewer');
    for (const m of chosen)
      teamMembers.push({
        teamId,
        userId: m.userId,
        organizationId: orgId,
        role: m === lead ? 'lead' : 'member',
        createdAt: t(created),
      });
    const teamStates = DEFAULT_WORKFLOW.map((w) => ({
      id: id(created + 5),
      type: w.type,
      name: w.name,
      color: w.color,
      position: w.position,
      isDefault: w.isDefault,
    }));
    for (const st of teamStates)
      states.push({
        id: st.id,
        organizationId: orgId,
        teamId,
        name: st.name,
        type: st.type,
        color: st.color,
        position: st.position,
        isDefault: st.isDefault,
        createdAt: t(created),
        updatedAt: t(created),
      });
    const teamLabelIds: string[] = [];
    for (const [lname, color] of rng.sample(LABEL_DEFS, 3)) {
      const lid = id(created + 7);
      labels.push({
        id: lid,
        organizationId: orgId,
        teamId,
        name: lname,
        color,
        createdAt: t(created),
      });
      teamLabelIds.push(lid);
    }
    list.push({
      id: teamId,
      key,
      memberIds: chosen.map((m) => m.userId),
      states: teamStates.map((x) => ({ id: x.id, type: x.type })),
      labelIds: teamLabelIds,
    });
    teamsByOrg.set(orgId, list);
  }
  for (const org of orgs) {
    const ids: string[] = [];
    for (const [lname, color] of LABEL_DEFS.slice(0, 5)) {
      const lid = id(1000);
      labels.push({
        id: lid,
        organizationId: org.id,
        teamId: null,
        name: `${lname} (org)`,
        color,
        createdAt: t(0),
      });
      ids.push(lid);
    }
    orgLabelIds.set(org.id as string, ids);
  }

  // ------------------------------------------------------------------ projects
  const projects: Row[] = [];
  const projectTeams: Row[] = [];
  const projectMembers: Row[] = [];
  const milestones: Row[] = [];
  const projectUpdates: Row[] = [];
  const projectsByOrg = new Map<
    string,
    Array<{ id: string; teamIds: string[]; milestoneIds: string[] }>
  >();
  for (let i = 0; i < cfg.projects; i++) {
    const org = orgs[i % orgs.length]!;
    const orgId = org.id as string;
    const orgTeams = teamsByOrg.get(orgId)!;
    const created = randTime(5 * DAY, SPAN_MS * 0.7);
    const pid = id(created);
    const status = rng.pick([
      'planned',
      'started',
      'started',
      'started',
      'paused',
      'completed',
      'canceled',
    ] as const);
    const start = BASE_MS + created + rng.int(0, 20) * DAY;
    const target = start + rng.int(14, 120) * DAY;
    const members = orgMembers.get(orgId)!.filter((m) => m.role !== 'viewer' && m.role !== 'guest');
    const lead = rng.pick(members);
    const descText = paragraph(rng, 2, 4);
    projects.push({
      id: pid,
      organizationId: orgId,
      name: `${PROJECT_NAMES[i % PROJECT_NAMES.length]}${i >= PROJECT_NAMES.length ? ` ${Math.floor(i / PROJECT_NAMES.length) + 1}` : ''}`,
      description: textToDoc(descText),
      descriptionText: descText,
      icon: rng.pick(['🎯', '🚢', '🧩', '📦', '🛰️']),
      color: rng.pick(['#4f4fc4', '#0ea5e9', '#f59e0b']),
      status,
      health:
        status === 'started' ? rng.pick(['on_track', 'on_track', 'at_risk', 'off_track']) : null,
      leadId: lead.userId,
      startDate: dateOnly(start),
      targetDate: dateOnly(target),
      createdById: lead.userId,
      createdAt: t(created),
      updatedAt: t(created + DAY),
      completedAt: status === 'completed' ? new Date(target) : null,
    });
    const pTeams = rng.sample(orgTeams, rng.int(1, Math.min(2, orgTeams.length)));
    for (const tm of pTeams)
      projectTeams.push({ projectId: pid, teamId: tm.id, organizationId: orgId });
    for (const m of rng.sample(members, Math.min(members.length, rng.int(1, 5))))
      projectMembers.push({
        projectId: pid,
        userId: m.userId,
        organizationId: orgId,
        createdAt: t(created),
      });
    const msIds: string[] = [];
    for (let k = 0; k < rng.int(0, 3); k++) {
      const mid = id(created + k);
      msIds.push(mid);
      milestones.push({
        id: mid,
        organizationId: orgId,
        projectId: pid,
        name: `Milestone ${k + 1}`,
        targetDate: dateOnly(start + (k + 1) * ((target - start) / 4)),
        position: k,
        createdAt: t(created),
        updatedAt: t(created),
      });
    }
    for (let k = 0; k < rng.int(0, 2); k++) {
      const body = paragraph(rng, 1, 3);
      projectUpdates.push({
        id: id(created + DAY * (k + 1)),
        organizationId: orgId,
        projectId: pid,
        authorId: lead.userId,
        health: rng.pick(['on_track', 'at_risk', 'off_track']),
        body: textToDoc(body),
        bodyText: body,
        createdAt: t(created + DAY * (k + 2)),
        updatedAt: t(created + DAY * (k + 2)),
      });
    }
    const list = projectsByOrg.get(orgId) ?? [];
    list.push({ id: pid, teamIds: pTeams.map((x) => x.id), milestoneIds: msIds });
    projectsByOrg.set(orgId, list);
  }

  // ------------------------------------------------------------------ issues
  const issues: Row[] = [];
  const issueLabels: Row[] = [];
  const relations: Row[] = [];
  const subscribers: Row[] = [];
  const activities: Row[] = [];
  const attachments: Row[] = [];
  const counters = new Map<string, number>();
  const issuesByOrg = new Map<string, Array<{ id: string; teamId: string }>>();
  const stateWeights = [
    'backlog',
    'backlog',
    'unstarted',
    'unstarted',
    'started',
    'started',
    'started',
    'completed',
    'completed',
    'completed',
    'canceled',
  ];
  const allTeams = [...teamsByOrg.entries()].flatMap(([orgId, ts]) =>
    ts.map((tm) => ({ orgId, tm })),
  );
  for (let i = 0; i < cfg.issues; i++) {
    const { orgId, tm } = rng.pickSkewed(allTeams, 1.3);
    const created = randTime(5 * DAY, SPAN_MS);
    const iid = id(created);
    const number = (counters.get(tm.id) ?? 0) + 1;
    counters.set(tm.id, number);
    const wantType = rng.pick(stateWeights);
    const candidates = tm.states.filter((st) => st.type === wantType);
    const state = rng.pick(candidates.length ? candidates : tm.states);
    const assignee = rng.bool(0.75) ? rng.pick(tm.memberIds) : null;
    const creator = rng.pick(tm.memberIds);
    const orgProjects = (projectsByOrg.get(orgId) ?? []).filter((p) => p.teamIds.includes(tm.id));
    const project = orgProjects.length && rng.bool(0.6) ? rng.pick(orgProjects) : null;
    const desc = paragraph(rng, 1, 4);
    const due = rng.bool(0.4) ? BASE_MS + created + rng.int(-5, 40) * DAY : null;
    const orgIssues = issuesByOrg.get(orgId) ?? [];
    const sameTeam = orgIssues.filter((x) => x.teamId === tm.id);
    const parent = sameTeam.length && rng.bool(0.08) ? rng.pick(sameTeam.slice(-50)) : null;
    const updated = Math.min(SPAN_MS, created + rng.int(0, 30) * DAY);
    issues.push({
      id: iid,
      organizationId: orgId,
      teamId: tm.id,
      number,
      title: issueTitle(rng),
      description: textToDoc(desc),
      descriptionText: extractPlainText(textToDoc(desc)),
      stateId: state.id,
      priority: rng.pick([0, 1, 2, 2, 3, 3, 3, 4]),
      assigneeId: assignee,
      creatorId: creator,
      projectId: project?.id ?? null,
      milestoneId:
        project && project.milestoneIds.length && rng.bool(0.5)
          ? rng.pick(project.milestoneIds)
          : null,
      parentId: parent?.id ?? null,
      estimate: rng.bool(0.6) ? rng.pick([1, 2, 3, 5, 8]) : null,
      dueDate: due ? dateOnly(due) : null,
      sortOrder: i,
      version: 1,
      startedAt: state.type === 'started' || state.type === 'completed' ? t(created + DAY) : null,
      completedAt: state.type === 'completed' ? t(updated) : null,
      canceledAt: state.type === 'canceled' ? t(updated) : null,
      archivedAt: null,
      createdAt: t(created),
      updatedAt: t(updated),
    });
    orgIssues.push({ id: iid, teamId: tm.id });
    issuesByOrg.set(orgId, orgIssues);
    const pool = [...tm.labelIds, ...(orgLabelIds.get(orgId) ?? [])];
    for (const lid of rng.sample(pool, rng.int(0, 3)))
      issueLabels.push({ issueId: iid, labelId: lid, organizationId: orgId });
    subscribers.push({
      issueId: iid,
      userId: creator,
      organizationId: orgId,
      createdAt: t(created),
    });
    if (assignee && assignee !== creator)
      subscribers.push({
        issueId: iid,
        userId: assignee,
        organizationId: orgId,
        createdAt: t(created),
      });
    activities.push({
      id: id(created),
      organizationId: orgId,
      actorType: 'user',
      actorId: creator,
      entityType: 'issue',
      entityId: iid,
      projectId: project?.id ?? null,
      teamId: tm.id,
      action: 'created',
      changes: {},
      createdAt: t(created),
    });
    if (state.type !== 'backlog')
      activities.push({
        id: id(updated),
        organizationId: orgId,
        actorType: 'user',
        actorId: assignee ?? creator,
        entityType: 'issue',
        entityId: iid,
        projectId: project?.id ?? null,
        teamId: tm.id,
        action: 'updated',
        changes: { stateId: { from: tm.states[0]!.id, to: state.id } },
        createdAt: t(updated),
      });
    if (orgIssues.length > 2 && rng.bool(0.05)) {
      const other = rng.pick(orgIssues.slice(0, -1));
      relations.push({
        id: id(created),
        organizationId: orgId,
        issueId: other.id,
        relatedIssueId: iid,
        type: rng.pick(['blocks', 'relates']),
        createdById: creator,
        createdAt: t(created),
      });
    }
    if (rng.bool(0.05)) {
      attachments.push({
        id: id(created),
        organizationId: orgId,
        uploaderId: creator,
        storageKey: `${orgId}/seed/${iid}`,
        filename: rng.pick(['screenshot.png', 'logs.txt', 'spec.pdf', 'trace.json']),
        contentType: rng.pick(['image/png', 'text/plain', 'application/pdf', 'application/json']),
        sizeBytes: rng.int(1_000, 2_000_000),
        sha256: '0'.repeat(64),
        status: 'linked',
        issueId: iid,
        createdAt: t(created),
      });
    }
  }

  // ------------------------------------------------------------------ comments
  const comments: Row[] = [];
  const allIssues = issues.map((x) => ({
    id: x.id as string,
    orgId: x.organizationId as string,
    teamId: x.teamId as string,
    created: (x.createdAt as Date).getTime() - BASE_MS,
  }));
  const roots: Array<{ id: string; issueId: string }> = [];
  const teamMemberIndex = new Map(allTeams.map(({ tm }) => [tm.id, tm.memberIds]));
  for (let i = 0; i < cfg.comments && allIssues.length; i++) {
    const issue = rng.pickSkewed(allIssues, 1.5);
    const created = Math.min(SPAN_MS, issue.created + rng.int(1, 40) * 3600 * 1000);
    const parent =
      roots.length && rng.bool(0.15)
        ? rng.pick(roots.slice(-200).filter((r) => r.issueId === issue.id))
        : undefined;
    const body = paragraph(rng, 1, 2);
    const cid = id(created);
    comments.push({
      id: cid,
      organizationId: issue.orgId,
      issueId: issue.id,
      parentId: parent?.id ?? null,
      authorId: rng.pick(teamMemberIndex.get(issue.teamId)!),
      body: textToDoc(body),
      bodyText: body,
      createdAt: t(created),
      updatedAt: t(created),
    });
    if (!parent) roots.push({ id: cid, issueId: issue.id });
  }

  // ------------------------------------------------------------------ docs, spaces, databases
  const spaces: Row[] = [];
  const spaceMembers: Row[] = [];
  const documents: Row[] = [];
  const databases: Row[] = [];
  const dbProps: Row[] = [];
  const dbRows: Row[] = [];
  const dbViews: Row[] = [];
  for (const org of orgs) {
    const orgId = org.id as string;
    const members = orgMembers.get(orgId)!;
    const owner = members.find((m) => m.role === 'owner')!.userId;
    const created = randTime(0, 10 * DAY);
    const general = id(created);
    const privateSpace = id(created + 1);
    spaces.push({
      id: general,
      organizationId: orgId,
      name: 'General',
      icon: '📚',
      visibility: 'public',
      createdById: owner,
      createdAt: t(created),
      updatedAt: t(created),
    });
    spaces.push({
      id: privateSpace,
      organizationId: orgId,
      name: 'Leadership',
      icon: '🔒',
      visibility: 'private',
      createdById: owner,
      createdAt: t(created),
      updatedAt: t(created),
    });
    spaceMembers.push({
      spaceId: general,
      userId: owner,
      organizationId: orgId,
      role: 'admin',
      createdAt: t(created),
    });
    spaceMembers.push({
      spaceId: privateSpace,
      userId: owner,
      organizationId: orgId,
      role: 'admin',
      createdAt: t(created),
    });
    for (const m of members.filter((x) => x.role === 'admin'))
      spaceMembers.push({
        spaceId: privateSpace,
        userId: m.userId,
        organizationId: orgId,
        role: 'member',
        createdAt: t(created),
      });
    const docIds: string[] = [];
    for (let d = 0; d < cfg.docsPerOrg; d++) {
      const dc = created + rng.int(1, 200) * DAY;
      const did = id(dc);
      const parent = docIds.length && rng.bool(0.4) ? rng.pick(docIds) : null;
      const text = Array.from({ length: rng.int(2, 6) }, () => paragraph(rng, 2, 4)).join('\n\n');
      const content = textToDoc(text);
      documents.push({
        id: did,
        organizationId: orgId,
        spaceId: d % 7 === 6 ? privateSpace : general,
        parentId: d % 7 === 6 ? null : parent,
        kind: 'page',
        title: `${DOC_TITLES[d % DOC_TITLES.length]}${d >= DOC_TITLES.length ? ` ${d}` : ''}`,
        icon: rng.pick(['📄', '📝', '📘', '🧭', null]),
        content,
        contentText: extractPlainText(content),
        position: d,
        createdById: rng.pick(members).userId,
        createdAt: t(dc),
        updatedAt: t(dc + DAY),
      });
      if (d % 7 !== 6) docIds.push(did);
    }
    // One database page per org: a lightweight CRM / bug-bash tracker.
    const dbDoc = id(created + 2);
    documents.push({
      id: dbDoc,
      organizationId: orgId,
      spaceId: general,
      parentId: null,
      kind: 'database',
      title: 'Customer feedback',
      icon: '🗂️',
      contentText: '',
      position: 999,
      createdById: owner,
      createdAt: t(created),
      updatedAt: t(created),
    });
    const dbid = id(created + 3);
    databases.push({
      id: dbid,
      organizationId: orgId,
      documentId: dbDoc,
      createdAt: t(created),
      updatedAt: t(created),
    });
    const opts = [
      { id: rng.uuid(BASE_MS), name: 'New', color: '#64748b' },
      { id: rng.uuid(BASE_MS), name: 'Triaged', color: '#0ea5e9' },
      { id: rng.uuid(BASE_MS), name: 'Planned', color: '#4f4fc4' },
      { id: rng.uuid(BASE_MS), name: 'Shipped', color: '#10b981' },
    ];
    const tags = ['UX', 'Performance', 'Pricing', 'Integrations', 'Mobile'].map((name) => ({
      id: rng.uuid(BASE_MS),
      name,
      color: rng.pick(['#ec4899', '#f59e0b', '#a855f7']),
    }));
    const props = {
      status: { id: id(created + 4), name: 'Status', type: 'select', config: { options: opts } },
      tags: { id: id(created + 5), name: 'Tags', type: 'multi_select', config: { options: tags } },
      votes: {
        id: id(created + 6),
        name: 'Votes',
        type: 'number',
        config: { numberFormat: 'number' },
      },
      due: { id: id(created + 7), name: 'Follow-up', type: 'date', config: {} },
      owner: { id: id(created + 8), name: 'Owner', type: 'person', config: {} },
      done: { id: id(created + 9), name: 'Responded', type: 'checkbox', config: {} },
      url: { id: id(created + 10), name: 'Link', type: 'url', config: {} },
    };
    Object.values(props).forEach((p, idx) =>
      dbProps.push({
        id: p.id,
        organizationId: orgId,
        databaseId: dbid,
        name: p.name,
        type: p.type,
        config: p.config,
        position: idx,
        createdAt: t(created),
        updatedAt: t(created),
      }),
    );
    for (let r = 0; r < cfg.rowsPerDatabase; r++) {
      dbRows.push({
        id: id(created + r),
        organizationId: orgId,
        databaseId: dbid,
        title: `Feedback #${r + 1}: ${issueTitle(rng).toLowerCase()}`,
        position: r,
        createdById: owner,
        createdAt: t(created + r),
        updatedAt: t(created + r),
        values: {
          [props.status.id]: rng.pick(opts).id,
          [props.tags.id]: rng.sample(tags, rng.int(0, 2)).map((x) => x.id),
          [props.votes.id]: rng.int(0, 120),
          [props.due.id]: rng.bool(0.5) ? dateOnly(BASE_MS + rng.int(0, 270) * DAY) : null,
          [props.owner.id]: rng.pick(members).userId,
          [props.done.id]: rng.bool(0.3),
          [props.url.id]: rng.bool(0.3) ? `https://example.com/feedback/${r}` : null,
        },
      });
    }
    dbViews.push({
      id: id(created + 11),
      organizationId: orgId,
      databaseId: dbid,
      name: 'All feedback',
      type: 'table',
      config: { sorts: [{ propertyId: props.votes.id, direction: 'desc' }] },
      position: 0,
      createdAt: t(created),
      updatedAt: t(created),
    });
    dbViews.push({
      id: id(created + 12),
      organizationId: orgId,
      databaseId: dbid,
      name: 'By status',
      type: 'board',
      config: { groupByPropertyId: props.status.id },
      position: 1,
      createdAt: t(created),
      updatedAt: t(created),
    });
  }

  // ------------------------------------------------------------------ chat
  const channels: Row[] = [];
  const channelMembers: Row[] = [];
  const messages: Row[] = [];
  const channelInfo: Array<{
    id: string;
    orgId: string;
    memberIds: string[];
    seq: number;
    lastAt: number;
    roots: string[];
  }> = [];
  for (const org of orgs) {
    const orgId = org.id as string;
    const members = orgMembers.get(orgId)!;
    const created = randTime(0, 5 * DAY);
    const nonGuests = members.filter((m) => m.role !== 'guest');
    for (const [idx, name] of CHANNEL_NAMES.slice(0, 6).entries()) {
      const cid = id(created + idx);
      const isPrivate = idx === 5;
      channels.push({
        id: cid,
        organizationId: orgId,
        type: isPrivate ? 'private' : 'public',
        name: isPrivate ? 'leadership' : name,
        topic: `${name} discussions`,
        createdById: members[0]!.userId,
        createdAt: t(created),
        updatedAt: t(created),
      });
      const chMembers = isPrivate
        ? members.filter((m) => m.role === 'owner' || m.role === 'admin')
        : idx === 0
          ? nonGuests
          : rng.sample(nonGuests, Math.max(2, Math.floor(nonGuests.length * 0.6)));
      for (const m of chMembers)
        channelMembers.push({
          channelId: cid,
          userId: m.userId,
          organizationId: orgId,
          role: m.role === 'owner' ? 'admin' : 'member',
          joinedAt: t(created),
          lastReadSeq: 0,
        });
      channelInfo.push({
        id: cid,
        orgId,
        memberIds: chMembers.map((m) => m.userId),
        seq: 0,
        lastAt: created,
        roots: [],
      });
    }
    for (let d = 0; d < 3 && members.length > 2; d++) {
      const pair = rng
        .sample(members, 2)
        .map((m) => m.userId)
        .sort();
      const dmKey = pair.join(':');
      if (channels.some((c) => c.dmKey === dmKey && c.organizationId === orgId)) continue;
      const cid = id(created + 100 + d);
      channels.push({
        id: cid,
        organizationId: orgId,
        type: 'dm',
        name: null,
        dmKey,
        createdById: pair[0],
        createdAt: t(created),
        updatedAt: t(created),
      });
      for (const u of pair)
        channelMembers.push({
          channelId: cid,
          userId: u,
          organizationId: orgId,
          role: 'member',
          joinedAt: t(created),
          lastReadSeq: 0,
        });
      channelInfo.push({ id: cid, orgId, memberIds: pair, seq: 0, lastAt: created, roots: [] });
    }
  }
  for (let i = 0; i < cfg.messages && channelInfo.length; i++) {
    const ch = rng.pickSkewed(channelInfo, 1.2);
    const created = Math.min(
      SPAN_MS,
      ch.lastAt + rng.int(1, 600) * 1000 * Math.max(1, Math.round(cfg.messages / 2000)),
    );
    ch.lastAt = created;
    ch.seq += 1;
    const threadRoot = ch.roots.length && rng.bool(0.07) ? rng.pick(ch.roots.slice(-30)) : null;
    const mid = id(created);
    messages.push({
      id: mid,
      organizationId: ch.orgId,
      channelId: ch.id,
      seq: ch.seq,
      authorId: rng.pick(ch.memberIds),
      body: paragraph(rng, 1, 2),
      mentionedUserIds: [],
      threadRootId: threadRoot,
      createdAt: t(created),
      updatedAt: t(created),
    });
    if (!threadRoot) ch.roots.push(mid);
  }
  const replyCounts = new Map<string, number>();
  for (const m of messages)
    if (m.threadRootId)
      replyCounts.set(
        m.threadRootId as string,
        (replyCounts.get(m.threadRootId as string) ?? 0) + 1,
      );
  for (const m of messages)
    if (replyCounts.has(m.id as string)) m.replyCount = replyCounts.get(m.id as string);
  for (const c of channels) {
    const info = channelInfo.find((x) => x.id === c.id)!;
    c.lastMessageSeq = info.seq;
    c.lastMessageAt = info.seq ? t(info.lastAt) : null;
  }
  for (const cm of channelMembers) {
    const info = channelInfo.find((x) => x.id === cm.channelId)!;
    cm.lastReadSeq = Math.max(0, info.seq - rng.int(0, 15));
  }

  // ------------------------------------------------------------------ notifications & audit
  const notifications: Row[] = [];
  const notifTypes = [
    'assignment',
    'mention',
    'comment',
    'status_change',
    'project_update',
    'thread_reply',
  ] as const;
  const assignedIssues = issues.filter((x) => x.assigneeId);
  for (let i = 0; i < cfg.notifications && assignedIssues.length; i++) {
    const issue = rng.pick(assignedIssues);
    const created = Math.min(
      SPAN_MS,
      (issue.createdAt as Date).getTime() - BASE_MS + rng.int(0, 10) * DAY,
    );
    const type = rng.pick(notifTypes);
    const team = teams.find((x) => x.id === issue.teamId)!;
    notifications.push({
      id: id(created),
      organizationId: issue.organizationId,
      userId: issue.assigneeId,
      type,
      actorId: issue.creatorId,
      entityType: 'issue',
      entityId: issue.id,
      groupKey: `issue:${issue.id as string}`,
      data: { title: issue.title, identifier: `${team.key as string}-${issue.number as number}` },
      readAt: rng.bool(0.6) ? t(created + 3600_000) : null,
      createdAt: t(created),
    });
  }
  const audit: Row[] = [];
  for (const org of orgs) {
    for (const m of orgMembers.get(org.id as string)!) {
      audit.push({
        id: id(0),
        organizationId: org.id,
        actorType: 'user',
        actorUserId: m.userId,
        action: m.role === 'owner' ? 'org.created' : 'invitation.accepted',
        targetType: 'organization',
        targetId: org.id,
        metadata: { role: m.role },
        ipAddress: '203.0.113.10',
        createdAt: t(rng.int(0, 20 * DAY)),
      });
    }
  }

  // ------------------------------------------------------------------ insert (FK order)
  log(`Seeding size=${options.size}`);
  await db.transaction(async (tx) => {
    const d = tx as unknown as Database;
    await insertChunked(d, s.users, users, log, 'users');
    await insertChunked(d, s.organizations, orgs, log, 'organizations');
    await insertChunked(d, s.memberships, memberships, log, 'memberships');
    await insertChunked(
      d,
      s.teams,
      teams.map((x) => ({ ...x, issueCounter: counters.get(x.id as string) ?? 0 })),
      log,
      'teams',
    );
    await insertChunked(d, s.teamMembers, teamMembers, log, 'team_members');
    await insertChunked(d, s.workflowStates, states, log, 'workflow_states');
    await insertChunked(d, s.labels, labels, log, 'labels');
    await insertChunked(d, s.projects, projects, log, 'projects');
    await insertChunked(d, s.projectTeams, projectTeams, log, 'project_teams');
    await insertChunked(d, s.projectMembers, projectMembers, log, 'project_members');
    await insertChunked(d, s.milestones, milestones, log, 'milestones');
    await insertChunked(d, s.projectUpdates, projectUpdates, log, 'project_updates');
    await insertChunked(d, s.issues, issues, log, 'issues');
    await insertChunked(d, s.issueLabels, issueLabels, log, 'issue_labels');
    await insertChunked(d, s.issueRelations, relations, log, 'issue_relations');
    await insertChunked(d, s.issueSubscribers, subscribers, log, 'issue_subscribers');
    await insertChunked(d, s.comments, comments, log, 'comments');
    await insertChunked(d, s.spaces, spaces, log, 'spaces');
    await insertChunked(d, s.spaceMembers, spaceMembers, log, 'space_members');
    await insertChunked(d, s.documents, documents, log, 'documents');
    await insertChunked(d, s.databases, databases, log, 'databases');
    await insertChunked(d, s.databaseProperties, dbProps, log, 'database_properties');
    await insertChunked(d, s.databaseRows, dbRows, log, 'database_rows');
    await insertChunked(d, s.databaseViews, dbViews, log, 'database_views');
    await insertChunked(d, s.channels, channels, log, 'channels');
    await insertChunked(d, s.channelMembers, channelMembers, log, 'channel_members');
    await insertChunked(d, s.messages, messages, log, 'messages');
    await insertChunked(d, s.notifications, notifications, log, 'notifications');
    await insertChunked(d, s.activities, activities, log, 'activities');
    await insertChunked(d, s.auditLogs, audit, log, 'audit_logs');
    await insertChunked(d, s.attachments, attachments, log, 'attachments');
  });
  await db.execute(sql`ANALYZE`);

  return {
    durationMs: Date.now() - started,
    counts: {
      users: users.length,
      organizations: orgs.length,
      teams: teams.length,
      projects: projects.length,
      issues: issues.length,
      comments: comments.length,
      documents: documents.length,
      databaseRows: dbRows.length,
      channels: channels.length,
      messages: messages.length,
      notifications: notifications.length,
      activities: activities.length,
      auditLogs: audit.length,
      attachments: attachments.length,
      labels: labels.length,
      milestones: milestones.length,
    },
  };
}
