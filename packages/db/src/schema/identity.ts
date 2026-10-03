import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { Locale, ThemePreference } from '@nexus/shared';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { verificationPurposeEnum } from './enums';

export const users = pgTable(
  'users',
  {
    id: pk(),
    /** Stored lower-cased; uniqueness enforced on lower(email) as a belt-and-braces guarantee. */
    email: varchar('email', { length: 254 }).notNull(),
    emailVerifiedAt: tsz('email_verified_at'),
    /** argon2id PHC string; null for accounts that only use OAuth / magic links. */
    passwordHash: text('password_hash'),
    passwordChangedAt: tsz('password_changed_at'),
    name: varchar('name', { length: 120 }).notNull(),
    avatarUrl: varchar('avatar_url', { length: 2048 }),
    locale: varchar('locale', { length: 8 }).$type<Locale>().notNull().default('en'),
    timezone: varchar('timezone', { length: 64 }).notNull().default('UTC'),
    theme: varchar('theme', { length: 8 }).$type<ThemePreference>().notNull().default('system'),
    /** MFA-ready: TOTP secret (encrypted) and enablement flag. Enrollment UI is future work. */
    mfaEnabled: boolean('mfa_enabled').notNull().default(false),
    mfaSecretEncrypted: text('mfa_secret_encrypted'),
    lastLoginAt: tsz('last_login_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: tsz('deleted_at'),
  },
  (t) => [
    uniqueIndex('users_email_lower_key').on(sql`lower(${t.email})`),
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
    check('users_name_not_blank', sql`length(btrim(${t.name})) > 0`),
  ],
);

/** External OAuth identities linked to a user. */
export const userIdentities = pgTable(
  'user_identities',
  {
    id: pk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: varchar('provider', { length: 32 }).notNull(),
    providerUserId: varchar('provider_user_id', { length: 255 }).notNull(),
    email: varchar('email', { length: 254 }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('user_identities_provider_key').on(t.provider, t.providerUserId),
    index('user_identities_user_idx').on(t.userId),
  ],
);

/**
 * A device session. Access tokens (JWT, 15 min) carry the session id and are rejected once the
 * session is revoked or expired. Refresh tokens rotate within a session (see refresh_tokens).
 */
export const sessions = pgTable(
  'sessions',
  {
    id: pk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    rememberMe: boolean('remember_me').notNull().default(false),
    userAgent: varchar('user_agent', { length: 512 }),
    deviceLabel: varchar('device_label', { length: 120 }),
    ipAddress: varchar('ip_address', { length: 64 }),
    createdAt: createdAt(),
    lastUsedAt: tsz('last_used_at').notNull().defaultNow(),
    expiresAt: tsz('expires_at').notNull(),
    revokedAt: tsz('revoked_at'),
    revokedReason: varchar('revoked_reason', { length: 64 }),
  },
  (t) => [
    // Active-session listing per user (device management) and "log out all devices".
    index('sessions_user_active_idx')
      .on(t.userId)
      .where(sql`${t.revokedAt} IS NULL`),
    // Cleanup job scans by expiry.
    index('sessions_expires_idx').on(t.expiresAt),
  ],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: pk(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    /** SHA-256 of the opaque token; the raw token is never stored. */
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    createdAt: createdAt(),
    expiresAt: tsz('expires_at').notNull(),
    usedAt: tsz('used_at'),
    replacedById: uuid('replaced_by_id'),
  },
  (t) => [
    uniqueIndex('refresh_tokens_hash_key').on(t.tokenHash),
    index('refresh_tokens_session_idx').on(t.sessionId),
  ],
);

/** Single-use, expiring tokens for email verification, password reset, magic links, email change. */
export const verificationTokens = pgTable(
  'verification_tokens',
  {
    id: pk(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    email: varchar('email', { length: 254 }).notNull(),
    purpose: verificationPurposeEnum('purpose').notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    /** Purpose-specific data, e.g. { newEmail } for email changes. Never secrets. */
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    expiresAt: tsz('expires_at').notNull(),
    consumedAt: tsz('consumed_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('verification_tokens_hash_key').on(t.tokenHash),
    index('verification_tokens_user_purpose_idx').on(t.userId, t.purpose),
    index('verification_tokens_expires_idx').on(t.expiresAt),
  ],
);
