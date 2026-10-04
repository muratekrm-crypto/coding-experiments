import { z } from 'zod';
import {
  DATABASE_PROPERTY_TYPES,
  DATABASE_VIEW_TYPES,
  DOCUMENT_KINDS,
  SPACE_ROLES,
  VISIBILITIES,
} from '../constants.js';
import {
  databaseFilterSchema,
  databaseSortSchema,
  databaseViewConfigSchema,
} from '../domain/database.js';
import {
  displayText,
  iconSchema,
  idSchema,
  isoDateTime,
  nameSchema,
  orderKeySchema,
  plainTextSchema,
  queryBoolean,
  richTextSchema,
  userSummarySchema,
} from './common.js';

export const coverSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('gradient'),
    value: z.enum(['aurora', 'sunset', 'ocean', 'forest', 'dusk', 'mono']),
  }),
  z.strictObject({ type: z.literal('color'), value: z.string().regex(/^#[0-9a-fA-F]{6}$/) }),
  z.strictObject({ type: z.literal('attachment'), attachmentId: z.uuid() }),
]);
export type Cover = z.infer<typeof coverSchema>;

export const createSpaceSchema = z.strictObject({
  name: nameSchema,
  description: plainTextSchema(1000).optional(),
  icon: iconSchema.nullable().optional(),
  visibility: z.enum(VISIBILITIES).default('PUBLIC'),
});

export const updateSpaceSchema = z.strictObject({
  name: nameSchema.optional(),
  description: plainTextSchema(1000).nullable().optional(),
  icon: iconSchema.nullable().optional(),
  visibility: z.enum(VISIBILITIES).optional(),
});

export const addSpaceMemberSchema = z.strictObject({
  userId: idSchema,
  role: z.enum(SPACE_ROLES).default('EDITOR'),
});

export const createDocumentSchema = z.strictObject({
  spaceId: idSchema,
  parentId: idSchema.nullable().optional(),
  title: displayText(500, 0).default(''),
  icon: iconSchema.nullable().optional(),
  content: richTextSchema.optional(),
  projectId: idSchema.nullable().optional(),
  /** Insert after this sibling (manual tree order). */
  afterId: idSchema.nullable().optional(),
});

export const updateDocumentSchema = z.strictObject({
  title: displayText(500, 0).optional(),
  icon: iconSchema.nullable().optional(),
  cover: coverSchema.nullable().optional(),
  /** Non-collaborative content replacement (API clients). Live editors use the CRDT channel. */
  content: richTextSchema.optional(),
  projectId: idSchema.nullable().optional(),
  expectedVersion: z.int().min(0).optional(),
});

export const moveDocumentSchema = z.strictObject({
  spaceId: idSchema.optional(),
  parentId: idSchema.nullable(),
  afterId: idSchema.nullable().optional(),
  beforeId: idSchema.nullable().optional(),
});

export const listDocumentsQuerySchema = z.object({
  spaceId: idSchema.optional(),
  parentId: z.union([idSchema, z.literal('root')]).optional(),
  projectId: idSchema.optional(),
  archived: queryBoolean.default(false),
  /** `tree`: manual sibling order; `updated`: most recently edited first (recents). */
  sort: z.enum(['tree', 'updated']).default('tree'),
  limit: z.coerce.number().int().min(1).max(500).default(500),
});

export const createVersionSchema = z.strictObject({
  label: displayText(120).optional(),
});

export const favoriteSchemaInput = z
  .strictObject({
    documentId: idSchema.optional(),
    projectId: idSchema.optional(),
    issueId: idSchema.optional(),
    viewId: idSchema.optional(),
    channelId: idSchema.optional(),
  })
  .refine((v) => Object.values(v).filter(Boolean).length === 1, {
    message: 'Specify exactly one target',
  });

// Databases ------------------------------------------------------------------

export const createDatabaseSchema = z.strictObject({
  spaceId: idSchema,
  parentId: idSchema.nullable().optional(),
  title: displayText(500, 0).default(''),
  icon: iconSchema.nullable().optional(),
});

export const createPropertySchema = z.strictObject({
  name: displayText(100),
  type: z.enum(DATABASE_PROPERTY_TYPES),
  config: z.record(z.string(), z.unknown()).default({}),
  afterPropertyId: idSchema.nullable().optional(),
});

export const updatePropertySchema = z.strictObject({
  name: displayText(100).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  position: orderKeySchema.optional(),
});

export const createRowSchema = z.strictObject({
  values: z.record(z.uuid(), z.unknown()).default({}),
  afterRowId: idSchema.nullable().optional(),
});

export const updateRowSchema = z.strictObject({
  values: z.record(z.uuid(), z.unknown()).optional(),
  position: orderKeySchema.optional(),
  expectedVersion: z.int().min(0).optional(),
});

export const listRowsQuerySchema = z.object({
  viewId: idSchema.optional(),
  /** Ad-hoc filters/sorts (JSON) override the view's when provided. */
  filters: z
    .string()
    .max(8000)
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      try {
        return z.array(databaseFilterSchema).max(20).parse(JSON.parse(v));
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Invalid filters JSON' });
        return z.NEVER;
      }
    }),
  sorts: z
    .string()
    .max(2000)
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      try {
        return z.array(databaseSortSchema).max(5).parse(JSON.parse(v));
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Invalid sorts JSON' });
        return z.NEVER;
      }
    }),
  conjunction: z.enum(['and', 'or']).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
  cursor: z.string().max(1024).optional(),
});

