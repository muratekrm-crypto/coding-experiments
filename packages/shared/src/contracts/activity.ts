/**
 * API contracts for the activity module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 */
import { z } from 'zod';
import { ACTOR_TYPES } from '../domain/constants';
import { isoDateTime, paginationQuery, userSummarySchema, uuidSchema } from './common';

export const ACTIVITY_FEED_ENTITY_TYPES = ['issue', 'project', 'document'] as const;
export type ActivityFeedEntityType = (typeof ACTIVITY_FEED_ENTITY_TYPES)[number];

/**
 * History of one entity, newest first. The project feed also aggregates the activity of the
 * project's issues, milestones and documents that the caller can read.
 */
export const entityActivityQuery = paginationQuery.extend({
  entityType: z.enum(ACTIVITY_FEED_ENTITY_TYPES),
  entityId: uuidSchema,
});
export type EntityActivityQuery = z.infer<typeof entityActivityQuery>;

/** Organization-wide feed restricted to teams / projects / spaces the caller can read. */
export const recentActivityQuery = paginationQuery;
export type RecentActivityQuery = z.infer<typeof recentActivityQuery>;

export const activityChangeSchema = z.object({ from: z.unknown(), to: z.unknown() });

/** Display data for the item an activity entry is about (null when it no longer exists). */
export const activityEntitySchema = z.object({
  title: z.string(),
  /** Issue identifier such as ENG-42 (issues only). */
  identifier: z.string().nullable(),
  /** App path relative to the organization root (prefix with `/<orgSlug>`), see orgRoutes. */
  path: z.string().nullable(),
});
export type ActivityEntity = z.infer<typeof activityEntitySchema>;

export const activitySchema = z.object({
  id: z.uuid(),
  entityType: z.string(),
  entityId: z.uuid(),
  entity: activityEntitySchema.nullable(),
  /** e.g. created, updated, commented, attachment_added. */
  action: z.string(),
  changes: z.record(z.string(), activityChangeSchema),
  actorType: z.enum(ACTOR_TYPES),
  /** Null for system / automation actors and deleted users. */
  actor: userSummarySchema.nullable(),
  projectId: z.uuid().nullable(),
  teamId: z.uuid().nullable(),
  createdAt: isoDateTime,
});
export type Activity = z.infer<typeof activitySchema>;
