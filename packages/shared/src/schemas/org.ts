import { z } from 'zod';
import { ASSIGNABLE_ROLES, INVITATION_STATUSES, LIMITS, ORG_ROLES } from '../constants.js';
import {
  emailSchema,
  iconSchema,
  idSchema,
  isoDateTime,
  nameSchema,
  plainTextSchema,
  queryList,
  slugSchema,
  userSummarySchema,
} from './common.js';

export const orgSettingsSchema = z.strictObject({
  membersCanInvite: z.boolean().default(true),
  /** If non-empty, invitations are limited to these email domains. */
  allowedEmailDomains: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/),
    )
    .max(50)
    .default([]),
  /** Days before soft-deleted content is purged. */
  trashRetentionDays: z.int().min(1).max(365).default(30),
  /** Days audit entries are kept. */
  auditRetentionDays: z.int().min(30).max(3650).default(365),
  defaultTimezone: z.string().max(64).default('UTC'),
});
export type OrgSettings = z.infer<typeof orgSettingsSchema>;

export const createOrgSchema = z.strictObject({
  name: nameSchema,
  slug: slugSchema.optional(),
  icon: iconSchema.nullable().optional(),
});

export const updateOrgSchema = z.strictObject({
  name: nameSchema.optional(),
  slug: slugSchema.optional(),
  icon: iconSchema.nullable().optional(),
  settings: orgSettingsSchema.partial().optional(),
});

export const deleteOrgSchema = z.strictObject({
  /** The org slug, typed by the user to confirm a destructive action. */
  confirmSlug: z.string().min(1).max(64),
});

export const transferOwnershipSchema = z.strictObject({
  userId: idSchema,
  confirmSlug: z.string().min(1).max(64),
});

export const createInvitationsSchema = z.strictObject({
  emails: z.array(emailSchema).min(1).max(50),
  role: z.enum(ASSIGNABLE_ROLES).default('MEMBER'),
  teamIds: z.array(idSchema).max(20).default([]),
  message: plainTextSchema(500).optional(),
});

export const listInvitationsQuerySchema = z.object({
  status: z.enum(INVITATION_STATUSES).optional(),
});

export const updateMemberRoleSchema = z.strictObject({
  role: z.enum(ASSIGNABLE_ROLES),
});

export const listMembersQuerySchema = z.object({
  search: z.string().trim().max(LIMITS.searchQueryMax).optional(),
  roles: queryList(z.enum(ORG_ROLES), 5).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
  cursor: z.string().max(1024).optional(),
});

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export const orgSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  icon: z.string().nullable(),
  createdAt: isoDateTime,
  settings: orgSettingsSchema,
  viewerRole: z.enum(ORG_ROLES),
  memberCount: z.number().int(),
});
export type OrgDto = z.infer<typeof orgSchema>;

export const orgMembershipSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  icon: z.string().nullable(),
  role: z.enum(ORG_ROLES),
});
export type OrgMembershipSummary = z.infer<typeof orgMembershipSummarySchema>;

export const memberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  /** Hidden (null) from guests to limit directory harvesting. */
  email: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: z.enum(ORG_ROLES),
  joinedAt: isoDateTime,
  timezone: z.string().nullable(),
});
export type MemberDto = z.infer<typeof memberSchema>;

export const invitationSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: z.enum(ORG_ROLES),
  status: z.enum(INVITATION_STATUSES),
  invitedBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  expiresAt: isoDateTime,
  lastSentAt: isoDateTime,
  sendCount: z.number().int(),
});
export type InvitationDto = z.infer<typeof invitationSchema>;

export const createInvitationsResultSchema = z.object({
  created: z.array(invitationSchema),
  /** Emails that were skipped, with a reason (already a member, already invited, domain not allowed). */
  skipped: z.array(z.object({ email: z.string(), reason: z.string() })),
});

export const invitationPreviewSchema = z.object({
  orgName: z.string(),
  orgSlug: z.string(),
  orgIcon: z.string().nullable(),
  inviterName: z.string().nullable(),
  role: z.enum(ORG_ROLES),
  email: z.string(),
  expiresAt: isoDateTime,
});
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
