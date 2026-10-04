import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '@nexus/db';
import { orgRoutes } from '@nexus/shared';
import {
  SEARCH_ENTITY_TYPES,
  type SearchEntityType,
  type SearchHit,
  type SearchProvider,
  type SearchQuery,
  type SearchScope,
} from './provider';
import {
  HEADLINE_FROM,
  HEADLINE_TO,
  HL_START,
  HL_STOP,
  escapeHtml,
  excerpt,
  hasHighlight,
  parseSearchText,
  renderHighlight,
  type ParsedSearchText,
} from './text';

/**
 * PostgreSQL full-text search provider (tsvector + GIN, pg_trgm for fuzzy title matches).
 *
 * One statement per entity type runs in parallel; each returns its best `perType` candidates
 * with a score normalized to [0, 1) (exact issue identifier = 1). Scores are combined as
 *   text relevance  ts_rank_cd(vector, query, 32) = rank / (rank + 1)  ∈ [0, 1)
 *   fuzzy title     word_similarity(query, title)                       ∈ [0, 1]
 *   name bonuses    exact / prefix / word-prefix / substring name matches
 * then weighted per type (TYPE_WEIGHT) and merged. ts_headline — the expensive part — only runs
 * for the merged top results.
 *
 * Authorization is applied in every statement from the SearchScope (readable team / space /
 * channel / project ids computed by the caller with the authz loaders) and every statement is
 * tenant-scoped by organization_id.
 */

export const TYPE_WEIGHT: Readonly<Record<SearchEntityType, number>> = {
  issue: 1,
  project: 1,
  team: 1,
  document: 0.95,
  user: 0.95,
  channel: 0.9,
  message: 0.85,
};

/** Per-type candidate cap when several types are searched together. */
export const PER_TYPE_CAP = 10;
/**
 * Large-table statements (issues, documents, messages) score at most this many candidates.
 * Matching is index-assisted but ranking (ts_rank_cd, word_similarity) costs per row, so a
 * very common term would otherwise rank most of the table. The window keeps exact identifier
 * matches and title substring matches first, then the most recently updated rows.
 */
export const RANK_WINDOW = 300;
/** Body text handed to ts_headline is truncated (headline cost is linear in the text length). */
const HEADLINE_TEXT_MAX = 20_000;
/** Minimum word_similarity for fuzzy matches on small, unindexed name columns. */
const NAME_SIMILARITY_MIN = 0.5;
/**
 * word_similarity threshold for the index-assisted `title %> query` typo match. pg_trgm's
 * default (0.6) misses common transpositions ("onbaording" vs "onboarding" ≈ 0.47).
 */
export const TITLE_FUZZY_THRESHOLD = 0.45;

const BODY_HEADLINE_OPTIONS = `StartSel=${HL_START}, StopSel=${HL_STOP}, MaxWords=35, MinWords=12, ShortWord=2, MaxFragments=2, FragmentDelimiter=" … "`;
const TITLE_HEADLINE_OPTIONS = `StartSel=${HL_START}, StopSel=${HL_STOP}, HighlightAll=true`;
const MENTION_TEXT_RE = /<@([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})>/gi;

export interface SearchCandidate {
  type: SearchEntityType;
  id: string;
  title: string;
  /** Raw relevance in [0, 1]; `exact` candidates always rank first. */
  score: number;
  exact: boolean;
  url: string;
  meta: Record<string, unknown>;
}

type Row = Record<string, unknown>;

export interface SearchStatement {
  type: SearchEntityType;
  query: SQL;
  /** Uses the `%>` operator: run with TITLE_FUZZY_THRESHOLD as the transaction-local GUC. */
  fuzzyTitle: boolean;
  map(row: Row): SearchCandidate;
}

const str = (v: unknown): string => (v == null ? '' : String(v));
const strOrNull = (v: unknown): string | null => (v == null ? null : String(v));
const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v ?? 0));
const iso = (v: unknown): string | null =>
  v instanceof Date ? v.toISOString() : v == null ? null : new Date(String(v)).toISOString();

const uuidArray = (ids: readonly string[]) => sql`${sql.param([...ids])}::uuid[]`;

