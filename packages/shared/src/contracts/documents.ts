/**
 * API contracts for the documents module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Collaborative editing (WebSocket, see realtime/protocol.ts `doc.sync` / `doc.awareness`):
 *   - `doc.sync` data is a base64 y-protocols *sync* message (messageYjsSyncStep1 = 0,
 *     SyncStep2 = 1, Update = 2) without any outer y-websocket envelope.
 *   - `doc.awareness` data is a base64 y-protocols awareness update.
 *   - The Yjs document stores the ProseMirror tree in the XmlFragment named "default"
 *     (Tiptap Collaboration's default field); the editor schema is documented in
 *     apps/server/src/modules/documents/schema.ts.
 */
import { z } from 'zod';
import { DOCUMENT_KINDS, LIMITS, ORG_ROLES, VISIBILITIES } from '../domain/constants';
import { richTextSchema, safeUrl, type RichTextDoc } from '../utils/richtext';
import {
  iconSchema,
  isoDateTime,
  lineText,
  multilineText,
  nameSchema,
  paginationQuery,
  queryBoolean,
  userSummarySchema,
  uuidSchema,
  EMPTY_UPDATE_MESSAGE,
  hasSomeField,
} from './common';

// ------------------------------------------------------------------------------------ spaces

export const SPACE_ROLES = ['admin', 'member'] as const;
export const spaceRoleSchema = z.enum(SPACE_ROLES);
export type SpaceRole = z.infer<typeof spaceRoleSchema>;

export const spaceParams = z.object({ orgId: uuidSchema, spaceId: uuidSchema });
export const spaceMemberParams = z.object({
  orgId: uuidSchema,
  spaceId: uuidSchema,
  userId: uuidSchema,
});

const spaceDescription = multilineText(500, 0);

export const createSpaceBody = z
  .object({
    name: nameSchema,
    icon: iconSchema.nullable().optional(),
    description: spaceDescription.nullable().optional(),
    visibility: z.enum(VISIBILITIES).default('public'),
    /** Optional owning team (must be readable by the caller). */
    teamId: uuidSchema.nullable().optional(),
  })
  .strict();
export type CreateSpaceInput = z.infer<typeof createSpaceBody>;

export const updateSpaceBody = z
  .object({
    name: nameSchema.optional(),
    icon: iconSchema.nullable().optional(),
    description: spaceDescription.nullable().optional(),
    visibility: z.enum(VISIBILITIES).optional(),
    teamId: uuidSchema.nullable().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);
export type UpdateSpaceInput = z.infer<typeof updateSpaceBody>;

export const listSpacesQuery = z.object({ includeArchived: queryBoolean.optional() });

export const spaceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  icon: z.string().nullable(),
  description: z.string().nullable(),
  visibility: z.enum(VISIBILITIES),
  teamId: z.uuid().nullable(),
  createdById: z.uuid().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  archivedAt: isoDateTime.nullable(),
  /** The caller's explicit membership role (null when they read it through visibility/org role). */
  myRole: spaceRoleSchema.nullable(),
  memberCount: z.number().int(),
  /** UI hints computed with the shared policy (the API stays authoritative). */
  permissions: z.object({
    canCreateDocuments: z.boolean(),
    canAdminister: z.boolean(),
    canJoin: z.boolean(),
  }),
});
export type Space = z.infer<typeof spaceSchema>;

export const spaceMemberSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  role: spaceRoleSchema,
  orgRole: z.enum(ORG_ROLES),
  joinedAt: isoDateTime,
});
export type SpaceMember = z.infer<typeof spaceMemberSchema>;

export const addSpaceMemberBody = z
  .object({ userId: uuidSchema, role: spaceRoleSchema.default('member') })
  .strict();
export const updateSpaceMemberBody = z.object({ role: spaceRoleSchema }).strict();
export const listSpaceMembersQuery = paginationQuery;

// --------------------------------------------------------------------------------- documents

export const documentParams = z.object({ orgId: uuidSchema, documentId: uuidSchema });
export const versionParams = z.object({
  orgId: uuidSchema,
  documentId: uuidSchema,
  versionId: uuidSchema,
});

