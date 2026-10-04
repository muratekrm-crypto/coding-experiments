import { z } from 'zod';
import { LOCALES, THEMES } from '../constants.js';
import {
  displayText,
  emailSchema,
  isoDateTime,
  nameSchema,
  passwordSchema,
  timeZoneSchema,
} from './common.js';

/** Opaque, URL-safe tokens issued by NEXUS (verification, reset, magic link, invitations). */
export const opaqueTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{32,128}$/, 'Invalid token');

export const registerBodySchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  locale: z.enum(LOCALES).optional(),
  timezone: timeZoneSchema.optional(),
  /** Optional invitation token so the invitee lands directly in the organization. */
  invitationToken: opaqueTokenSchema.optional(),
});

export const loginBodySchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(256),
  rememberMe: z.boolean().default(false),
});

export const tokenBodySchema = z.strictObject({ token: opaqueTokenSchema });

export const magicLinkRequestSchema = z.strictObject({ email: emailSchema });
export const magicLinkConsumeSchema = z.strictObject({
  token: opaqueTokenSchema,
  rememberMe: z.boolean().default(false),
});

export const forgotPasswordSchema = z.strictObject({ email: emailSchema });
export const resetPasswordSchema = z.strictObject({
  token: opaqueTokenSchema,
  password: passwordSchema,
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(256),
  newPassword: passwordSchema,
});

export const changeEmailSchema = z.strictObject({
  newEmail: emailSchema,
  password: z.string().min(1).max(256),
});

export const updateProfileSchema = z.strictObject({
  name: nameSchema.optional(),
  locale: z.enum(LOCALES).optional(),
  timezone: timeZoneSchema.optional(),
  theme: z.enum(THEMES).optional(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
});

export const revokeAllSessionsSchema = z.strictObject({
  includeCurrent: z.boolean().default(false),
});

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export const meSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  emailVerified: z.boolean(),
  locale: z.enum(LOCALES),
  timezone: z.string(),
  theme: z.enum(THEMES),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
  hasPassword: z.boolean(),
  pendingEmail: z.string().nullable(),
  createdAt: isoDateTime,
});
export type Me = z.infer<typeof meSchema>;

export const authResultSchema = z.object({
  user: meSchema,
  /** Organization to land in, when the user already belongs to one. */
  defaultOrgSlug: z.string().nullable(),
  /** Present when registration consumed an invitation. */
  joinedOrgSlug: z.string().nullable().optional(),
});
export type AuthResult = z.infer<typeof authResultSchema>;

export const sessionSchema = z.object({
  id: z.string(),
  current: z.boolean(),
  deviceLabel: z.string(),
  ipAddress: z.string().nullable(),
  createdAt: isoDateTime,
  lastSeenAt: isoDateTime,
  expiresAt: isoDateTime,
  rememberMe: z.boolean(),
});
export type SessionInfo = z.infer<typeof sessionSchema>;

export const oauthProviderSchema = z.object({
  id: z.string(),
  name: z.string(),
});

export const realtimeTicketSchema = z.object({
  ticket: z.string(),
  expiresAt: isoDateTime,
});

export const avatarUrlSchema = displayText(2048).nullable();
