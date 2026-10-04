/**
 * API contracts for the audit module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 */
import { z } from 'zod';
import { ACTOR_TYPES } from '../domain/constants';
import {
  isoDateTime,
  pageInfoSchema,
  paginationQuery,
  userSummarySchema,
  uuidSchema,
} from './common';

export const listAuditLogsQuery = paginationQuery
  .extend({
    /** Action prefix, e.g. "member." or "auth.login" (matches auth.login and auth.login_failed). */
    action: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z_]+(\.[a-z_]*)?$/,
        'Expected an action prefix such as "member." or "org.updated"',
      )
      .max(64)
      .optional(),
    actorId: uuidSchema.optional(),
    /** Inclusive lower bound (ISO-8601 instant). */
    from: z.iso.datetime({ offset: true }).optional(),
    /** Exclusive upper bound (ISO-8601 instant). */
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((q) => !q.from || !q.to || Date.parse(q.from) < Date.parse(q.to), {
    message: '"from" must be before "to"',
    path: ['to'],
  });

export const auditLogSchema = z.object({
  id: z.uuid(),
  action: z.string(),
  actorType: z.enum(ACTOR_TYPES),
  /** The acting user (also for API keys: the key's creator); null for system actors or deleted users. */
  actor: userSummarySchema.nullable(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  /** Secrets are redacted when written (and again when read). */
  metadata: z.record(z.string(), z.unknown()),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  requestId: z.string().nullable(),
  createdAt: isoDateTime,
});
export type AuditLogEntry = z.infer<typeof auditLogSchema>;

export const auditLogPage = z.object({ data: z.array(auditLogSchema), pageInfo: pageInfoSchema });