export const COVER_TYPES = ['color', 'gradient', 'image'] as const;
/** Gradient covers reference a client-side preset by name (never raw CSS). */
const GRADIENT_PRESET_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const documentCoverSchema = z
  .object({
    type: z.enum(COVER_TYPES),
    value: z.string().trim().min(1).max(LIMITS.urlMax),
    /** Vertical focal point for image covers (0–100). */
    position: z.number().min(0).max(100).optional(),
  })
  .strict()
  .superRefine((cover, ctx) => {
    if (cover.type === 'color' && !/^#[0-9a-fA-F]{6}$/.test(cover.value)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Expected a #rrggbb color' });
    }
    if (cover.type === 'gradient' && !GRADIENT_PRESET_RE.test(cover.value)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Expected a gradient preset name' });
    }
    if (cover.type === 'image') {
      const url = safeUrl(cover.value);
      if (!url || url.startsWith('mailto:') || url.startsWith('#')) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Expected an http(s) or same-origin image URL',
        });
      }
    }
  })
  .transform((cover) =>
    cover.type === 'image' ? { ...cover, value: safeUrl(cover.value) ?? cover.value } : cover,
  );
export type DocumentCoverInput = z.infer<typeof documentCoverSchema>;

export const documentCoverOutSchema = z.object({
  type: z.enum(COVER_TYPES),
  value: z.string(),
  position: z.number().optional(),
});

const documentTitle = lineText(LIMITS.titleMax, 0);

/**
 * Placement among siblings: `afterId` omitted → append at the end; `null` → first;
 * a sibling id → directly after that sibling.
 */
const afterIdSchema = uuidSchema.nullable().optional();

export const createDocumentBody = z
  .object({
    title: documentTitle.optional(),
    icon: iconSchema.nullable().optional(),
    cover: documentCoverSchema.nullable().optional(),
    /** Parent page in the same space (null/omitted = root page). */
    parentId: uuidSchema.nullable().optional(),
    afterId: afterIdSchema,
    /** Initial content (defaults to an empty paragraph). */
    content: richTextSchema.optional(),
    /** Project the page belongs to (listed on the project's Documents tab). */
    projectId: uuidSchema.nullable().optional(),
  })
  .strict();
export type CreateDocumentInput = z.infer<typeof createDocumentBody>;

export const updateDocumentBody = z
  .object({
    title: documentTitle.optional(),
    icon: iconSchema.nullable().optional(),
    cover: documentCoverSchema.nullable().optional(),
    /** Link the page to a project (null unlinks it). */
    projectId: uuidSchema.nullable().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);
export type UpdateDocumentInput = z.infer<typeof updateDocumentBody>;

export const moveDocumentBody = z
  .object({
    /** Target space (default: current). Moving across spaces moves the whole subtree. */
    spaceId: uuidSchema.optional(),
    /** New parent; omitted keeps the parent (or the root when the space changes). */
    parentId: uuidSchema.nullable().optional(),
    afterId: afterIdSchema,
  })
  .strict();
export type MoveDocumentInput = z.infer<typeof moveDocumentBody>;

export const DUPLICATE_MAX_NODES = 200;

export const duplicateDocumentBody = z
  .object({
    /** Also copy non-archived descendant pages (at most 200 pages in total). */
    includeDescendants: z.boolean().default(false),
    /** Title of the copy (default: "<title> (copy)"). */
    title: documentTitle.optional(),
  })
  .strict();
export type DuplicateDocumentInput = z.infer<typeof duplicateDocumentBody>;

export const listDocumentsQuery = paginationQuery.extend({
  /** List children of this page; omitted lists the space's root pages. */
  parentId: uuidSchema.optional(),
  includeArchived: queryBoolean.optional(),
});

export const listTrashQuery = paginationQuery;

export const documentSummarySchema = z.object({
  id: z.uuid(),
  spaceId: z.uuid(),
  parentId: z.uuid().nullable(),
  projectId: z.uuid().nullable(),
  kind: z.enum(DOCUMENT_KINDS),
  title: z.string(),
  icon: z.string().nullable(),
  cover: documentCoverOutSchema.nullable(),
  position: z.number(),
  hasChildren: z.boolean(),
  revision: z.number().int(),
  createdById: z.uuid().nullable(),
  updatedById: z.uuid().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  archivedAt: isoDateTime.nullable(),
});
export type DocumentSummary = z.infer<typeof documentSummarySchema>;

export const breadcrumbSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  icon: z.string().nullable(),
});
export type Breadcrumb = z.infer<typeof breadcrumbSchema>;

