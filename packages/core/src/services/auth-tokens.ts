import type { DbOrTx, Prisma } from '@nexus/db';
import type { AuthTokenType } from '@nexus/db';
import { randomToken, sha256Hex } from '../crypto.js';
import { GoneError } from '../errors.js';

/*
 * Single-use emailed tokens (verification, password reset, magic link, email change).
 * Only SHA-256 digests are stored; issuing a new token of a type supersedes older
 * unconsumed ones; consumption is an atomic compare-and-set, so a token clicked twice
 * concurrently works exactly once.
 */

export const TOKEN_TTL_MINUTES: Readonly<Record<AuthTokenType, number>> = {
  EMAIL_VERIFICATION: 24 * 60,
  PASSWORD_RESET: 30,
  MAGIC_LINK: 15,
  EMAIL_CHANGE: 60,
};

export async function issueAuthToken(
  db: DbOrTx,
  input: {
    userId: string | null;
    email: string;
    type: AuthTokenType;
    data?: Record<string, unknown>;
    ip?: string | null;
    now: Date;
  },
): Promise<string> {
  if (input.userId) {
    await db.authToken.updateMany({
      where: { userId: input.userId, type: input.type, consumedAt: null },
      data: { consumedAt: input.now },
    });
  }
  const raw = randomToken(32);
  await db.authToken.create({
    data: {
      userId: input.userId,
      email: input.email,
      type: input.type,
      tokenHash: sha256Hex(raw),
      expiresAt: new Date(input.now.getTime() + TOKEN_TTL_MINUTES[input.type] * 60_000),
      data: (input.data ?? {}) as Prisma.InputJsonValue,
      requestedIp: input.ip ?? null,
    },
  });
  return raw;
}

export async function consumeAuthToken(
  db: DbOrTx,
  raw: string,
  type: AuthTokenType,
  now: Date,
): Promise<{ id: string; userId: string | null; email: string; data: Record<string, unknown> }> {
  const token = await db.authToken.findUnique({ where: { tokenHash: sha256Hex(raw) } });
  if (!token || token.type !== type || token.consumedAt || token.expiresAt <= now) {
    throw new GoneError('This link is invalid, has expired, or was already used');
  }
  const claim = await db.authToken.updateMany({
    where: { id: token.id, consumedAt: null },
    data: { consumedAt: now },
  });
  if (claim.count !== 1)
    throw new GoneError('This link is invalid, has expired, or was already used');
  return {
    id: token.id,
    userId: token.userId,
    email: token.email,
    data: (token.data ?? {}) as Record<string, unknown>,
  };
}
