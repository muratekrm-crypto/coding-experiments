import { z } from 'zod';
import { ASSIGNABLE_ORG_ROLES, ORG_ROLES } from '../domain/constants';
import {
  emailSchema,
  iconSchema,
  isoDateTime,
  localeSchema,
  nameSchema,
  uuidSchema,
  EMPTY_UPDATE_MESSAGE,
  hasSomeField,
} from './common';

export const orgSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(48)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, 'Use lowercase letters, digits and dashes');

export const orgSettingsSchema = z
  .object({
    allowMemberInvites: z.boolean().default(false),
    defaultLocale: localeSchema.default('en'),
    /** Days an invitation stays valid. */
    invitationTtlDays: z.number().int().min(1).max(30).default(7),
    /** Restrict sign-in to these email domains for new invitations (empty = any). */
    allowedEmailDomains: z
      .array(
        z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/),
      )
      .max(20)
      .default([]),
  })
  .strict();
export type OrgSettings = z.infer<typeof orgSettingsSchema>;

export const createOrganizationBody = z
  .object({
    name: nameSchema,
    slug: orgSlugSchema.optional(),
    icon: iconSchema.nullable().optional(),
  })
  .strict();

export const updateOrganizationBody = z
  .object({
    name: nameSchema.optional(),
    slug: orgSlugSchema.optional(),
    icon: iconSchema.nullable().optional(),
    settings: orgSettingsSchema.partial().strict().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

export const deleteOrganizationBody = z
  .object({
    /** The org slug, typed by the user, as a destructive-action confirmation. */
    confirmSlug: z.string().max(64),
  })
  .strict();

export const transferOwnershipBody = z
  .object({ newOwnerUserId: uuidSchema, password: z.string().min(1).max(256) })
  .strict();

export const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  icon: z.string().nullable(),
  settings: orgSettingsSchema,
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  role: z.enum(ORG_ROLES),
  memberCount: z.number().int(),
});
export type Organization = z.infer<typeof organizationSchema>;

export const memberSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  /** Hidden (null) from guests and viewers. */
  email: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: z.enum(ORG_ROLES),
  joinedAt: isoDateTime,
});
export type Member = z.infer<typeof memberSchema>;

export const listMembersQuery = z.object({
  q: z.string().max(100).optional(),
  role: z.enum(ORG_ROLES).optional(),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const changeRoleBody = z.object({ role: z.enum(ASSIGNABLE_ORG_ROLES) }).strict();

export const createInvitationBody = z
  .object({
    email: emailSchema,
    role: z.enum(ASSIGNABLE_ORG_ROLES).default('member'),
    teamIds: z.array(uuidSchema).max(20).default([]),
  })
  .strict();

export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  role: z.enum(ASSIGNABLE_ORG_ROLES),
  status: z.enum(['pending', 'expired']),
  invitedBy: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  expiresAt: isoDateTime,
  createdAt: isoDateTime,
  lastSentAt: isoDateTime,
  sendCount: z.number().int(),
});
export type Invitation = z.infer<typeof invitationSchema>;

export const invitationPreviewSchema = z.object({
  organization: z.object({
    id: z.uuid(),
    name: z.string(),
    slug: z.string(),
    icon: z.string().nullable(),
  }),
  email: z.string(),
  role: z.enum(ASSIGNABLE_ORG_ROLES),
  invitedByName: z.string().nullable(),
  expiresAt: isoDateTime,
  /** True when the signed-in user's email matches the invitation. */
  emailMatches: z.boolean().nullable(),
});
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;

/** Result of accepting an invitation (by emailed token or from the account's invitation list). */
export const invitationAcceptedSchema = z.object({
  organizationId: z.uuid(),
  slug: z.string(),
  role: z.string(),
});
export type InvitationAccepted = z.infer<typeof invitationAcceptedSchema>;

/**
 * A pending invitation addressed to the signed-in user's (verified) email address, listed on
 * the account so it can be accepted without the emailed link (e.g. during onboarding).
 */
export const accountInvitationSchema = z.object({
  id: z.uuid(),
  organization: z.object({
    id: z.uuid(),
    name: z.string(),
    slug: z.string(),
    icon: z.string().nullable(),
  }),
  role: z.enum(ASSIGNABLE_ORG_ROLES),
  invitedBy: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  expiresAt: isoDateTime,
  createdAt: isoDateTime,
});
export type AccountInvitation = z.infer<typeof accountInvitationSchema>;

export const accountInvitationParams = z.object({ invitationId: uuidSchema });
