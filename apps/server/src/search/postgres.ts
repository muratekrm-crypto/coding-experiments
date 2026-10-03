import type { Database } from '@nexus/db';
import type { SearchHit, SearchProvider, SearchQuery, SearchScope } from './provider';

/**
 * PostgreSQL full-text search provider (tsvector + GIN, pg_trgm for fuzzy title matches).
 * Implemented by the search module.
 */
export class PostgresSearchProvider implements SearchProvider {
  readonly name = 'postgres';
  constructor(protected readonly db: Database) {}

  async search(_scope: SearchScope, _query: SearchQuery): Promise<SearchHit[]> {
    return [];
  }
}
