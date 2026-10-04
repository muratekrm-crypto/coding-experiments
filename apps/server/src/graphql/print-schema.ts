import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lexicographicSortSchema, printSchema } from 'graphql';
import { buildGraphqlSchema } from './schema/root';

/**
 * Print the GraphQL SDL (sorted, so diffs are stable).
 *   pnpm --filter @nexus/server graphql:schema   → rewrites docs/api/schema.graphql
 *   tsx src/graphql/print-schema.ts              → prints to stdout
 * test/graphql/schema.test.ts fails when the committed file differs from the code, which makes
 * every API change (and especially breaking ones) visible in review.
 */
export const SCHEMA_DOC_PATH = fileURLToPath(
  new URL('../../../../docs/api/schema.graphql', import.meta.url),
);

export function printGraphqlSchema(): string {
  return `${printSchema(lexicographicSortSchema(buildGraphqlSchema()))}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const sdl = printGraphqlSchema();
  if (process.argv.includes('--write')) writeFileSync(SCHEMA_DOC_PATH, sdl);
  else process.stdout.write(sdl);
}