/** websearch syntax for the head + prefix match for the term being typed. */
export function tsQuerySql(p: ParsedSearchText): SQL {
  if (p.prefix) {
    const prefix = sql`to_tsquery('simple', quote_literal(${p.prefix}) || ':*')`;
    if (!p.head) return prefix;
    const head = sql`websearch_to_tsquery('simple', ${p.head})`;
    return p.prefixOr ? sql`(${head} || ${prefix})` : sql`(${head} && ${prefix})`;
  }
  return sql`websearch_to_tsquery('simple', ${p.text})`;
}

/** Score for short name-like columns: exact > prefix > word prefix > substring, or fuzzy. */
function nameScore(column: SQL, p: ParsedSearchText, exact = 0.95): SQL {
  const fuzzy = p.trigram ? sql`0.7 * word_similarity(${p.text}, ${column})` : sql`0`;
  return sql`GREATEST(
    CASE
      WHEN lower(${column}) = lower(${p.text}) THEN ${exact}
      WHEN ${column} ILIKE ${p.likePrefix} THEN 0.85
      WHEN ${column} ILIKE ${p.likeWordPrefix} THEN 0.8
      WHEN ${column} ILIKE ${p.likeContains} THEN 0.65
      ELSE 0
    END,
    ${fuzzy}
  )`;
}

function nameMatches(column: SQL, p: ParsedSearchText): SQL {
  return p.trigram
    ? sql`(${column} ILIKE ${p.likeContains} OR word_similarity(${p.text}, ${column}) >= ${NAME_SIMILARITY_MIN})`
    : sql`${column} ILIKE ${p.likeContains}`;
}

/** Full-text score in [0.35, 1) when the vector matches, 0 otherwise. */
function ftsScore(vector: SQL, tsq: SQL, base = 0.35, span = 0.65): SQL {
  return sql`CASE WHEN ${vector} @@ ${tsq} THEN ${base} + ${span} * ts_rank_cd(${vector}, ${tsq}, 32) ELSE 0 END`;
}

const or = (parts: readonly (SQL | null)[]): SQL | null => {
  const present = parts.filter((x): x is SQL => x !== null);
  return present.length === 0 ? null : sql`(${sql.join(present, sql` OR `)})`;
};

function headline(expr: SQL, tsq: SQL, options: string): SQL {
  return sql`ts_headline('simple', translate(${expr}, ${HEADLINE_FROM}, ${HEADLINE_TO}), ${tsq}, ${options})`;
}

export class PostgresSearchProvider implements SearchProvider {
  readonly name = 'postgres';
  constructor(protected readonly db: Database) {}

  async search(scope: SearchScope, query: SearchQuery): Promise<SearchHit[]> {
    const parsed = parseSearchText(query.text);
    if (!parsed) return [];
    const statements = this.buildStatements(scope, query, parsed);
    const results = await Promise.all(
      statements.map(async (s) => (await this.run(s)).map((r) => s.map(r))),
    );
    const top = mergeCandidates(results.flat(), query.limit);
    return this.decorate(scope, parsed, top);
  }

