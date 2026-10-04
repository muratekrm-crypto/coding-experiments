import { isUuid } from '@nexus/shared';
import { SEARCH_TYPES, type SearchType } from '@/lib/api/search';

/**
 * Search page URL state: ?q=<text>&type=<one type>&team=<uuid>&project=<uuid>.
 * Invalid values are dropped so a hand-edited URL never produces a 400.
 */
export interface SearchUrlState {
  q: string;
  type: SearchType | 'all';
  teamId: string | null;
  projectId: string | null;
}

export function parseSearchUrl(search: URLSearchParams): SearchUrlState {
  const type = search.get('type');
  const team = search.get('team');
  const project = search.get('project');
  return {
    q: search.get('q') ?? '',
    type: type && (SEARCH_TYPES as readonly string[]).includes(type) ? (type as SearchType) : 'all',
    teamId: team && isUuid(team) ? team : null,
    projectId: project && isUuid(project) ? project : null,
  };
}

export function searchQueryString(state: SearchUrlState): string {
  const out = new URLSearchParams();
  if (state.q) out.set('q', state.q);
  if (state.type !== 'all') out.set('type', state.type);
  if (state.teamId) out.set('team', state.teamId);
  if (state.projectId) out.set('project', state.projectId);
  const s = out.toString();
  return s ? `?${s}` : '';
}
