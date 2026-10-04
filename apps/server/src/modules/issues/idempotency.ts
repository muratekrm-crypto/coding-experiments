import { and, eq, sql } from 'drizzle-orm';
import { schema, type Executor } from '@nexus/db';
import type { Principal } from '../../auth/principal';
import { sha256Hex } from '../../lib/crypto';
import { AppError, ConflictError, ValidationError } from '../../lib/errors';

/**
 * Idempotency keys for create requests (`Idempotency-Key` header), scoped to the principal
 * (user or API key). The key row is claimed inside the creating transaction:
 *   - a concurrent duplicate blocks on the unique index until the first request finishes, then
 *     replays its stored result (or proceeds normally if the first one rolled back);
 *   - reusing a key with a different payload is rejected (422);
 *   - keys expire after 24h and can then be reused.
 */
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const KEY_RE = /^[\x21-\x7e]{1,128}$/;

export function parseIdempotencyKey(raw: string | string[] | undefined): string | null {
  if (raw === undefined) return null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || !KEY_RE.test(value))
    throw new ValidationError('Invalid Idempotency-Key header', [
      { path: 'headers.idempotency-key', message: '1–128 printable ASCII characters' },
    ]);
  return value;
}

export const idempotencyScope = (principal: Principal): string =>
  principal.apiKey ? `key:${principal.apiKey.id}` : `user:${principal.userId}`;

export const requestHash = (payload: unknown): string => sha256Hex(JSON.stringify(payload));

export type IdempotencyClaim =
  { kind: 'new'; id: string } | { kind: 'replay'; status: number; body: Record<string, unknown> };

export async function claimIdempotencyKey(
  tx: Executor,
  input: { scope: string; key: string; hash: string; now: Date },
): Promise<IdempotencyClaim> {
  const k = schema.idempotencyKeys;
  const expiresAt = new Date(input.now.getTime() + IDEMPOTENCY_TTL_MS);
  // Take over an expired key; otherwise insert. A live key yields no row.
  const [claimed] = await tx
    .insert(k)
    .values({
      scope: input.scope,
      key: input.key,
      requestHash: input.hash,
      expiresAt,
      createdAt: input.now,
    })
    .onConflictDoUpdate({
      target: [k.scope, k.key],
      set: {
        requestHash: input.hash,
        responseStatus: null,
        responseBody: null,
        expiresAt,
        createdAt: input.now,
      },
      setWhere: sql`${k.expiresAt} <= ${input.now}`,
    })
    .returning({ id: k.id });
  if (claimed) return { kind: 'new', id: claimed.id };

  const [existing] = await tx
    .select()
    .from(k)
    .where(and(eq(k.scope, input.scope), eq(k.key, input.key)))
    .limit(1);
  if (!existing) throw new ConflictError('Idempotency key is being processed, please retry');
  if (existing.requestHash !== input.hash)
    throw new AppError(
      'unprocessable',
      'This Idempotency-Key was already used with a different request',
    );
  if (existing.responseStatus === null || existing.responseBody === null)
    throw new ConflictError('A request with this Idempotency-Key is still in progress');
  return {
    kind: 'replay',
    status: existing.responseStatus,
    body: existing.responseBody as Record<string, unknown>,
  };
}

export async function completeIdempotencyKey(
  tx: Executor,
  id: string,
  status: number,
  body: Record<string, unknown>,
): Promise<void> {
  await tx
    .update(schema.idempotencyKeys)
    .set({ responseStatus: status, responseBody: body })
    .where(eq(schema.idempotencyKeys.id, id));
}
