/**
 * Writes the REST API contract snapshot (docs/api/openapi.json) used for breaking-change
 * detection (test/http/api-compat.test.ts). Run after intentional API changes:
 *   pnpm --filter @nexus/server api:snapshot
 * Review the diff: removals and new required inputs break existing clients.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { allRoutes } from '../src/app';
import { buildOpenApi } from '../src/http/openapi';

export const SNAPSHOT_PATH = join(import.meta.dirname, '../../../docs/api/openapi.json');

export function currentSpec(): unknown {
  return buildOpenApi(allRoutes(), { version: '1.0.0', serverUrl: 'https://nexus.example' });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop() ?? '')) {
  mkdirSync(dirname(SNAPSHOT_PATH), { recursive: true });
  writeFileSync(SNAPSHOT_PATH, JSON.stringify(currentSpec(), null, 2) + '\n');
  console.warn(`wrote ${SNAPSHOT_PATH}`);
}
