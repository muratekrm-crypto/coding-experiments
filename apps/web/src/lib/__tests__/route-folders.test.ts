import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { orgRoutes, PROJECT_ROUTE_TABS, TEAM_ROUTE_TABS } from '@nexus/shared';

/**
 * The server builds links (notifications, search, email, Slack) from the same `orgRoutes`
 * map, so every tab it can link to must have a page folder here (regression: a dead
 * "cycles" team tab had no page).
 */
const APP = path.resolve(import.meta.dirname, '../../app/[orgSlug]');

const pageFor = (orgRelativePath: string, params: Record<string, string>) => {
  let rel = orgRelativePath.replace(/^\//, '');
  for (const [name, value] of Object.entries(params)) rel = rel.replace(value, `[${name}]`);
  return path.join(APP, rel, 'page.tsx');
};

describe('route map ↔ app folders', () => {
  it.each(TEAM_ROUTE_TABS)('team tab "%s" has a page', (tab) => {
    const file = pageFor(orgRoutes.team('KEY', tab), { teamKey: 'KEY' });
    expect(existsSync(file), file).toBe(true);
  });

  it.each(PROJECT_ROUTE_TABS)('project tab "%s" has a page', (tab) => {
    const file = pageFor(orgRoutes.project('PID', tab), { projectId: 'PID' });
    expect(existsSync(file), file).toBe(true);
  });

  it('has no team tab without a page (no "cycles")', () => {
    expect(TEAM_ROUTE_TABS as readonly string[]).not.toContain('cycles');
  });
});
