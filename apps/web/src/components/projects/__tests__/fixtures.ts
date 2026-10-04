import type { Milestone, Progress, Project, ProjectDetail } from '@/lib/api/projects';

export const ORG_ID = '0190a1b2-c3d4-7e5f-8a9b-00000000000a';
export const USER_ID = '0190a1b2-c3d4-7e5f-8a9b-00000000000b';
export const PROJECT_ID = '0190a1b2-c3d4-7e5f-8a9b-0000000000f1';

let seq = 0;
/** A deterministic UUID-shaped id. */
export function uid(n = ++seq): string {
  return `0190a1b2-c3d4-7e5f-8a9b-${n.toString(16).padStart(12, '0')}`;
}

export function progress(partial: Partial<Progress['scopeByState']> = {}): Progress {
  const s = { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0, ...partial };
  const total = s.backlog + s.unstarted + s.started + s.completed;
  return {
    total,
    completed: s.completed,
    started: s.started,
    canceled: s.canceled,
    percent: total ? Math.round((100 * s.completed) / total) : 0,
    scopeByState: s,
  };
}

export function milestone(partial: Partial<Milestone> = {}): Milestone {
  const id = partial.id ?? uid();
  return {
    id,
    projectId: PROJECT_ID,
    name: `Milestone ${id.slice(-3)}`,
    description: null,
    targetDate: null,
    position: 1,
    completedAt: null,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
    progress: progress(),
    ...partial,
  };
}

export function project(partial: Partial<Project> = {}): Project {
  return {
    id: partial.id ?? uid(),
    name: 'Apollo',
    icon: null,
    color: null,
    status: 'started',
    health: null,
    leadId: null,
    lead: null,
    startDate: '2026-09-01',
    targetDate: '2026-12-15',
    teamIds: [],
    progress: progress({ completed: 2, started: 1, unstarted: 1 }),
    createdById: USER_ID,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-02T10:00:00.000Z',
    archivedAt: null,
    completedAt: null,
    ...partial,
  };
}

export function detail(partial: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    ...project({ id: PROJECT_ID }),
    description: null,
    teams: [],
    members: [],
    milestones: [],
    dependencies: { dependsOn: [], dependents: [] },
    permissions: { canUpdate: true, canDelete: true },
    ...partial,
  };
}
