/**
 * API contracts for the apiKeys module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Organization API keys have the form `nxk_<prefix>_<secret>`; the full key is returned exactly
 * once (on creation). Afterwards only the non-secret `prefix` identifies it.
 */
import { z } from 'zod';
import { API_KEY_SCOPES } from '../domain/constants';
import {
  isoDateTime,
  nameSchema,
  paginationQuery,
  queryBoolean,
  userSummarySchema,
  uuidSchema,
} from './common';

export const apiKeyScopeSchema = z.enum(API_KEY_SCOPES);

export const apiKeyScopesSchema = z
  .array(apiKeyScopeSchema)
  .min(1, 'Select at least one scope')
  .max(API_KEY_SCOPES.length)
  .refine((s) => new Set(s).size === s.length, 'Scopes must be unique');

export const createApiKeyBody = z
  .object({
    name: nameSchema,
    scopes: apiKeyScopesSchema,
    /** Optional expiry (ISO-8601 with offset); must be in the future. */
    expiresAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();
export type CreateApiKeyInput = z.infer<typeof createApiKeyBody>;

export const updateApiKeyBody = z.object({ name: nameSchema }).strict();

export const listApiKeysQuery = paginationQuery.extend({
  /** Admins see every key of the organization by default; `mine=true` narrows to their own. */
  mine: queryBoolean.optional(),
  /** Include revoked keys (default true). */
  includeRevoked: queryBoolean.optional(),
});

export const apiKeyParams = z.object({ orgId: uuidSchema, keyId: uuidSchema });

export const API_KEY_STATUSES = ['active', 'expired', 'revoked'] as const;

export const apiKeySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  /** Public, non-secret identifier (the `<prefix>` in `nxk_<prefix>_<secret>`). */
  prefix: z.string(),
  scopes: z.array(apiKeyScopeSchema),
  status: z.enum(API_KEY_STATUSES),
  createdBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  expiresAt: isoDateTime.nullable(),
  lastUsedAt: isoDateTime.nullable(),
  revokedAt: isoDateTime.nullable(),
});
export type ApiKey = z.infer<typeof apiKeySchema>;

/** Creation response: the only time the full key is ever returned. */
export const createdApiKeySchema = apiKeySchema.extend({
  key: z.string().startsWith('nxk_'),
});
export type CreatedApiKey = z.infer<typeof createdApiKeySchema>;
