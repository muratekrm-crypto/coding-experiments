import type { OrgRole } from '@nexus/shared';
import { can } from '@nexus/shared/authz';
import type {
  labelsContract,
  Member,
  projectsContract,
  teamsContract,
  workflowsContract,
} from '@nexus/shared/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, vi } from 'vitest';
import { CommandProvider } from '@/lib/hooks/use-commands';
import { I18nProvider } from '@/lib/i18n/provider';
import type { Automation, AutomationRun } from '@/lib/api/automations';

// Vitest runs without globals, so Testing Library cannot register its automatic cleanup.
afterEach(() => cleanup());

// jsdom lacks ResizeObserver (Radix checkbox/switch measure themselves).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

/**
 * Test harness for automation components. Test files mock these modules with the factories
 * below (vi.mock is hoisted per file):
 *
 *   vi.mock('@/lib/api/client', async (orig) => ({ ...(await orig()), http: (await import('./harness')).http }));
 *   vi.mock('@/lib/org/org-provider', async () => (await import('./harness')).orgProviderMock);
 *   vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
 *
 * `http.get` answers reference-data requests (members, teams, states, labels, projects) from
 * the fixtures below and delegates everything else to `routes`.
 */
export const ORG_ID = '0190a3b4-0000-7000-8000-00000000000a';
export const USER_ID = '0190a3b4-0000-7000-8000-00000000000b';
export const LEAD_ID = '0190a3b4-0000-7000-8000-00000000000c';
export const TEAM_ID = '0190a3b4-0000-7000-8000-0000000000e1';
export const OTHER_TEAM_ID = '0190a3b4-0000-7000-8000-0000000000e2';
export const STATE_TODO = '0190a3b4-0000-7000-8000-0000000000f1';
export const STATE_DONE = '0190a3b4-0000-7000-8000-0000000000f2';
export const LABEL_ORG = '0190a3b4-0000-7000-8000-0000000000a1';
export const LABEL_TEAM = '0190a3b4-0000-7000-8000-0000000000a2';
export const LABEL_OTHER_TEAM = '0190a3b4-0000-7000-8000-0000000000a3';
export const PROJECT_ID = '0190a3b4-0000-7000-8000-0000000000b1';
export const AUTOMATION_ID = '0190a3b4-0000-7000-8000-0000000000c1';

export const session = { role: 'admin' as OrgRole, teamRole: null as 'lead' | 'member' | null };

export const http = {
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  upload: vi.fn(),
};

const NOW = '2026-10-01T10:00:00.000Z';

export const members: Member[] = [
  {
    userId: USER_ID,
    name: 'Ada Admin',
    email: 'ada@x.test',
    avatarUrl: null,
    role: 'admin',
    joinedAt: NOW,
  },
  {
    userId: LEAD_ID,
    name: 'Lea Lead',
    email: 'lea@x.test',
    avatarUrl: null,
    role: 'member',
    joinedAt: NOW,
  },
];

export function teams(): teamsContract.Team[] {
  const counts = { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 };
  return [
    {
      id: TEAM_ID,
      name: 'Engineering',
      key: 'ENG',
      description: null,
      icon: null,
      color: null,
      visibility: 'public',
      archivedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
      memberCount: 2,
      myRole: session.teamRole,
      issueCounts: counts,
    },
    {
      id: OTHER_TEAM_ID,
      name: 'Design',
      key: 'DES',
      description: null,
      icon: null,
      color: null,
      visibility: 'public',
      archivedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
      memberCount: 1,
      myRole: null,
      issueCounts: counts,
    },
  ];
}

