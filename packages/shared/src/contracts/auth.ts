import { z } from 'zod';
import { ORG_ROLES } from '../domain/constants';
import {
  emailSchema,
  isoDateTime,
  localeSchema,
  nameSchema,
  passwordSchema,
  themeSchema,
  timeZoneSchema,
  urlSchema,
  EMPTY_UPDATE_MESSAGE,
  hasSomeField,
} from './common';

/**
 * 'cookie' (default, browsers): tokens are set as httpOnly cookies and never exposed to JS.
 * 'body' (CLI / mobile / integrations): tokens are returned in the JSON body, no cookies set.
 */
export const tokenTransport = z.enum(['cookie', 'body']).default('cookie');

export const registerBody = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    name: nameSchema,
    locale: localeSchema.optional(),
    timezone: timeZoneSchema.optional(),
    tokenTransport: tokenTransport,
  })
  .strict();

export const loginBody = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(256),
    rememberMe: z.boolean().default(false),
    tokenTransport: tokenTransport,
  })
  .strict();

export const refreshBody = z
  .object({
    /** Non-browser clients pass the refresh token in the body; browsers use the httpOnly cookie. */
    refreshToken: z.string().min(16).max(512).optional(),
  })
  .strict();

export const tokenBody = z.object({ token: z.string().min(16).max(512) }).strict();

export const emailBody = z.object({ email: emailSchema }).strict();

export const resetPasswordBody = z
  .object({ token: z.string().min(16).max(512), password: passwordSchema })
  .strict();

export const magicLinkVerifyBody = z
  .object({
    token: z.string().min(16).max(512),
    rememberMe: z.boolean().default(false),
    tokenTransport: tokenTransport,
  })
  .strict();

export const changePasswordBody = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: passwordSchema,
    signOutOtherSessions: z.boolean().default(true),
  })
  .strict();

export const changeEmailBody = z
  .object({ newEmail: emailSchema, password: z.string().min(1).max(256) })
  .strict();

export const updateProfileBody = z
  .object({
    name: nameSchema.optional(),
    avatarUrl: urlSchema.nullable().optional(),
    locale: localeSchema.optional(),
    timezone: timeZoneSchema.optional(),
    theme: themeSchema.optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

export const userSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  emailVerified: z.boolean(),
  locale: localeSchema,
  timezone: z.string(),
  theme: themeSchema,
  hasPassword: z.boolean(),
  createdAt: isoDateTime,
});
export type User = z.infer<typeof userSchema>;

export const membershipSummarySchema = z.object({
  organizationId: z.uuid(),
  name: z.string(),
  slug: z.string(),
  icon: z.string().nullable(),
  role: z.enum(ORG_ROLES),
});
export type MembershipSummary = z.infer<typeof membershipSummarySchema>;

export const meResponse = z.object({
  user: userSchema,
  memberships: z.array(membershipSummarySchema),
  session: z.object({ id: z.uuid(), expiresAt: isoDateTime }).nullable(),
});
export type MeResponse = z.infer<typeof meResponse>;

export const authResponse = z.object({
  user: userSchema,
  accessTokenExpiresAt: isoDateTime,
  sessionExpiresAt: isoDateTime,
  /** Only with tokenTransport 'body'. Browsers rely on httpOnly cookies instead. */
  accessToken: z.string().optional(),
  /** Only with tokenTransport 'body'. */
  refreshToken: z.string().optional(),
});
export type AuthResponse = z.infer<typeof authResponse>;

export const sessionSchema = z.object({
  id: z.uuid(),
  current: z.boolean(),
  userAgent: z.string().nullable(),
  deviceLabel: z.string().nullable(),
  ipAddress: z.string().nullable(),
  createdAt: isoDateTime,
  lastUsedAt: isoDateTime,
  expiresAt: isoDateTime,
  rememberMe: z.boolean(),
});
export type Session = z.infer<typeof sessionSchema>;

export const wsTicketResponse = z.object({
  ticket: z.string(),
  expiresAt: isoDateTime,
  url: z.string(),
});

export const oauthProvidersResponse = z.object({
  providers: z.array(z.object({ id: z.string(), name: z.string() })),
});
