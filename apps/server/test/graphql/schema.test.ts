import { readFileSync } from 'node:fs';
import { buildSchema, findBreakingChanges, lexicographicSortSchema, printSchema } from 'graphql';
import { describe, expect, it } from 'vitest';
import { buildGraphqlSchema } from '../../src/graphql/schema/root';
import { printGraphqlSchema, SCHEMA_DOC_PATH } from '../../src/graphql/print-schema';

/**
 * API compatibility check: docs/api/schema.graphql is the published contract. Any schema change
 * must regenerate it (`pnpm --filter @nexus/server graphql:schema`) so the diff shows up in
 * review; breaking changes are listed explicitly to make them impossible to miss.
 */
describe('published GraphQL schema', () => {
  it('matches the schema built from code', () => {
    const committed = readFileSync(SCHEMA_DOC_PATH, 'utf8');
    const current = printGraphqlSchema();
    if (committed !== current) {
      const breaking = findBreakingChanges(buildSchema(committed), buildGraphqlSchema()).map(
        (c) => `${c.type}: ${c.description}`,
      );
      expect.fail(
        `docs/api/schema.graphql is out of date — run \`pnpm --filter @nexus/server graphql:schema\`.\n` +
          (breaking.length > 0
            ? `BREAKING changes against the published schema:\n  ${breaking.join('\n  ')}`
            : 'No breaking changes detected (additive change).'),
      );
    }
  });

  it('is valid and round-trips through SDL', () => {
    const schema = buildGraphqlSchema();
    expect(printSchema(lexicographicSortSchema(buildSchema(printGraphqlSchema())))).toBe(
      printSchema(lexicographicSortSchema(schema)),
    );
    expect(schema.getSubscriptionType()).toBeUndefined();
  });
});
