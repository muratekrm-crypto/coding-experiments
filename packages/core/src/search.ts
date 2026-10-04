import type { Db } from '@nexus/db';
import type { SearchEntityType } from '@nexus/shared';
import type { SearchHit } from '@nexus/shared/schemas';

/*
 * Search abstraction. `SearchProvider` is what services depend on; the PostgreSQL
 * implementation uses the `search_documents` index (tsvector + trigram) maintained by
 * `nexus_search_reindex`. A dedicated engine (OpenSearch, Meilisearch, Typesense) can
 * implement the same interface; access control is always applied by the provider using
 * the caller's accessible scopes, never by trusting the index content.
 */

export interface SearchAccess {
  userId: string;
  isAdmin: boolean;
  isGuest: boolean;
  teamIds: readonly string[];
  spaceIds: readonly string[];
  channelIds: readonly string[];
}

export interface SearchRequest {
  orgId: string;
  orgSlug: string;
  text: string;
  types?: readonly SearchEntityType[] | undefined;
  teamId?: string | undefined;
  limit: number;
  access: SearchAccess;
}

export interface SearchProvider {
  search(request: SearchRequest): Promise<SearchHit[]>;
  indexEntity(orgId: string, entityType: SearchEntityType, entityId: string): Promise<void>;
  reindexOrganization(orgId: string): Promise<number>;
}

/** Splits user input into safe prefix terms (letters/digits only — no tsquery syntax). */
export function searchTerms(text: string): string[] {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0)
    .slice(0, 8)
    .map((t) => t.slice(0, 64));
}

export function toTsQuery(terms: readonly string[]): string {
  return terms.map((t) => `${t}:*`).join(' & ');
}

function fold(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').toLowerCase();
}

/** A short plain-text window around the first matching term (client highlights terms). */
export function makeSnippet(body: string, terms: readonly string[], radius = 80): string | null {
  if (!body) return null;
  const folded = fold(body);
  let idx = -1;
  for (const t of terms) {
    const i = folded.indexOf(fold(t));
    if (i !== -1 && (idx === -1 || i < idx)) idx = i;
  }
  if (folded.length !== body.length) idx = -1; // folding changed offsets; fall back to the start
  const start = Math.max(0, idx === -1 ? 0 : idx - radius);
  const end = Math.min(body.length, (idx === -1 ? 0 : idx) + radius * 2);
  const snippet = body.slice(start, end).replace(/\s+/g, ' ').trim();
  return (start > 0 ? '… ' : '') + snippet + (end < body.length ? ' …' : '');
}

interface Row {
  entity_type: SearchEntityType;
  entity_id: string;
  title: string;
  body: string;
  meta: Record<string, unknown>;
  team_id: string | null;
  channel_id: string | null;
  entity_updated_at: Date;
  score: number;
}

export function hrefFor(
  orgSlug: string,
  row: Pick<Row, 'entity_type' | 'entity_id' | 'meta' | 'channel_id'>,
): string {
  const base = `/${orgSlug}`;
  const meta = row.meta ?? {};
  switch (row.entity_type) {
    case 'ISSUE':
      return `${base}/issue/${String(meta['identifier'] ?? row.entity_id)}`;
    case 'PROJECT':
      return `${base}/project/${row.entity_id}`;
    case 'DOCUMENT':
      return `${base}/docs/${row.entity_id}`;
    case 'TEAM':
      return `${base}/team/${String(meta['key'] ?? row.entity_id)}/issues`;
    case 'CHANNEL':
      return `${base}/chat/${row.entity_id}`;
    case 'MESSAGE':
      return `${base}/chat/${row.channel_id ?? ''}?message=${row.entity_id}`;
    case 'MEMBER':
      return `${base}/settings/members?user=${String(meta['userId'] ?? '')}`;
  }
}

export class PostgresSearchProvider implements SearchProvider {
  constructor(private readonly db: Db) {}

