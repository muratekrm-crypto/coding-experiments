/**
 * API contracts for issue labels (request/response zod schemas + inferred types).
 *
 * Labels are org-wide (`teamId: null`) or team-scoped. Names are unique case-insensitively
 * within their scope, and a team label may not reuse the name of an org-wide label (both appear
 * in the team's label picker).
 *
 * Permissions (packages/shared/src/authz/policy.ts, kind 'label'):
 *   - read: org-wide labels → every member; team labels → whoever can read the team;
 *   - create: owners, admins and members (team labels: who can read the team);
 *   - update / archive / delete: org-wide → owners and admins; team labels → team managers;
 *   - labels of archived teams are read-only.
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 */
import { z } from 'zod';
import {
  colorSchema,
  isoDateTime,
  lineText,
  queryBoolean,
  uuidSchema,
  EMPTY_UPDATE_MESSAGE,
  hasSomeField,
} from './common';

export const labelParams = z.object({ orgId: uuidSchema, labelId: uuidSchema });

export const labelNameSchema = lineText(60);
export const labelDescriptionSchema = lineText(255, 0);
/** Colors are normalized to lower case. */
export const labelColorSchema = colorSchema.transform((c) => c.toLowerCase());

export const listLabelsQuery = z.object({
  /** Org-wide labels plus this team's labels. Omit for org-wide + every readable team's. */
  teamId: uuidSchema.optional(),
  includeArchived: queryBoolean.default(false),
});

export const createLabelBody = z
  .object({
    name: labelNameSchema,
    color: labelColorSchema,
    description: labelDescriptionSchema.nullable().optional(),
    /** null / omitted: org-wide label. */
    teamId: uuidSchema.nullable().optional(),
  })
  .strict();

export const updateLabelBody = z
  .object({
    name: labelNameSchema.optional(),
    color: labelColorSchema.optional(),
    description: labelDescriptionSchema.nullable().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

export const labelSchema = z.object({
  id: z.uuid(),
  teamId: z.uuid().nullable(),
  name: z.string(),
  color: z.string(),
  description: z.string().nullable(),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export type Label = z.infer<typeof labelSchema>;
