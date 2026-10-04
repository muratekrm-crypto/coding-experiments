/**
 * Web app routes, shared by the frontend (links, navigation) and the server (notification
 * deep links, search results, email and Slack messages). Paths here are relative to the
 * organization root; `orgUrl` adds the org slug. Changing a route means changing it here only.
 */
const seg = (v: string) => encodeURIComponent(v);

/** Project tabs; each one except 'overview' is a page folder under /projects/[projectId]/. */
export const PROJECT_ROUTE_TABS = [
  'overview',
  'roadmap',
  'issues',
  'board',
  'calendar',
  'activity',
  'documents',
  'analytics',
  'updates',
] as const;
export type ProjectTab = (typeof PROJECT_ROUTE_TABS)[number];

/** Team tabs; each one except 'issues' (the team root) is a page folder under /team/[teamKey]/. */
export const TEAM_ROUTE_TABS = ['issues', 'active', 'backlog', 'board', 'projects'] as const;
export type TeamTab = (typeof TEAM_ROUTE_TABS)[number];

export const orgRoutes = {
  home: () => '/inbox',
  inbox: () => '/inbox',
  myIssues: () => '/my-issues',
  calendar: () => '/calendar',
  /** Issue detail by identifier (e.g. ENG-42). */
  issue: (identifier: string, opts: { commentId?: string } = {}) =>
    `/issue/${seg(identifier)}${opts.commentId ? `#comment-${opts.commentId}` : ''}`,
  team: (key: string, tab: TeamTab = 'issues') =>
    `/team/${seg(key)}${tab === 'issues' ? '' : `/${tab}`}`,
  projects: () => '/projects',
  project: (id: string, tab: ProjectTab = 'overview', hash?: string) =>
    `/projects/${seg(id)}${tab === 'overview' ? '' : `/${tab}`}${hash ? `#${hash}` : ''}`,
  docs: () => '/docs',
  space: (spaceId: string) => `/docs/space/${seg(spaceId)}`,
  doc: (docId: string, opts: { commentId?: string } = {}) =>
    `/docs/${seg(docId)}${opts.commentId ? `#comment-${opts.commentId}` : ''}`,
  chat: () => '/chat',
  channel: (channelId: string, opts: { messageId?: string; threadId?: string } = {}) => {
    const params = new URLSearchParams();
    if (opts.threadId) params.set('thread', opts.threadId);
    if (opts.messageId) params.set('message', opts.messageId);
    const q = params.toString();
    return `/chat/${seg(channelId)}${q ? `?${q}` : ''}`;
  },
  person: (userId: string) => `/people/${seg(userId)}`,
  dashboards: () => '/dashboards',
  dashboard: (id: string) => `/dashboards/${seg(id)}`,
  view: (id: string) => `/views/${seg(id)}`,
  search: (q?: string) => (q ? `/search?q=${seg(q)}` : '/search'),
  automations: () => '/automations',
  automation: (id: string) => `/automations/${seg(id)}`,
  /** Rule builder for a new automation, optionally prefilled from an example template. */
  newAutomation: (template?: string) =>
    `/automations/new${template ? `?template=${seg(template)}` : ''}`,
  settings: (section?: string) => (section ? `/settings/${section}` : '/settings'),
} as const;

/** Prefix an org-relative path with the org slug (and optionally an absolute app URL). */
export function orgUrl(slug: string, path: string, appUrl?: string): string {
  const rel = `/${seg(slug)}${path.startsWith('/') ? path : `/${path}`}`;
  return appUrl ? `${appUrl.replace(/\/+$/, '')}${rel}` : rel;
}
