/**
 * API contracts for the search module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 */
import { z } from 'zod';
import { LIMITS } from '../domain/constants';
import { csv, isoDateTime, uuidSchema } from './common';

/** Searchable entity types (mirrors SEARCH_ENTITY_TYPES in apps/server/src/search/provider.ts). */
export const SEARCH_TYPES = [
  'issue',
  'project',
  'document',
  'team',
  'user',
  'channel',
  'message',
] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

export const SEARCH_LIMIT_MAX = 50;
export const SEARCH_LIMIT_DEFAULT = 20;
/** Recent searches kept per user and organization. */
export const RECENT_SEARCHES_MAX = 10;

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;
/** Bidi overrides/isolates and the BOM are invisible and only useful for spoofing. */
const INVISIBLE_CONTROLS = /[\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/**
 * Normalize a search string: reject control characters (including newlines and tabs), apply
 * NFKC (full-width / compatibility forms fold to their canonical letters), drop bidi controls,
 * collapse whitespace and trim. Pure — shared by the web client and the server.
 */
export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').replace(INVISIBLE_CONTROLS, '').replace(/\s+/g, ' ').trim();
}

/** Search text: 1..LIMITS.searchQueryMax characters after normalization. */
export const searchTextSchema = z
  .string()
  // Cheap guard before normalizing attacker-sized input.
  .max(LIMITS.searchQueryMax * 4, `Must be at most ${LIMITS.searchQueryMax} characters`)
  .refine((s) => !CONTROL_CHARS.test(s), 'Must not contain control characters')
  .transform(normalizeSearchText)
  .pipe(
    z
      .string()
      .min(1, 'Enter a search term')
      .max(LIMITS.searchQueryMax, `Must be at most ${LIMITS.searchQueryMax} characters`),
  );

export const searchQuery = z.object({
  q: searchTextSchema,
  /** Comma-separated (or repeated) entity types; all types when omitted. */
  types: csv(z.enum(SEARCH_TYPES), SEARCH_TYPES.length).optional(),
  /** Narrow to one team (issues, projects, documents of its spaces, channels, members). */
  teamId: uuidSchema.optional(),
  /** Narrow to one project (issues, documents, linked teams, members). */
  projectId: uuidSchema.optional(),
  limit: z.coerce.number().int().min(1).max(SEARCH_LIMIT_MAX).default(SEARCH_LIMIT_DEFAULT),
});
export type SearchQueryInput = z.input<typeof searchQuery>;

export const searchHitSchema = z.object({
  type: z.enum(SEARCH_TYPES),
  id: z.uuid(),
  /** Plain text (never HTML) — render as text. */
  title: z.string(),
  /**
   * HTML fragment: the only markup is <mark>…</mark>; everything else is escaped by the server.
   * Null when there is nothing to show beyond the title.
   */
  snippet: z.string().nullable(),
  /** App path including the org slug, e.g. "/acme/issue/ENG-42". */
  url: z.string(),
  /** Normalized relevance in [0, 1]; an exact issue identifier match scores 1. */
  score: z.number().min(0).max(1),
  /**
   * Type-specific display data. Always includes `titleHtml` (escaped title with <mark>
   * highlights). Issues: identifier, teamId, teamKey, stateName, stateType, stateColor,
   * priority, assigneeId. Projects: status, health, icon, color. Documents: spaceId, spaceName,
   * icon, kind. Teams: key, icon, color, visibility. Users: avatarUrl, role, email (only for
   * owner/admin/member viewers). Channels: type, topic. Messages: channelId, channelName,
   * channelType, authorId, authorName, threadRootId, createdAt.
   */
  meta: z.record(z.string(), z.unknown()),
});
export type SearchHit = z.infer<typeof searchHitSchema>;

export const searchResponse = z.object({ data: z.array(searchHitSchema) });

// ------------------------------------------------------------------------- recent searches

export const recentSearchBody = z.object({ query: searchTextSchema }).strict();

export const recentSearchSchema = z.object({
  id: z.uuid(),
  query: z.string(),
  createdAt: isoDateTime,
});
export type RecentSearch = z.infer<typeof recentSearchSchema>;

export const recentSearchListResponse = z.object({ data: z.array(recentSearchSchema) });
