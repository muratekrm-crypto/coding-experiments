import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { ApiKeyScope } from '@nexus/shared';
import type { OrgSettings } from '@nexus/shared/contracts';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { orgRoleEnum } from './enums';
import { users } from './identity';

/**
 * Tenant root. Every tenant-owned table carries organization_id with ON DELETE CASCADE so a
 * hard delete (after the retention window) removes all tenant data in one statement.
 * Deletion is two-phase: deleted_at hides the org immediately; the retention job purges it.
 */
export const organizations = pgTable(
  'organizations',
  {
    id: pk(),
    name: varchar('name', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 48 }).notNull(),
    icon: varchar('icon', { length: 64 }),
    settings: jsonb('settings').$type<OrgSettings>().notNull(),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: tsz('deleted_at'),
  },
  (t) => [
    // Slugs are unique among live orgs; a deleted org's slug can be reused.
    uniqueIndex('organizations_slug_live_key')
      .on(t.slug)
      .where(sql`${t.deletedAt} IS NULL`),
    index('organizations_deleted_idx')
      .on(t.deletedAt)
      .where(sql`${t.deletedAt} IS NOT NULL`),
    check('organizations_slug_format', sql`${t.slug} ~ '^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$'`),
  ],
);

export const memberships = pgTable(
  'memberships',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: orgRoleEnum('role').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('memberships_org_user_key').on(t.organizationId, t.userId),
    // "Which orgs does this user belong to?" (org switcher, /me).
    index('memberships_user_idx').on(t.userId),
    // Exactly-one-owner invariant enforced by the database: ownership transfer must swap roles
    // inside one transaction (demote, then promote).
    uniqueIndex('memberships_single_owner_key')
      .on(t.organizationId)
      .where(sql`${t.role} = 'owner'`),
  ],
);

export const invitations = pgTable(
  'invitations',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: varchar('email', { length: 254 }).notNull(),
    role: orgRoleEnum('role').notNull(),
    teamIds: uuid('team_ids')
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    invitedById: uuid('invited_by_id').references(() => users.id, { onDelete: 'set null' }),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    expiresAt: tsz('expires_at').notNull(),
    acceptedAt: tsz('accepted_at'),
    acceptedById: uuid('accepted_by_id').references(() => users.id, { onDelete: 'set null' }),
    revokedAt: tsz('revoked_at'),
    lastSentAt: tsz('last_sent_at').notNull().defaultNow(),
    sendCount: integer('send_count').notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('invitations_token_hash_key').on(t.tokenHash),
    // At most one open invitation per (org, email): concurrent duplicate invites collide here.
    uniqueIndex('invitations_open_key')
      .on(t.organizationId, t.email)
      .where(sql`${t.acceptedAt} IS NULL AND ${t.revokedAt} IS NULL`),
    index('invitations_expires_idx')
      .on(t.expiresAt)
      .where(sql`${t.acceptedAt} IS NULL AND ${t.revokedAt} IS NULL`),
    // "My invitations" (GET /account/invitations, onboarding) finds open invitations by email
    // across organizations; invitations_open_key leads with organization_id and cannot.
    index('invitations_open_email_idx')
      .on(t.email)
      .where(sql`${t.acceptedAt} IS NULL AND ${t.revokedAt} IS NULL`),
    check('invitations_not_owner', sql`${t.role} <> 'owner'`),
    check('invitations_email_lowercase', sql`${t.email} = lower(${t.email})`),
  ],
);

/**
 * Organization-scoped API keys. The raw secret ("nxk_<prefix>_<secret>") is shown once; only a
 * SHA-256 hash is stored (keys are high-entropy, so a slow KDF is unnecessary). The key acts
 * as its creator, further restricted by scopes.
 */
export const apiKeys = pgTable(
  'api_keys',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    prefix: varchar('prefix', { length: 16 }).notNull(),
    keyHash: varchar('key_hash', { length: 64 }).notNull(),
    scopes: text('scopes').array().$type<ApiKeyScope[]>().notNull(),
    expiresAt: tsz('expires_at'),
    lastUsedAt: tsz('last_used_at'),
    lastUsedIp: varchar('last_used_ip', { length: 64 }),
    revokedAt: tsz('revoked_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('api_keys_hash_key').on(t.keyHash),
    uniqueIndex('api_keys_prefix_key').on(t.prefix),
    index('api_keys_org_idx').on(t.organizationId, t.createdAt),
    index('api_keys_creator_idx').on(t.createdById),
  ],
);
