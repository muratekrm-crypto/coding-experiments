import type { Db } from '../client.js';
import { hashPassword } from '../password.js';
import { DEMO_PASSWORD, datasetCounts, generateDataset } from './generate.js';
import { insertDataset, reindexSearch, truncateAll } from './insert.js';
import { SEED_SIZES, type SeedSize, type SeedSizeName } from './sizes.js';

export {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  generateDataset,
  distribute,
  datasetCounts,
  type Dataset,
} from './generate.js';
export { insertDataset, reindexSearch, truncateAll } from './insert.js';
export { SEED_SIZES, isSeedSizeName, type SeedSize, type SeedSizeName } from './sizes.js';

export interface SeedOptions {
  size?: SeedSizeName | SeedSize;
  seed?: string;
  anchor?: Date;
  reset?: boolean;
  log?: (msg: string) => void;
}

export const DEFAULT_SEED_ANCHOR = new Date('2026-10-01T00:00:00.000Z');

export async function seedDatabase(
  prisma: Db,
  options: SeedOptions = {},
): Promise<Record<string, number>> {
  const log = options.log ?? (() => undefined);
  const size =
    typeof options.size === 'object' ? options.size : SEED_SIZES[options.size ?? 'small'];
  if (options.reset) await truncateAll(prisma);
  const started = Date.now();
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const ds = generateDataset(size, {
    seed: options.seed ?? 'nexus',
    anchor: options.anchor ?? DEFAULT_SEED_ANCHOR,
    passwordHash,
  });
  log(`generated dataset in ${Date.now() - started}ms`);
  await insertDataset(prisma, ds, log);
  const indexStart = Date.now();
  const indexed = await reindexSearch(prisma);
  log(
    `  ${'search_documents'.padEnd(22)} ${String(indexed).padStart(7)} rows  ${Date.now() - indexStart}ms`,
  );
  return { ...datasetCounts(ds), searchDocuments: indexed };
}
