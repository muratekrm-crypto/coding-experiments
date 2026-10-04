import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findBreakingChanges, type OpenApiDoc } from '../../src/http/api-compat';
import { SNAPSHOT_PATH, currentSpec } from '../../scripts/openapi-snapshot';

/**
 * REST API compatibility gate: the committed contract snapshot (docs/api/openapi.json) must not
 * be broken by the current routes, and must be kept up to date so the next change is compared
 * against the real public contract. Regenerate with `pnpm --filter @nexus/server api:snapshot`.
 */
describe('REST API compatibility', () => {
  const spec = JSON.parse(JSON.stringify(currentSpec())) as OpenApiDoc;

  it('has a committed contract snapshot', () => {
    expect(existsSync(SNAPSHOT_PATH)).toBe(true);
  });

  it('introduces no breaking changes against the snapshot', () => {
    const snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as OpenApiDoc;
    expect(findBreakingChanges(snapshot, spec).join('\n')).toBe('');
  });

  it('snapshot is up to date (run api:snapshot after additive changes)', () => {
    const snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as unknown;
    expect(snapshot).toEqual(spec);
  });
});