  async search(req: SearchRequest): Promise<SearchHit[]> {
    const terms = searchTerms(req.text);
    if (terms.length === 0) return [];
    const tsquery = toTsQuery(terms);
    const normalized = terms.join(' ');
    const useTrigram = normalized.length >= 3;
    const a = req.access;
    const types = req.types && req.types.length > 0 ? req.types : null;
    const teamIds = [...a.teamIds];
    const spaceIds = [...a.spaceIds];
    const channelIds = [...a.channelIds];

    const rows = await this.db.$queryRaw<Row[]>`
      WITH q AS (SELECT to_tsquery('simple', nexus_unaccent(${tsquery})) AS tsq, lower(nexus_unaccent(${normalized})) AS norm)
      SELECT sd.entity_type, sd.entity_id, sd.title, left(sd.body, 4000) AS body, sd.meta, sd.team_id, sd.channel_id,
             sd.entity_updated_at,
             (ts_rank_cd(sd.tsv, q.tsq) * 4
               + CASE WHEN ${useTrigram} THEN similarity(sd.search_title, q.norm) ELSE 0 END
               + CASE WHEN sd.search_title LIKE q.norm || '%' THEN 0.5 ELSE 0 END)::float8 AS score
        FROM search_documents sd, q
       WHERE sd.organization_id = ${req.orgId}::uuid
         AND (${types}::search_entity_type[] IS NULL OR sd.entity_type = ANY (${types}::search_entity_type[]))
         AND (${req.teamId ?? null}::uuid IS NULL OR sd.team_id = ${req.teamId ?? null}::uuid)
         AND (
              (sd.tsv @@ q.tsq AND (sd.entity_type <> 'MEMBER' OR NOT ${a.isGuest}))
           OR (${useTrigram} AND sd.search_title % q.norm)
         )
         AND (
              sd.entity_type = 'MEMBER'
           OR (sd.entity_type IN ('TEAM', 'ISSUE') AND sd.team_id = ANY (${teamIds}::uuid[]))
           OR (sd.entity_type = 'PROJECT' AND (
                 ${a.isAdmin}
              OR (sd.meta -> 'teamIds') ?| ${teamIds}::text[]
              OR (jsonb_array_length(coalesce(sd.meta -> 'teamIds', '[]'::jsonb)) = 0 AND NOT ${a.isGuest})
              OR sd.meta ->> 'leadId' = ${a.userId}
              OR (sd.meta -> 'memberIds') ? ${a.userId}))
           OR (sd.entity_type = 'DOCUMENT' AND sd.space_id = ANY (${spaceIds}::uuid[]))
           OR (sd.entity_type IN ('CHANNEL', 'MESSAGE') AND sd.channel_id = ANY (${channelIds}::uuid[]))
         )
       ORDER BY score DESC, sd.entity_updated_at DESC
       LIMIT ${req.limit}`;

    return rows.map((r) => ({
      type: r.entity_type,
      id: r.entity_id,
      title: r.entity_type === 'MESSAGE' ? (makeSnippet(r.body, terms, 60) ?? r.title) : r.title,
      snippet:
        r.entity_type === 'MESSAGE'
          ? r.title
          : r.entity_type === 'MEMBER'
            ? a.isGuest
              ? null
              : r.body
            : makeSnippet(r.body, terms),
      href: hrefFor(req.orgSlug, r),
      score: Number(r.score),
      updatedAt: r.entity_updated_at.toISOString(),
      meta: sanitizeMeta(r.entity_type, r.meta, a.isGuest),
    }));
  }

  async indexEntity(orgId: string, entityType: SearchEntityType, entityId: string): Promise<void> {
    await this.db
      .$queryRaw`SELECT nexus_search_reindex(${orgId}::uuid, ${entityType}::search_entity_type, ${entityId}::uuid)`;
  }

  async reindexOrganization(orgId: string): Promise<number> {
    const rows = await this.db.$queryRaw<
      { n: number }[]
    >`SELECT nexus_search_reindex(${orgId}::uuid) AS n`;
    return Number(rows[0]?.n ?? 0);
  }
}

/** Index metadata carries internal ids used for filtering; only expose display fields. */
function sanitizeMeta(
  type: SearchEntityType,
  meta: Record<string, unknown>,
  isGuest: boolean,
): Record<string, unknown> {
  const pick = (...keys: string[]) =>
    Object.fromEntries(keys.filter((k) => k in meta).map((k) => [k, meta[k]]));
  switch (type) {
    case 'ISSUE':
      return pick('identifier', 'stateType', 'stateName', 'stateColor', 'priority', 'archived');
    case 'PROJECT':
      return pick('status', 'icon', 'color', 'archived');
    case 'DOCUMENT':
      return pick('kind', 'icon', 'archived');
    case 'TEAM':
      return pick('key', 'icon', 'color', 'archived');
    case 'CHANNEL':
      return pick('type', 'archived');
    case 'MESSAGE':
      return pick('channelName', 'channelType', 'authorId', 'createdAt');
    case 'MEMBER':
      return isGuest ? pick('userId', 'avatarUrl') : pick('userId', 'avatarUrl', 'role');
  }
}