  /**
   * Execute a statement (optionally transformed, e.g. wrapped in EXPLAIN by the benchmark).
   * The fuzzy threshold is a GUC, so statements using `%>` run in a short transaction that sets
   * it locally — pooled connections never keep the changed setting.
   */
  async run(statement: SearchStatement, transform: (q: SQL) => SQL = (q) => q): Promise<Row[]> {
    if (!statement.fuzzyTitle) return (await this.db.execute(transform(statement.query))).rows;
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT set_config('pg_trgm.word_similarity_threshold', ${String(TITLE_FUZZY_THRESHOLD)}, true)`,
      );
      return (await tx.execute(transform(statement.query))).rows;
    });
  }

  /** Statements for each requested type (exposed for the benchmark's EXPLAIN ANALYZE). */
  buildStatements(
    scope: SearchScope,
    query: SearchQuery,
    parsed: ParsedSearchText | null = parseSearchText(query.text),
  ): SearchStatement[] {
    if (!parsed) return [];
    const types = query.types.length > 0 ? [...new Set(query.types)] : [...SEARCH_ENTITY_TYPES];
    const perType = types.length === 1 ? query.limit : Math.min(query.limit, PER_TYPE_CAP);
    const builders: Record<SearchEntityType, () => SearchStatement | null> = {
      issue: () => this.issueStatement(scope, query, parsed, perType),
      project: () => this.projectStatement(scope, query, parsed, perType),
      document: () => this.documentStatement(scope, query, parsed, perType),
      team: () => this.teamStatement(scope, query, parsed, perType),
      user: () => this.userStatement(scope, query, parsed, perType),
      channel: () => this.channelStatement(scope, query, parsed, perType),
      message: () => this.messageStatement(scope, query, parsed, perType),
    };
    return types.map((t) => builders[t]()).filter((s): s is SearchStatement => s !== null);
  }

  // ------------------------------------------------------------------------------ issues

  private issueStatement(
    scope: SearchScope,
    q: SearchQuery,
    p: ParsedSearchText,
    limit: number,
  ): SearchStatement | null {
    if (scope.readableTeamIds.length === 0) return null;
    const tsq = tsQuerySql(p);
    const exact = p.identifier
      ? sql`(i.team_id = (SELECT t2.id FROM teams t2 WHERE t2.organization_id = ${scope.organizationId} AND t2.key = ${p.identifier.teamKey}) AND i.number = ${p.identifier.number})`
      : null;
    const fts = p.fullText ? sql`i.search_vector @@ ${tsq}` : null;
    const fuzzy = p.trigram ? sql`i.title %> ${p.text}` : null;
    const matches = or([exact, fts, fuzzy]);
    if (!matches) return null;
    const textScore = p.fullText ? ftsScore(sql`i.search_vector`, tsq) : sql`0`;
    const fuzzyScore = p.trigram ? sql`0.75 * word_similarity(${p.text}, i.title)` : sql`0`;
    const score = sql`(CASE WHEN i.exact THEN 1.0 ELSE LEAST(0.99,
        GREATEST(${textScore}, ${fuzzyScore})
        + CASE WHEN lower(i.title) = lower(${p.text}) THEN 0.25
               WHEN i.title ILIKE ${p.likeContains} THEN 0.1 ELSE 0 END) END)::float8`;
    const candidates = sql`
      SELECT i.id, i.title, i.number, i.team_id, i.state_id, i.priority, i.assignee_id,
             i.archived_at, i.updated_at, i.search_vector, ${exact ?? sql`false`} AS exact
      FROM issues i
      WHERE i.organization_id = ${scope.organizationId}
        AND i.team_id = ANY(${uuidArray(scope.readableTeamIds)})
        AND (i.archived_at IS NULL${exact ? sql` OR ${exact}` : sql``})
        ${q.teamId ? sql`AND i.team_id = ${q.teamId}` : sql``}
        ${q.projectId ? sql`AND i.project_id = ${q.projectId}` : sql``}
        AND ${matches}
      ORDER BY exact DESC, (i.title ILIKE ${p.likeContains}) DESC, i.updated_at DESC
      LIMIT ${RANK_WINDOW}`;
    const query = sql`
      SELECT i.id, i.title, i.number, i.team_id, t.key AS team_key, i.priority, i.assignee_id,
             i.archived_at, ws.name AS state_name, ws.type AS state_type, ws.color AS state_color,
             i.exact, ${score} AS score
      FROM (${candidates}) i
      JOIN teams t ON t.id = i.team_id
      JOIN workflow_states ws ON ws.id = i.state_id
      ORDER BY score DESC, i.updated_at DESC, i.id
      LIMIT ${limit}`;
    return {
      type: 'issue',
      query,
      fuzzyTitle: p.trigram,
      map: (r) => {
        const identifier = `${str(r.team_key)}-${num(r.number)}`;
        return {
          type: 'issue',
          id: str(r.id),
          title: str(r.title),
          score: num(r.score),
          exact: r.exact === true,
          url: orgRoutes.issue(identifier),
          meta: {
            identifier,
            teamId: str(r.team_id),
            teamKey: str(r.team_key),
            stateName: str(r.state_name),
            stateType: str(r.state_type),
            stateColor: str(r.state_color),
            priority: num(r.priority),
            assigneeId: strOrNull(r.assignee_id),
            archived: r.archived_at != null,
          },
        };
      },
    };
  }

  // ---------------------------------------------------------------------------- projects

  private projectStatement(
    scope: SearchScope,
    q: SearchQuery,
    p: ParsedSearchText,
    limit: number,
  ): SearchStatement | null {
    const tsq = tsQuerySql(p);
    const vector = sql`(setweight(to_tsvector('simple', p.name), 'A') || setweight(to_tsvector('simple', left(p.description_text, ${HEADLINE_TEXT_MAX})), 'B'))`;
    const matches = or([nameMatches(sql`p.name`, p), p.fullText ? sql`${vector} @@ ${tsq}` : null]);
    const textScore = p.fullText ? ftsScore(vector, tsq, 0.3, 0.6) : sql`0`;
    // Mirrors canReadProject: explicit membership, a readable linked team, or team-less
    // projects for non-guests (owners/admins read every team, so they see every project).
    const readable = sql`(
      p.id = ANY(${uuidArray(scope.readableProjectIds)})
      OR EXISTS (SELECT 1 FROM project_teams pt WHERE pt.project_id = p.id AND pt.team_id = ANY(${uuidArray(scope.readableTeamIds)}))
      ${scope.isGuest ? sql`` : sql`OR NOT EXISTS (SELECT 1 FROM project_teams pt WHERE pt.project_id = p.id)`}
    )`;
    const query = sql`
      SELECT p.id, p.name, p.status, p.health, p.icon, p.color,
             LEAST(0.99, GREATEST(${nameScore(sql`p.name`, p)}, ${textScore}))::float8 AS score
      FROM projects p
      WHERE p.organization_id = ${scope.organizationId}
        AND p.archived_at IS NULL
        AND ${readable}
        ${q.teamId ? sql`AND EXISTS (SELECT 1 FROM project_teams pt WHERE pt.project_id = p.id AND pt.team_id = ${q.teamId})` : sql``}
        ${q.projectId ? sql`AND p.id = ${q.projectId}` : sql``}
        AND ${matches!}
      ORDER BY score DESC, p.updated_at DESC, p.id
      LIMIT ${limit}`;
    return {
      type: 'project',
      query,
      fuzzyTitle: false,
      map: (r) => ({
        type: 'project',
        id: str(r.id),
        title: str(r.name),
        score: num(r.score),
        exact: false,
        url: orgRoutes.project(str(r.id)),
        meta: {
          status: str(r.status),
          health: strOrNull(r.health),
          icon: strOrNull(r.icon),
          color: strOrNull(r.color),
        },
      }),
    };
  }

  // --------------------------------------------------------------------------- documents

  private documentStatement(
    scope: SearchScope,
    q: SearchQuery,
    p: ParsedSearchText,
    limit: number,
  ): SearchStatement | null {
    if (scope.readableSpaceIds.length === 0) return null;
    const tsq = tsQuerySql(p);
    const matches = or([
      p.fullText ? sql`d.search_vector @@ ${tsq}` : null,
      p.trigram ? sql`d.title %> ${p.text}` : null,
    ]);
    if (!matches) return null;
    const textScore = p.fullText ? ftsScore(sql`d.search_vector`, tsq) : sql`0`;
    const fuzzyScore = p.trigram ? sql`0.75 * word_similarity(${p.text}, d.title)` : sql`0`;
    const candidates = sql`
      SELECT d.id, d.title, d.icon, d.kind, d.space_id, d.updated_at, d.search_vector
      FROM documents d
      JOIN spaces s ON s.id = d.space_id
      WHERE d.organization_id = ${scope.organizationId}
        AND d.space_id = ANY(${uuidArray(scope.readableSpaceIds)})
        AND d.archived_at IS NULL
        AND s.archived_at IS NULL
        ${q.teamId ? sql`AND s.team_id = ${q.teamId}` : sql``}
        ${q.projectId ? sql`AND d.project_id = ${q.projectId}` : sql``}
        AND ${matches}
      ORDER BY (d.title ILIKE ${p.likeContains}) DESC, d.updated_at DESC
      LIMIT ${RANK_WINDOW}`;
    const query = sql`
      SELECT d.id, d.title, d.icon, d.kind, d.space_id, s.name AS space_name,
             LEAST(0.99, GREATEST(${textScore}, ${fuzzyScore})
               + CASE WHEN lower(d.title) = lower(${p.text}) THEN 0.25
                      WHEN d.title ILIKE ${p.likeContains} THEN 0.1 ELSE 0 END)::float8 AS score
      FROM (${candidates}) d
      JOIN spaces s ON s.id = d.space_id
      ORDER BY score DESC, d.updated_at DESC, d.id
      LIMIT ${limit}`;
    return {
      type: 'document',
      query,
      fuzzyTitle: p.trigram,
      map: (r) => ({
        type: 'document',
        id: str(r.id),
        title: str(r.title) || 'Untitled',
        score: num(r.score),
        exact: false,
        url: orgRoutes.doc(str(r.id)),
        meta: {
          spaceId: str(r.space_id),
          spaceName: str(r.space_name),
          icon: strOrNull(r.icon),
          kind: str(r.kind),
        },
      }),
    };
  }

  // ------------------------------------------------------------------------------- teams

  private teamStatement(
    scope: SearchScope,
    q: SearchQuery,
    p: ParsedSearchText,
    limit: number,
  ): SearchStatement | null {
    if (scope.readableTeamIds.length === 0) return null;
    const tsq = tsQuerySql(p);
    const description = sql`to_tsvector('simple', coalesce(t.description, ''))`;
    const matches = or([
      nameMatches(sql`t.name`, p),
      sql`lower(t.key) = lower(${p.text})`,
      p.fullText ? sql`${description} @@ ${tsq}` : null,
    ]);
    const textScore = p.fullText ? ftsScore(description, tsq, 0.3, 0.4) : sql`0`;
    const query = sql`
      SELECT t.id, t.name, t.key, t.icon, t.color, t.visibility,
             LEAST(0.99, GREATEST(
               CASE WHEN lower(t.key) = lower(${p.text}) THEN 0.97 ELSE 0 END,
               ${nameScore(sql`t.name`, p)},
               ${textScore}))::float8 AS score
      FROM teams t
      WHERE t.organization_id = ${scope.organizationId}
        AND t.id = ANY(${uuidArray(scope.readableTeamIds)})
        AND t.archived_at IS NULL
        ${q.teamId ? sql`AND t.id = ${q.teamId}` : sql``}
        ${q.projectId ? sql`AND EXISTS (SELECT 1 FROM project_teams pt WHERE pt.team_id = t.id AND pt.project_id = ${q.projectId})` : sql``}
        AND ${matches!}
      ORDER BY score DESC, t.name, t.id
      LIMIT ${limit}`;
    return {
      type: 'team',
      query,
      fuzzyTitle: false,
      map: (r) => ({
        type: 'team',
        id: str(r.id),
        title: str(r.name),
        score: num(r.score),
        exact: false,
        url: orgRoutes.team(str(r.key)),
        meta: {
          key: str(r.key),
          icon: strOrNull(r.icon),
          color: strOrNull(r.color),
          visibility: str(r.visibility),
        },
      }),
    };
  }

  // ------------------------------------------------------------------------------- users

  private userStatement(
    scope: SearchScope,
    q: SearchQuery,
    p: ParsedSearchText,
    limit: number,
  ): SearchStatement | null {
    // Guests get no directory results.
    if (scope.isGuest) return null;
    const emailMatch = scope.canSeeMemberEmails ? sql`u.email ILIKE ${p.likeContains}` : null;
    const matches = or([nameMatches(sql`u.name`, p), emailMatch]);
    const emailScore = emailMatch
      ? sql`CASE WHEN ${emailMatch} THEN CASE WHEN u.email ILIKE ${p.likePrefix} THEN 0.75 ELSE 0.6 END ELSE 0 END`
      : sql`0`;
    const query = sql`
      SELECT u.id, u.name, u.avatar_url, m.role,
             ${scope.canSeeMemberEmails ? sql`u.email` : sql`NULL::text`} AS email,
             LEAST(0.99, GREATEST(${nameScore(sql`u.name`, p)}, ${emailScore}))::float8 AS score
      FROM memberships m
      JOIN users u ON u.id = m.user_id
      WHERE m.organization_id = ${scope.organizationId}
        AND u.deleted_at IS NULL
        ${q.teamId ? sql`AND EXISTS (SELECT 1 FROM team_members tm WHERE tm.team_id = ${q.teamId} AND tm.user_id = u.id)` : sql``}
        ${q.projectId ? sql`AND (EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = ${q.projectId} AND pm.user_id = u.id) OR EXISTS (SELECT 1 FROM projects lp WHERE lp.id = ${q.projectId} AND lp.organization_id = ${scope.organizationId} AND lp.lead_id = u.id))` : sql``}
        AND ${matches!}
      ORDER BY score DESC, lower(u.name), u.id
      LIMIT ${limit}`;
    return {
      type: 'user',
      query,
      fuzzyTitle: false,
      map: (r) => ({
        type: 'user',
        id: str(r.id),
        title: str(r.name),
        score: num(r.score),
        exact: false,
        url: orgRoutes.person(str(r.id)),
        meta: {
          avatarUrl: strOrNull(r.avatar_url),
          role: str(r.role),
          ...(scope.canSeeMemberEmails ? { email: strOrNull(r.email) } : {}),
        },
      }),
    };
  }

  // ---------------------------------------------------------------------------- channels

  private channelStatement(
    scope: SearchScope,
    q: SearchQuery,
    parsed: ParsedSearchText,
    limit: number,
  ): SearchStatement | null {
    if (scope.readableChannelIds.length === 0 || q.projectId) return null;
    // "#general" finds the channel named "general".
    const p = (parsed.text.startsWith('#') && parseSearchText(parsed.text.slice(1))) || parsed;
    const tsq = tsQuerySql(p);
    const about = sql`to_tsvector('simple', coalesce(c.topic, '') || ' ' || coalesce(c.description, ''))`;
    const matches = or([nameMatches(sql`c.name`, p), p.fullText ? sql`${about} @@ ${tsq}` : null]);
    const textScore = p.fullText ? ftsScore(about, tsq, 0.3, 0.4) : sql`0`;
    const query = sql`
      SELECT c.id, c.name, c.type, c.topic,
             LEAST(0.99, GREATEST(${nameScore(sql`c.name`, p)}, ${textScore}))::float8 AS score
      FROM channels c
      WHERE c.organization_id = ${scope.organizationId}
        AND c.id = ANY(${uuidArray(scope.readableChannelIds)})
        AND c.name IS NOT NULL
        AND c.archived_at IS NULL
        ${q.teamId ? sql`AND c.team_id = ${q.teamId}` : sql``}
        AND ${matches!}
      ORDER BY score DESC, lower(c.name), c.id
      LIMIT ${limit}`;
    return {
      type: 'channel',
      query,
      fuzzyTitle: false,
      map: (r) => ({
        type: 'channel',
        id: str(r.id),
        title: str(r.name),
        score: num(r.score),
        exact: false,
        url: orgRoutes.channel(str(r.id)),
        meta: { type: str(r.type), topic: strOrNull(r.topic) },
      }),
    };
  }

  // ---------------------------------------------------------------------------- messages

  private messageStatement(
    scope: SearchScope,
    q: SearchQuery,
    p: ParsedSearchText,
    limit: number,
  ): SearchStatement | null {
    if (scope.readableChannelIds.length === 0 || q.projectId || !p.fullText) return null;
    const tsq = tsQuerySql(p);
    // Messages: the newest matches form the ranking window (recency matters most in chat).
    const candidates = sql`
      SELECT m.id, left(m.body, 600) AS body, m.channel_id, m.author_id, m.thread_root_id,
             m.created_at, m.search_vector
      FROM messages m
      ${q.teamId ? sql`JOIN channels tc ON tc.id = m.channel_id AND tc.team_id = ${q.teamId}` : sql``}
      WHERE m.organization_id = ${scope.organizationId}
        AND m.channel_id = ANY(${uuidArray(scope.readableChannelIds)})
        AND m.deleted_at IS NULL
        AND m.search_vector @@ ${tsq}
      ORDER BY m.created_at DESC
      LIMIT ${RANK_WINDOW}`;
    const query = sql`
      SELECT m.id, m.body, m.channel_id, c.name AS channel_name, c.type AS channel_type,
             m.author_id, u.name AS author_name, m.thread_root_id, m.created_at,
             LEAST(0.99, 0.3 + 0.65 * ts_rank_cd(m.search_vector, ${tsq}, 32))::float8 AS score
      FROM (${candidates}) m
      JOIN channels c ON c.id = m.channel_id
      LEFT JOIN users u ON u.id = m.author_id
      ORDER BY score DESC, m.created_at DESC, m.id
      LIMIT ${limit}`;
    return {
      type: 'message',
      query,
      fuzzyTitle: false,
      map: (r) => {
        const channelId = str(r.channel_id);
        const threadRootId = strOrNull(r.thread_root_id);
        return {
          type: 'message',
          id: str(r.id),
          title: excerpt(str(r.body)),
          score: num(r.score),
          exact: false,
          url: orgRoutes.channel(channelId, {
            messageId: str(r.id),
            ...(threadRootId ? { threadId: threadRootId } : {}),
          }),
          meta: {
            channelId,
            channelName: strOrNull(r.channel_name),
            channelType: str(r.channel_type),
            authorId: strOrNull(r.author_id),
            authorName: strOrNull(r.author_name),
            threadRootId,
            createdAt: iso(r.created_at),
          },
        };
      },
    };
  }

  // --------------------------------------------------------------------------- highlights

  /** ts_headline for the final results only, then safe HTML rendering. */
  private async decorate(
    scope: SearchScope,
    p: ParsedSearchText,
    top: SearchCandidate[],
  ): Promise<SearchHit[]> {
    const byType = new Map<SearchEntityType, string[]>();
    for (const c of top) byType.set(c.type, [...(byType.get(c.type) ?? []), c.id]);
    // Mention tokens (<@uuid>) become "@Name" before highlighting, so fragments stay readable.
    const messageBodies = await this.resolvedMessageBodies(scope, byType.get('message') ?? []);
    const highlights = new Map<string, { title: string | null; body: string | null }>();
    await Promise.all(
      [...byType].map(async ([type, ids]) => {
        const statement = this.highlightStatement(scope, p, type, ids, messageBodies);
        const rows = (await this.db.execute(statement)).rows;
        for (const r of rows)
          highlights.set(`${type}:${str(r.id)}`, {
            title: strOrNull(r.title_hl),
            body: strOrNull(r.body_hl),
          });
      }),
    );

    return top.map((c) => {
      const hl = highlights.get(`${c.type}:${c.id}`) ?? { title: null, body: null };
      const resolvedBody = messageBodies.get(c.id);
      const title =
        c.type === 'message' && resolvedBody !== undefined ? excerpt(resolvedBody) : c.title;
      const titleHtml = hasHighlight(hl.title) ? renderHighlight(hl.title)! : escapeHtml(title);
      let snippet: string | null;
      if (hasHighlight(hl.body)) snippet = renderHighlight(hl.body);
      else if (hasHighlight(hl.title) && c.type !== 'user') snippet = titleHtml;
      else snippet = renderHighlight(hl.body);
      return {
        type: c.type,
        id: c.id,
        title,
        snippet,
        url: c.url,
        score: c.exact ? 1 : Math.round(c.score * TYPE_WEIGHT[c.type] * 10_000) / 10_000,
        meta: { ...c.meta, titleHtml },
      };
    });
  }

  private highlightStatement(
    scope: SearchScope,
    p: ParsedSearchText,
    type: SearchEntityType,
    ids: readonly string[],
    messageBodies: ReadonlyMap<string, string>,
  ): SQL {
    // Without lexemes there is nothing to mark: return plain text (escaped later).
    const tsq = p.fullText ? tsQuerySql(p) : null;
    const title = (expr: SQL) =>
      tsq
        ? headline(expr, tsq, TITLE_HEADLINE_OPTIONS)
        : sql`translate(${expr}, ${HEADLINE_FROM}, ${HEADLINE_TO})`;
    const body = (expr: SQL) =>
      tsq
        ? headline(sql`left(${expr}, ${HEADLINE_TEXT_MAX})`, tsq, BODY_HEADLINE_OPTIONS)
        : sql`translate(left(${expr}, 280), ${HEADLINE_FROM}, ${HEADLINE_TO})`;
    const idList = uuidArray(ids);
    const org = scope.organizationId;
    switch (type) {
      case 'issue':
        return sql`SELECT i.id, ${title(sql`i.title`)} AS title_hl, ${body(sql`i.description_text`)} AS body_hl
          FROM issues i WHERE i.organization_id = ${org} AND i.id = ANY(${idList})`;
      case 'project':
        return sql`SELECT p.id, ${title(sql`p.name`)} AS title_hl, ${body(sql`p.description_text`)} AS body_hl
          FROM projects p WHERE p.organization_id = ${org} AND p.id = ANY(${idList})`;
      case 'document':
        return sql`SELECT d.id, ${title(sql`d.title`)} AS title_hl, ${body(sql`d.content_text`)} AS body_hl
          FROM documents d WHERE d.organization_id = ${org} AND d.id = ANY(${idList})`;
      case 'team':
        return sql`SELECT t.id, ${title(sql`t.name`)} AS title_hl, ${body(sql`coalesce(t.description, '')`)} AS body_hl
          FROM teams t WHERE t.organization_id = ${org} AND t.id = ANY(${idList})`;
      case 'user':
        return sql`SELECT u.id, ${title(sql`u.name`)} AS title_hl, NULL::text AS body_hl
          FROM users u JOIN memberships m ON m.user_id = u.id AND m.organization_id = ${org}
          WHERE u.id = ANY(${idList})`;
      case 'channel':
        return sql`SELECT c.id, ${title(sql`c.name`)} AS title_hl,
            ${body(sql`concat_ws(' — ', c.topic, c.description)`)} AS body_hl
          FROM channels c WHERE c.organization_id = ${org} AND c.id = ANY(${idList})`;
      case 'message': {
        // Bodies were loaded tenant-scoped by resolvedMessageBodies (mentions already resolved).
        const present = ids.filter((id) => messageBodies.has(id));
        const bodies = present.map((id) => messageBodies.get(id)!);
        return sql`SELECT x.id, NULL::text AS title_hl, ${body(sql`x.body`)} AS body_hl
          FROM unnest(${uuidArray(present)}, ${sql.param(bodies)}::text[]) AS x(id, body)`;
      }
    }
  }

  /** Message bodies with <@uuid> mention tokens replaced by "@Name" (org members only). */
  private async resolvedMessageBodies(
    scope: SearchScope,
    ids: readonly string[],
  ): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = (
      await this.db.execute(sql`
        SELECT m.id, m.body FROM messages m
        WHERE m.organization_id = ${scope.organizationId} AND m.id = ANY(${uuidArray(ids)})`)
    ).rows;
    const mentioned = new Set<string>();
    for (const r of rows)
      for (const m of str(r.body).matchAll(MENTION_TEXT_RE)) mentioned.add(m[1]!.toLowerCase());
    const names = new Map<string, string>();
    if (mentioned.size > 0) {
      const users = (
        await this.db.execute(sql`
          SELECT u.id, u.name FROM users u
          JOIN memberships mb ON mb.user_id = u.id AND mb.organization_id = ${scope.organizationId}
          WHERE u.id = ANY(${uuidArray([...mentioned])})`)
      ).rows;
      for (const u of users) names.set(str(u.id), str(u.name));
    }
    return new Map(
      rows.map((r) => [
        str(r.id),
        str(r.body).replace(
          MENTION_TEXT_RE,
          (_m, id: string) => `@${names.get(id.toLowerCase()) ?? 'unknown'}`,
        ),
      ]),
    );
  }
}

/** Merge per-type candidates: exact identifier matches first, then weighted score. */
export function mergeCandidates(
  candidates: readonly SearchCandidate[],
  limit: number,
): SearchCandidate[] {
  const order = new Map(SEARCH_ENTITY_TYPES.map((t, i) => [t, i]));
  const weighted = (c: SearchCandidate) => (c.exact ? 2 : c.score * TYPE_WEIGHT[c.type]);
  return [...candidates]
    .sort(
      (a, b) =>
        weighted(b) - weighted(a) ||
        order.get(a.type)! - order.get(b.type)! ||
        a.title.localeCompare(b.title) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}
