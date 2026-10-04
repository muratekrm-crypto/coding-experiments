/**
 * Search abstraction. The default implementation (PostgresSearchProvider in
 * ./postgres.ts) uses tsvector/GIN + pg_trgm. A dedicated engine (OpenSearch, Meilisearch,
 * Typesense) can replace it by implementing this interface and consuming domain events for
 * indexing; callers never issue search SQL directly.
 *
 * Authorization is NOT delegated to the engine: callers pass the set of team / space / channel
 * ids the viewer may read, and providers must filter on them.
 */
export const SEARCH_ENTITY_TYPES = [
  'issue',
  'project',
  'document',
  'team',
  'user',
  'channel',
  'message',
] as const;
export type SearchEntityType = (typeof SEARCH_ENTITY_TYPES)[number];

export interface SearchScope {
  organizationId: string;
  viewerId: string;
  readableTeamIds: readonly string[];
  readableSpaceIds: readonly string[];
  readableChannelIds: readonly string[];
  /** Projects readable through explicit membership (beyond team access). */
  readableProjectIds: readonly string[];
  /** Guests cannot browse the member directory or org-wide (team-less) projects. */
  isGuest: boolean;
  /** Member emails are searchable/visible only to owners, admins and members (not guests/viewers). */
  canSeeMemberEmails: boolean;
}

export interface SearchQuery {
  text: string;
  types: readonly SearchEntityType[];
  limit: number;
  /** Optional narrowing filters. */
  teamId?: string;
  projectId?: string;
}

export interface SearchHit {
  type: SearchEntityType;
  id: string;
  title: string;
  /** Snippet with <mark>…</mark> highlights; all other text is HTML-escaped by the provider. */
  snippet: string | null;
  url: string;
  score: number;
  meta: Record<string, unknown>;
}

export interface SearchProvider {
  readonly name: string;
  search(scope: SearchScope, query: SearchQuery): Promise<SearchHit[]>;
}