export const createDatabaseViewSchema = z.strictObject({
  name: displayText(80),
  type: z.enum(DATABASE_VIEW_TYPES),
  config: databaseViewConfigSchema.default(databaseViewConfigSchema.parse({})),
});

export const updateDatabaseViewSchema = z.strictObject({
  name: displayText(80).optional(),
  type: z.enum(DATABASE_VIEW_TYPES).optional(),
  config: databaseViewConfigSchema.optional(),
});

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export const spaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  icon: z.string().nullable(),
  visibility: z.enum(VISIBILITIES),
  createdAt: isoDateTime,
  viewerRole: z.enum(SPACE_ROLES).nullable(),
  archivedAt: isoDateTime.nullable(),
});
export type SpaceDto = z.infer<typeof spaceSchema>;

export const documentSummarySchema = z.object({
  id: z.string(),
  spaceId: z.string(),
  parentId: z.string().nullable(),
  kind: z.enum(DOCUMENT_KINDS),
  title: z.string(),
  icon: z.string().nullable(),
  sortOrder: z.string(),
  hasChildren: z.boolean(),
  projectId: z.string().nullable(),
  updatedAt: isoDateTime,
  archivedAt: isoDateTime.nullable(),
  databaseId: z.string().nullable(),
});
export type DocumentSummary = z.infer<typeof documentSummarySchema>;

export const documentDetailSchema = documentSummarySchema.extend({
  content: z.unknown().nullable(),
  cover: coverSchema.nullable(),
  createdBy: userSummarySchema.nullable(),
  lastEditedBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  version: z.number().int(),
  isFavorite: z.boolean(),
  breadcrumbs: z.array(
    z.object({ id: z.string(), title: z.string(), icon: z.string().nullable() }),
  ),
  viewerPermissions: z.object({ update: z.boolean(), delete: z.boolean(), comment: z.boolean() }),
});
export type DocumentDetail = z.infer<typeof documentDetailSchema>;

export const documentVersionSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  title: z.string(),
  label: z.string().nullable(),
  reason: z.enum(['AUTOSAVE', 'MANUAL', 'RESTORE']),
  createdBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
});

export const favoriteSchema = z.object({
  id: z.string(),
  targetType: z.enum(['DOCUMENT', 'PROJECT', 'ISSUE', 'VIEW', 'CHANNEL']),
  targetId: z.string(),
  title: z.string(),
  icon: z.string().nullable(),
  href: z.string(),
  sortOrder: z.string(),
});

export const databasePropertySchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(DATABASE_PROPERTY_TYPES),
  config: z.record(z.string(), z.unknown()),
  position: z.string(),
  isPrimary: z.boolean(),
});
export type DatabasePropertyDto = z.infer<typeof databasePropertySchema>;

export const databaseViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(DATABASE_VIEW_TYPES),
  config: databaseViewConfigSchema,
  position: z.string(),
});
export type DatabaseViewDto = z.infer<typeof databaseViewSchema>;

export const databaseSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  title: z.string(),
  icon: z.string().nullable(),
  properties: z.array(databasePropertySchema),
  views: z.array(databaseViewSchema),
  rowCount: z.number().int(),
  viewerPermissions: z.object({ update: z.boolean() }),
});
export type DatabaseDto = z.infer<typeof databaseSchema>;

export const databaseRowSchema = z.object({
  id: z.string(),
  values: z.record(z.string(), z.unknown()),
  position: z.string(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  version: z.number().int(),
});
export type DatabaseRowDto = z.infer<typeof databaseRowSchema>;