/** Response-side rich text (already sanitized by the server). */
export const richTextDocOutSchema = z.custom<RichTextDoc>(
  (v) =>
    typeof v === 'object' &&
    v !== null &&
    (v as { type?: unknown }).type === 'doc' &&
    Array.isArray((v as { content?: unknown }).content),
  'Expected a rich text document',
);

export const documentDetailSchema = documentSummarySchema.extend({
  content: richTextDocOutSchema,
  /** Ancestors from the root page down to the direct parent. */
  breadcrumbs: z.array(breadcrumbSchema),
  isFavorite: z.boolean(),
  permissions: z.object({ canEdit: z.boolean(), canDelete: z.boolean() }),
});
export type DocumentDetail = z.infer<typeof documentDetailSchema>;

// ----------------------------------------------------------------------------------- content

export const documentContentSchema = z.object({
  documentId: z.uuid(),
  content: richTextDocOutSchema,
  /** Increments on every persisted snapshot; pass it back as `baseRevision`. */
  revision: z.number().int(),
  updatedAt: isoDateTime,
});
export type DocumentContent = z.infer<typeof documentContentSchema>;

export const replaceContentBody = z
  .object({
    content: richTextSchema,
    /** Optimistic concurrency: reject with 409 when the document moved past this revision. */
    baseRevision: z.number().int().min(0).optional(),
  })
  .strict();
export type ReplaceContentInput = z.infer<typeof replaceContentBody>;

// ---------------------------------------------------------------------------------- versions

export const VERSION_REASONS = ['autosave', 'manual', 'restore'] as const;

export const documentVersionSchema = z.object({
  id: z.uuid(),
  documentId: z.uuid(),
  version: z.number().int(),
  title: z.string(),
  reason: z.enum(VERSION_REASONS),
  createdBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
});
export type DocumentVersion = z.infer<typeof documentVersionSchema>;

export const documentVersionDetailSchema = documentVersionSchema.extend({
  content: richTextDocOutSchema,
});
export type DocumentVersionDetail = z.infer<typeof documentVersionDetailSchema>;

export const listVersionsQuery = paginationQuery;

// --------------------------------------------------------------------- favorites & recents

export const FAVORITES_MAX = 500;

export const favoriteSchema = z.object({
  documentId: z.uuid(),
  position: z.number(),
  createdAt: isoDateTime,
  document: documentSummarySchema,
});
export type DocumentFavorite = z.infer<typeof favoriteSchema>;

export const moveFavoriteBody = z.object({ afterId: uuidSchema.nullable() }).strict();

export const recentDocumentSchema = documentSummarySchema.extend({ viewedAt: isoDateTime });
export type RecentDocument = z.infer<typeof recentDocumentSchema>;

export const recentDocumentsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// ---------------------------------------------------------------------- realtime payloads

/** `document.tree_changed` events published to `space:<id>` rooms. */
export interface DocumentTreeChange {
  op: 'created' | 'updated' | 'moved' | 'archived' | 'restored' | 'deleted' | 'duplicated';
  documentId: string;
  spaceId: string;
  parentId: string | null;
  /** Other documents affected (descendants archived/restored/deleted with it). */
  affectedIds?: string[];
}

/** `document.content_saved` events published to `doc:<id>` rooms after each snapshot. */
export interface DocumentContentSaved {
  documentId: string;
  revision: number;
  updatedAt: string;
  updatedById: string | null;
}

/** Pages linked to a project (readable spaces only), most recently updated first. */
export const projectDocumentsParams = z.object({ orgId: uuidSchema, projectId: uuidSchema });
export const listProjectDocumentsQuery = paginationQuery;
