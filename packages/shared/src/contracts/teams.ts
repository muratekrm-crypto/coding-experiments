/**
 * API contracts for the teams module (request/response zod schemas + inferred types):
 * teams, team membership, issue templates and custom field definitions.
 * Workflow states live in ./workflows.ts and labels in ./labels.ts.
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 */
import { z } from 'zod';
import {
  CUSTOM_FIELD_TYPES,
  ISSUE_PRIORITIES,
  LIMITS,
  ORG_ROLES,
  TEAM_ROLES,
  VISIBILITIES,
  WORKFLOW_STATE_TYPES,
} from '../domain/constants';
import { isValidTeamKey } from '../utils/identifiers';
import { richTextSchema, type RichTextDoc } from '../utils/richtext';
import {
  colorSchema,
  iconSchema,
  isoDateTime,
  lineText,
  multilineText,
  nameSchema,
  queryBoolean,
  uuidSchema,
  EMPTY_UPDATE_MESSAGE,
  hasSomeField,
} from './common';

// ------------------------------------------------------------------------------------ params

export const teamParams = z.object({ orgId: uuidSchema, teamId: uuidSchema });
export const teamMemberParams = z.object({
  orgId: uuidSchema,
  teamId: uuidSchema,
  userId: uuidSchema,
});
export const templateParams = z.object({
  orgId: uuidSchema,
  teamId: uuidSchema,
  templateId: uuidSchema,
});
export const customFieldParams = z.object({ orgId: uuidSchema, fieldId: uuidSchema });

// ------------------------------------------------------------------------------------- teams

/** Issue identifier prefix ("ENG" in ENG-42). Accepted in any case, stored upper-case. */
export const teamKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    isValidTeamKey,
    `Use ${LIMITS.teamKeyMin}–${LIMITS.teamKeyMax} letters or digits, starting with a letter`,
  );

export const teamDescriptionSchema = multilineText(2_000, 0);

export const listTeamsQuery = z.object({
  /** Include archived teams (default: active teams only). */
  includeArchived: queryBoolean.default(false),
  /** Only teams the caller belongs to. */
  mine: queryBoolean.default(false),
});

export const createTeamBody = z
  .object({
    name: nameSchema,
    key: teamKeySchema,
    description: teamDescriptionSchema.nullable().optional(),
    icon: iconSchema.nullable().optional(),
    color: colorSchema.nullable().optional(),
    visibility: z.enum(VISIBILITIES).default('public'),
  })
  .strict();

export const updateTeamBody = z
  .object({
    name: nameSchema.optional(),
    key: teamKeySchema.optional(),
    description: teamDescriptionSchema.nullable().optional(),
    icon: iconSchema.nullable().optional(),
    color: colorSchema.nullable().optional(),
    visibility: z.enum(VISIBILITIES).optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

/** Non-archived issues per workflow state type. */
export const issueCountsSchema = z.object(
  Object.fromEntries(WORKFLOW_STATE_TYPES.map((t) => [t, z.number().int().nonnegative()])) as {
    [K in (typeof WORKFLOW_STATE_TYPES)[number]]: z.ZodNumber;
  },
);
export type IssueCounts = z.infer<typeof issueCountsSchema>;

export const teamSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  key: z.string(),
  description: z.string().nullable(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  visibility: z.enum(VISIBILITIES),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  memberCount: z.number().int().nonnegative(),
  /** The caller's team role; null when not a team member (e.g. an admin browsing). */
  myRole: z.enum(TEAM_ROLES).nullable(),
  issueCounts: issueCountsSchema,
});
export type Team = z.infer<typeof teamSchema>;

// ------------------------------------------------------------------------------- membership

export const teamMemberSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  role: z.enum(TEAM_ROLES),
  orgRole: z.enum(ORG_ROLES),
  joinedAt: isoDateTime,
});
export type TeamMember = z.infer<typeof teamMemberSchema>;

export const addTeamMemberBody = z
  .object({ userId: uuidSchema, role: z.enum(TEAM_ROLES).default('member') })
  .strict();

export const updateTeamMemberBody = z.object({ role: z.enum(TEAM_ROLES) }).strict();

// --------------------------------------------------------------------------- issue templates

