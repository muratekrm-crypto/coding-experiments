/** Query keys. Everything org-scoped starts with ['org', slug] so a switch can drop it. */
export const qk = {
  me: ['me'] as const,
  myOrgs: ['me', 'orgs'] as const,
  myInvitations: ['me', 'invitations'] as const,
  sessions: ['me', 'sessions'] as const,
  org: (org: string) => ['org', org] as const,
  members: (org: string) => ['org', org, 'members'] as const,
  invitations: (org: string) => ['org', org, 'invitations'] as const,
  teams: (org: string) => ['org', org, 'teams'] as const,
  teamMembers: (org: string, team: string) => ['org', org, 'teams', team, 'members'] as const,
  workflow: (org: string, team: string) => ['org', org, 'teams', team, 'workflow'] as const,
  labels: (org: string) => ['org', org, 'labels'] as const,
  issues: (org: string) => ['org', org, 'issues'] as const,
  issueList: (org: string, params: unknown) => ['org', org, 'issues', 'list', params] as const,
  issue: (org: string, id: string) => ['org', org, 'issues', 'detail', id] as const,
  issueComments: (org: string, id: string) => ['org', org, 'issues', 'comments', id] as const,
  issueActivity: (org: string, id: string) => ['org', org, 'issues', 'activity', id] as const,
  views: (org: string) => ['org', org, 'views'] as const,
  projects: (org: string) => ['org', org, 'projects'] as const,
  project: (org: string, id: string) => ['org', org, 'projects', id] as const,
  spaces: (org: string) => ['org', org, 'spaces'] as const,
  documents: (org: string) => ['org', org, 'documents'] as const,
  document: (org: string, id: string) => ['org', org, 'documents', 'detail', id] as const,
  documentTrees: (org: string) => ['org', org, 'documents', 'tree'] as const,
  documentTree: (org: string, spaceId: string, parentId?: string) =>
    parentId === undefined
      ? (['org', org, 'documents', 'tree', spaceId] as const)
      : (['org', org, 'documents', 'tree', spaceId, parentId] as const),
  documentComments: (org: string, id: string) =>
    ['org', org, 'documents', 'detail', id, 'comments'] as const,
  database: (org: string, documentId: string) =>
    ['org', org, 'documents', 'detail', documentId, 'database'] as const,
  databaseRowsAll: (org: string, databaseId: string) =>
    ['org', org, 'databases', databaseId, 'rows'] as const,
  databaseRows: (org: string, databaseId: string, params: unknown) =>
    ['org', org, 'databases', databaseId, 'rows', params] as const,
  channels: (org: string) => ['org', org, 'channels'] as const,
  channel: (org: string, id: string) => ['org', org, 'channels', 'detail', id] as const,
  messages: (org: string, channelId: string, thread?: string) =>
    ['org', org, 'messages', channelId, thread ?? null] as const,
  unread: (org: string) => ['org', org, 'channels', 'unread'] as const,
  notifications: (org: string) => ['org', org, 'notifications'] as const,
  favorites: (org: string) => ['org', org, 'favorites'] as const,
  search: (org: string, q: string, types: string) => ['org', org, 'search', q, types] as const,
};
