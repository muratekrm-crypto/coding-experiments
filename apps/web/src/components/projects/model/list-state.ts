import { isUuid, isValidDateOnly, PROJECT_STATUSES } from '@nexus/shared';
import type { Project, ProjectListFilters, ProjectSort, ProjectStatus } from '@/lib/api/projects';

/**
 * /projects page state in the URL (shareable, back/forward). Only values that differ from the
 * defaults are written; unrelated query parameters are preserved.
 *
 *   ?status=planned,started&team=<uuid>&lead=<uuid>&q=text&sort=name&view=timeline&archived=1
 *   &from=YYYY-MM-DD (timeline start month)
 */
export type ProjectsLayout = 'list' | 'timeline';
export const PROJECT_SORTS: readonly ProjectSort[] = ['updated', 'created', 'name'];

export interface ProjectsUrlState {
  status: ProjectStatus[];
  teamId: string | null;
  leadId: string | null;
  q: string;
  sort: ProjectSort;
  layout: ProjectsLayout;
  archived: boolean;
  /** Timeline window start (first of a month); null = automatic. */
  from: string | null;
}

export const DEFAULT_PROJECTS_STATE: ProjectsUrlState = {
  status: [],
  teamId: null,
  leadId: null,
  q: '',
  sort: 'updated',
  layout: 'list',
  archived: false,
  from: null,
};

const KEYS = ['status', 'team', 'lead', 'q', 'sort', 'view', 'archived', 'from'] as const;

export function parseProjectsUrl(params: Pick<URLSearchParams, 'get'>): ProjectsUrlState {
  const statuses = (params.get('status') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is ProjectStatus => (PROJECT_STATUSES as readonly string[]).includes(s));
  const team = params.get('team');
  const lead = params.get('lead');
  const sort = params.get('sort');
  const from = params.get('from');
  return {
    status: PROJECT_STATUSES.filter((s) => statuses.includes(s)),
    teamId: team && isUuid(team) ? team.toLowerCase() : null,
    leadId: lead && isUuid(lead) ? lead.toLowerCase() : null,
    q: (params.get('q') ?? '').slice(0, 100),
    sort: (PROJECT_SORTS as readonly string[]).includes(sort ?? '')
      ? (sort as ProjectSort)
      : 'updated',
    layout: params.get('view') === 'timeline' ? 'timeline' : 'list',
    archived: params.get('archived') === '1',
    from: from && isValidDateOnly(from) ? `${from.slice(0, 7)}-01` : null,
  };
}

export function serializeProjectsUrl(
  state: ProjectsUrlState,
  base: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const out = new URLSearchParams(base);
  for (const k of KEYS) out.delete(k);
  const status = PROJECT_STATUSES.filter((s) => state.status.includes(s));
  if (status.length) out.set('status', status.join(','));
  if (state.teamId) out.set('team', state.teamId);
  if (state.leadId) out.set('lead', state.leadId);
  if (state.q.trim()) out.set('q', state.q.trim());
  if (state.sort !== 'updated') out.set('sort', state.sort);
  if (state.layout !== 'list') out.set('view', state.layout);
  if (state.archived) out.set('archived', '1');
  if (state.from) out.set('from', state.from);
  return out;
}

export function toListFilters(state: ProjectsUrlState): ProjectListFilters {
  return {
    status: state.status.length ? state.status : undefined,
    teamId: state.teamId ?? undefined,
    leadId: state.leadId ?? undefined,
    q: state.q.trim() || undefined,
    sort: state.sort,
    includeArchived: state.archived || undefined,
  };
}

export function activeFilterCount(state: ProjectsUrlState): number {
  return (
    (state.status.length ? 1 : 0) +
    (state.teamId ? 1 : 0) +
    (state.leadId ? 1 : 0) +
    (state.q.trim() ? 1 : 0) +
    (state.archived ? 1 : 0)
  );
}

/** Group order on the list page. */
export const STATUS_GROUP_ORDER: readonly ProjectStatus[] = [
  'planned',
  'started',
  'paused',
  'completed',
  'canceled',
];

/** Projects grouped by status (groups in STATUS_GROUP_ORDER, empty groups omitted, order kept). */
export function groupByStatus(projects: readonly Project[]): Array<[ProjectStatus, Project[]]> {
  const map = new Map<ProjectStatus, Project[]>();
  for (const p of projects) map.set(p.status, [...(map.get(p.status) ?? []), p]);
  return STATUS_GROUP_ORDER.filter((s) => map.has(s)).map((s) => [s, map.get(s)!]);
}

/**
 * Client-side filter mirroring the API (status/team/lead/name/archived), applied on top of the
 * fetched list so optimistic edits and realtime patches move projects between groups at once.
 */
export function matchesProjectFilters(p: Project, state: ProjectsUrlState): boolean {
  if (state.status.length && !state.status.includes(p.status)) return false;
  if (state.teamId && !p.teamIds.includes(state.teamId)) return false;
  if (state.leadId && p.leadId !== state.leadId) return false;
  if (!state.archived && p.archivedAt) return false;
  const q = state.q.trim().toLowerCase();
  if (q && !p.name.toLowerCase().includes(q)) return false;
  return true;
}