/** Default issue field values applied when creating an issue from a template. */
export const issueTemplateDefaultsSchema = z
  .object({
    priority: z.union(ISSUE_PRIORITIES.map((p) => z.literal(p))).optional(),
    labelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
    estimate: z.number().min(0).max(1000).optional(),
    stateId: uuidSchema.optional(),
    assigneeId: uuidSchema.optional(),
    projectId: uuidSchema.optional(),
  })
  .strict();
export type IssueTemplateDefaults = z.infer<typeof issueTemplateDefaultsSchema>;

export const createIssueTemplateBody = z
  .object({
    name: nameSchema,
    title: lineText(LIMITS.titleMax, 0).default(''),
    description: richTextSchema.nullable().optional(),
    defaults: issueTemplateDefaultsSchema.default({}),
  })
  .strict();

export const updateIssueTemplateBody = z
  .object({
    name: nameSchema.optional(),
    title: lineText(LIMITS.titleMax, 0).optional(),
    description: richTextSchema.nullable().optional(),
    defaults: issueTemplateDefaultsSchema.optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

/** Stored rich text (already sanitized on write by `richTextSchema`). */
const richTextDocResponse = z.custom<RichTextDoc>(
  (v) =>
    typeof v === 'object' &&
    v !== null &&
    (v as { type?: unknown }).type === 'doc' &&
    Array.isArray((v as { content?: unknown }).content),
  'Expected a rich text document',
);

export const issueTemplateSchema = z.object({
  id: z.uuid(),
  teamId: z.uuid(),
  name: z.string(),
  title: z.string(),
  description: richTextDocResponse.nullable(),
  defaults: issueTemplateDefaultsSchema,
  createdById: z.uuid().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type IssueTemplate = z.infer<typeof issueTemplateSchema>;

// ---------------------------------------------------------------------------- custom fields

export const customFieldNameSchema = lineText(60);

export const customFieldOptionSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  color: z.string().optional(),
});
export type CustomFieldOption = z.infer<typeof customFieldOptionSchema>;

/** Option input: `id` keeps an existing option (values stored on issues stay valid). */
export const customFieldOptionInput = z
  .object({ id: uuidSchema.optional(), name: lineText(60), color: colorSchema.optional() })
  .strict();

const optionsInput = z
  .array(customFieldOptionInput)
  .max(LIMITS.databaseSelectOptionsMax)
  .superRefine((options, ctx) => {
    const names = new Set<string>();
    const ids = new Set<string>();
    options.forEach((o, i) => {
      const key = o.name.toLocaleLowerCase();
      if (names.has(key))
        ctx.addIssue({ code: 'custom', path: [i, 'name'], message: 'Duplicate option name' });
      names.add(key);
      if (o.id !== undefined) {
        if (ids.has(o.id))
          ctx.addIssue({ code: 'custom', path: [i, 'id'], message: 'Duplicate option id' });
        ids.add(o.id);
      }
    });
  });

export const listCustomFieldsQuery = z.object({
  /** Org-wide fields plus this team's fields. Omit for org-wide + every readable team's. */
  teamId: uuidSchema.optional(),
});

export const createCustomFieldBody = z
  .object({
    name: customFieldNameSchema,
    type: z.enum(CUSTOM_FIELD_TYPES),
    /** null / omitted: org-wide field. */
    teamId: uuidSchema.nullable().optional(),
    options: optionsInput.optional(),
    position: z.number().finite().optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    if (body.type === 'select' && (body.options?.length ?? 0) === 0)
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Select fields need at least one option',
      });
    if (body.type !== 'select' && body.options !== undefined && body.options.length > 0)
      ctx.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Only select fields have options',
      });
  });

/** The field type is immutable (stored values would no longer match it). */
export const updateCustomFieldBody = z
  .object({
    name: customFieldNameSchema.optional(),
    options: optionsInput.optional(),
    position: z.number().finite().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

export const customFieldSchema = z.object({
  id: z.uuid(),
  teamId: z.uuid().nullable(),
  name: z.string(),
  type: z.enum(CUSTOM_FIELD_TYPES),
  options: z.array(customFieldOptionSchema),
  position: z.number(),
  createdAt: isoDateTime,
});
export type CustomField = z.infer<typeof customFieldSchema>;