export const states: workflowsContract.WorkflowState[] = [
  {
    id: STATE_TODO,
    teamId: TEAM_ID,
    name: 'Todo',
    type: 'unstarted',
    color: '#999999',
    position: 1,
    isDefault: true,
    issueCount: 0,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: STATE_DONE,
    teamId: TEAM_ID,
    name: 'Done',
    type: 'completed',
    color: '#22c55e',
    position: 2,
    isDefault: false,
    issueCount: 0,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const labels: labelsContract.Label[] = [
  {
    id: LABEL_ORG,
    teamId: null,
    name: 'Bug',
    color: '#ef4444',
    description: null,
    archivedAt: null,
    createdAt: NOW,
  },
  {
    id: LABEL_TEAM,
    teamId: TEAM_ID,
    name: 'Backend',
    color: '#3b82f6',
    description: null,
    archivedAt: null,
    createdAt: NOW,
  },
  {
    id: LABEL_OTHER_TEAM,
    teamId: OTHER_TEAM_ID,
    name: 'Figma',
    color: '#8b5cf6',
    description: null,
    archivedAt: null,
    createdAt: NOW,
  },
];

export const projects = [
  {
    id: PROJECT_ID,
    name: 'Launch',
    icon: null,
    color: null,
    status: 'started',
    health: null,
    leadId: null,
    lead: null,
    startDate: null,
    targetDate: null,
    teamIds: [TEAM_ID],
    progress: { total: 0, completed: 0, percent: 0 },
    createdById: null,
    createdAt: NOW,
    updatedAt: NOW,
    archivedAt: null,
    completedAt: null,
  },
] as unknown as projectsContract.Project[];

export function page<T>(data: T[], nextCursor: string | null = null) {
  return { data, pageInfo: { nextCursor, hasMore: nextCursor !== null } };
}

/** Feature routes (`GET` paths below /orgs/<id>/) answered by the test; reference data is built in. */
export const routes = { get: vi.fn<(path: string, query?: Record<string, unknown>) => unknown>() };

export function installReferenceData() {
  http.get.mockImplementation(async (path: string, query?: Record<string, unknown>) => {
    const rel = path.replace(`/api/v1/orgs/${ORG_ID}/`, '');
    if (rel === 'members') return page(members);
    if (rel === 'teams') return { data: teams() };
    if (rel === `teams/${TEAM_ID}/states`) return { data: states };
    if (rel.startsWith('teams/') && rel.endsWith('/states')) return { data: [] };
    if (rel === 'labels') return { data: labels };
    if (rel === 'projects') return { data: projects };
    return routes.get(rel, query);
  });
}

const orgKeys = {
  all: (orgId: string) => ['org', orgId] as const,
  details: (orgId: string) => ['org', orgId, 'details'] as const,
  members: (orgId: string) => ['org', orgId, 'members'] as const,
  invitations: (orgId: string) => ['org', orgId, 'invitations'] as const,
};

function orgValue() {
  return {
    org: { organizationId: ORG_ID, name: 'Acme', slug: 'acme', icon: null, role: session.role },
    details: undefined,
    can: (action: Parameters<typeof can>[1], resource: Parameters<typeof can>[2]) =>
      can({ userId: USER_ID, role: session.role }, action, resource).allowed,
  };
}

export const orgProviderMock = {
  orgKeys,
  useOrg: () => orgValue(),
  useOrgId: () => ORG_ID,
};

export const authProviderMock = {
  meQueryKey: ['me'],
  useAuth: () => ({
    user: { id: USER_ID, name: 'Ada Admin', timezone: 'UTC', locale: 'en' },
    memberships: [],
    sessionId: null,
    isLoading: false,
    refetch: async () => undefined,
    logout: async () => undefined,
  }),
};

export function renderWithProviders(ui: ReactElement, locale: 'en' | 'tr' = 'en') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // A wrapper (not a wrapping element) so `rerender` keeps the providers.
  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <I18nProvider initialLocale={locale} timeZone="UTC">
          <CommandProvider>{children}</CommandProvider>
        </I18nProvider>
      </QueryClientProvider>
    );
  }
  const result = render(ui, { wrapper: Providers });
  return { ...result, queryClient };
}

export function automation(overrides: Partial<Automation> = {}): Automation {
  return {
    id: AUTOMATION_ID,
    name: 'Escalate urgent issues',
    description: null,
    enabled: true,
    teamId: TEAM_ID,
    rule: {
      trigger: 'issue.updated',
      match: 'all',
      conditions: [{ field: 'priority', op: 'changed_to', value: 1 }],
      actions: [
        { type: 'assign', assignee: 'team_lead' },
        { type: 'add_comment', body: 'Escalated' },
      ],
    },
    createdBy: { id: USER_ID, name: 'Ada Admin', avatarUrl: null },
    createdAt: NOW,
    updatedAt: NOW,
    lastRunAt: null,
    runCount: 0,
    failureCount: 0,
    consecutiveFailures: 0,
    disabledReason: null,
    version: 1,
    ...overrides,
  };
}

export function run(overrides: Partial<AutomationRun> = {}): AutomationRun {
  return {
    id: '0190a3b4-0000-7000-8000-0000000000d1',
    automationId: AUTOMATION_ID,
    eventId: '0190a3b4-0000-7000-8000-0000000000d2',
    eventType: 'issue.updated',
    issue: {
      id: '0190a3b4-0000-7000-8000-0000000000d3',
      identifier: 'ENG-7',
      title: 'Crash on save',
    },
    entityId: '0190a3b4-0000-7000-8000-0000000000d3',
    status: 'succeeded',
    reason: null,
    depth: 0,
    actions: [
      { index: 0, type: 'assign', status: 'succeeded', code: null, message: null },
      { index: 1, type: 'add_comment', status: 'succeeded', code: null, message: null },
    ],
    error: null,
    createdAt: NOW,
    ...overrides,
  };
}
