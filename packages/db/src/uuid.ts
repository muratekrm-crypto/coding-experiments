import { randomFillSync } from 'node:crypto';

/**
 * RFC 9562 UUIDv7: 48-bit Unix-millisecond timestamp, version/variant bits, random
 * remainder. Time-ordered ids keep B-tree inserts append-mostly and give a natural
 * creation order. Prisma generates these for ORM inserts; this implementation serves
 * raw SQL / bulk inserts (seed, COPY) so all ids look alike.
 */
export function uuidv7(timestampMs: number = Date.now(), random?: Uint8Array): string {
  const bytes = new Uint8Array(16);
  const rand = random ?? randomFillSync(new Uint8Array(10));
  const ts = BigInt(Math.max(0, Math.floor(timestampMs)));
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);
  for (let i = 0; i < 10; i++) bytes[6 + i] = rand[i] ?? 0;
  bytes[6] = ((bytes[6] as number) & 0x0f) | 0x70; // version 7
  bytes[8] = ((bytes[8] as number) & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Extracts the embedded timestamp (ms) from a UUIDv7. */
export function uuidv7Timestamp(id: string): number {
  return parseInt(id.replace(/-/g, '').slice(0, 12), 16);
}
