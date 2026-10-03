import { hash, verify } from '@node-rs/argon2';

/**
 * Password hashing. argon2id with OWASP's recommended minimum parameters
 * (19 MiB memory, 2 iterations, 1 lane). Parameters are encoded in the PHC string,
 * so they can be raised later without invalidating existing hashes —
 * `needsRehash` tells the login flow when to upgrade a stored hash.
 */
export const PASSWORD_HASH_PARAMS = {
  algorithm: 2, // Argon2id
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, PASSWORD_HASH_PARAMS);
}

export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  try {
    return await verify(storedHash, password);
  } catch {
    // Malformed hash: treat as a failed verification rather than an error.
    return false;
  }
}

export function needsRehash(storedHash: string): boolean {
  const m = /^\$argon2id\$v=\d+\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(storedHash);
  if (!m) return true;
  return (
    Number(m[1]) < PASSWORD_HASH_PARAMS.memoryCost ||
    Number(m[2]) < PASSWORD_HASH_PARAMS.timeCost ||
    Number(m[3]) < PASSWORD_HASH_PARAMS.parallelism
  );
}

/**
 * A valid hash of a random secret, used to equalize timing when the account does not
 * exist (prevents user enumeration through login latency).
 */
let dummyHash: Promise<string> | null = null;
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(`dummy-${Math.random()}-${Date.now()}`);
  return dummyHash;
}
