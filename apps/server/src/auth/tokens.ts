import { and, eq, gt, isNull } from 'drizzle-orm';
import { schema, type Executor } from '@nexus/db';
import { randomToken, sha256Hex } from '../lib/crypto';

export type VerificationPurpose = 'email_verify' | 'password_reset' | 'magic_link' | 'email_change';

export const TOKEN_TTL_MS: Record<VerificationPurpose, number> = {
  email_verify: 48 * 3600_000,
  password_reset: 60 * 60_000,
  magic_link: 15 * 60_000,
  email_change: 24 * 3600_000,
};

/**
 * Issue a single-use token. Previous unconsumed tokens for the same (user, purpose) are
 * invalidated so only the most recent link works.
 */
export async function issueVerificationToken(
  tx: Executor,
  input: {
    userId: string | null;
    email: string;
    purpose: VerificationPurpose;
    payload?: Record<string, unknown>;
    now: Date;
  },
): Promise<string> {
  if (input.userId) {
    await tx
      .update(schema.verificationTokens)
      .set({ consumedAt: input.now })
      .where(
        and(
          eq(schema.verificationTokens.userId, input.userId),
          eq(schema.verificationTokens.purpose, input.purpose),
          isNull(schema.verificationTokens.consumedAt),
        ),
      );
  }
  const raw = randomToken(32);
  await tx.insert(schema.verificationTokens).values({
    userId: input.userId,
    email: input.email,
    purpose: input.purpose,
    tokenHash: sha256Hex(raw),
    payload: input.payload ?? {},
    expiresAt: new Date(input.now.getTime() + TOKEN_TTL_MS[input.purpose]),
    createdAt: input.now,
  });
  return raw;
}

/**
 * Atomically consume a token: the conditional UPDATE … RETURNING guarantees that two
 * concurrent requests with the same token cannot both succeed.
 */
export async function consumeVerificationToken(
  tx: Executor,
  raw: string,
  purpose: VerificationPurpose,
  now: Date,
): Promise<typeof schema.verificationTokens.$inferSelect | null> {
  const [row] = await tx
    .update(schema.verificationTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(schema.verificationTokens.tokenHash, sha256Hex(raw)),
        eq(schema.verificationTokens.purpose, purpose),
        isNull(schema.verificationTokens.consumedAt),
        gt(schema.verificationTokens.expiresAt, now),
      ),
    )
    .returning();
  return row ?? null;
}
