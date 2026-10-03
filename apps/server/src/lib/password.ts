import { hash, verify } from '@node-rs/argon2';

/** @node-rs/argon2 `Algorithm.Argon2id` (a const enum, which isolatedModules cannot import). */
const ARGON2ID = 2;

/**
 * Password hashing with argon2id (OWASP recommended parameters: m=19 MiB, t=2, p=1).
 * Tests lower the cost through `configurePasswordHashing` to keep suites fast.
 */
let params = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function configurePasswordHashing(p: Partial<typeof params>): void {
  params = { ...params, ...p };
}

export async function hashPassword(password: string): Promise<string> {
  return hash(password, { algorithm: ARGON2ID, ...params });
}

export async function verifyPassword(hashed: string, password: string): Promise<boolean> {
  try {
    return await verify(hashed, password);
  } catch {
    return false;
  }
}

/** A fixed hash used to equalize timing when the account does not exist (user enumeration defense). */
let dummyHash: Promise<string> | null = null;
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hashPassword('nexus-timing-equalizer-not-a-real-password');
  await verifyPassword(await dummyHash, password);
  return false;
}

/** True when the stored hash was produced with weaker parameters than the current policy. */
export function needsRehash(hashed: string): boolean {
  const m = /\$argon2id\$v=\d+\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(hashed);
  if (!m) return true;
  return Number(m[1]) < params.memoryCost || Number(m[2]) < params.timeCost;
}

const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password12',
  'password123',
  '1234567890',
  '12345678910',
  'qwertyuiop',
  'iloveyou123',
  'letmein123',
  'welcome123',
  'administrator',
  'passw0rd123',
  'changeme123',
]);

/** Minimal strength policy (length is enforced by the contract): reject well-known passwords and trivial repeats. */
export function weakPasswordReason(
  password: string,
  context: { email?: string; name?: string } = {},
): string | null {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return 'This password is too common';
  if (/^(.)\1+$/.test(password)) return 'Password must not be a single repeated character';
  const local = context.email?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local))
    return 'Password must not contain your email address';
  return null;
}
