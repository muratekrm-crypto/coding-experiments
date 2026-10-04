import type { WorkflowStateType } from '@nexus/shared';
import type { workflowsContract } from '@nexus/shared/contracts';
import type { IssueSummary } from '@/lib/api/issues';

/** Test fixtures for issue logic and components (deterministic ids). */

let seq = 0;
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const TEAM_A = { id: uuid(9001), key: 'ENG', name: 'Engineering' };
export const TEAM_B = { id: uuid(9002), key: 'DES', name: 'Design' };

export function makeState(
  id: number,
  type: WorkflowStateType,
  name: string,
  position: number,
  teamId = TEAM_A.id,
): workflowsContract.WorkflowState {
  return {
    id: uuid(id),
    teamId,
    name,
    type,
    color: '#888888',
    position,
    isDefault: type === 'unstarted' && position === 0,
    issueCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

/** Default workflow of TEAM_A: Backlog, Todo, In Progress, Done, Canceled. */
export const STATES = [
  makeState(101, 'backlog', 'Backlog', 0),
  makeState(102, 'unstarted', 'Todo', 0),
  makeState(103, 'started', 'In Progress', 0),
  makeState(104, 'completed', 'Done', 0),
  makeState(105, 'canceled', 'Canceled', 0),
];
export const STATES_B = [
  makeState(201, 'backlog', 'Backlog', 0, TEAM_B.id),
  makeState(202, 'unstarted', 'To do', 0, TEAM_B.id),
  makeState(203, 'started', 'Doing', 0, TEAM_B.id),
  makeState(204, 'completed', 'Done', 0, TEAM_B.id),
];

export const summary = (s: workflowsContract.WorkflowState) => ({
  id: s.id,
  name: s.name,
  type: s.type,
  color: s.color,
});

export function makeIssue(overrides: Partial<IssueSummary> & { n?: number } = {}): IssueSummary {
  seq += 1;
  const n = overrides.n ?? seq;
  const team = overrides.team ?? TEAM_A;
  const { n: _n, ...rest } = overrides;
  return {
    id: uuid(n),
    identifier: `${team.key}-${n}`,
    number: n,
    title: `Issue ${n}`,
    priority: 0,
    estimate: null,
    dueDate: null,
    startDate: null,
    sortOrder: n,
    team,
    state: summary(STATES[1]!),
    assignee: null,
    creator: null,
    labels: [],
    project: null,
    milestone: null,
    parent: null,
    subIssues: { total: 0, completed: 0 },
    customFields: {},
    isRecurring: false,
    version: 1,
    startedAt: null,
    completedAt: null,
    canceledAt: null,
    archivedAt: null,
    createdAt: `2026-01-${String((n % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
    updatedAt: `2026-02-${String((n % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
    ...rest,
  };
}

/** Small deterministic PRNG (mulberry32) for property-style tests without extra deps. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (max: number) => Math.floor(next() * max),
    bool: (p = 0.5) => next() < p,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!,
    subset: <T>(items: readonly T[]): T[] => items.filter(() => next() < 0.4),
  };
}
