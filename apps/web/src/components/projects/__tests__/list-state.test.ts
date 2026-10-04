import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PROJECT_STATUSES } from '@nexus/shared';
import type { ProjectStatus } from '@/lib/api/projects';
import {
  activeFilterCount,
  DEFAULT_PROJECTS_STATE,
  groupByStatus,
  matchesProjectFilters,
  parseProjectsUrl,
  serializeProjectsUrl,
  toListFilters,
  type ProjectsUrlState,
} from '../model/list-state';
import { project, uid } from './fixtures';

const TEAM = uid(901);
const LEAD = uid(902);

describe('projects URL state', () => {
  it('defaults to an empty query string', () => {
    expect(serializeProjectsUrl(DEFAULT_PROJECTS_STATE).toString()).toBe('');
    expect(parseProjectsUrl(new URLSearchParams())).toEqual(DEFAULT_PROJECTS_STATE);
  });

  it('writes only non-default values and keeps unrelated params', () => {
    const qs = serializeProjectsUrl(
      {
        ...DEFAULT_PROJECTS_STATE,
        status: ['started', 'planned'],
        teamId: TEAM,
        q: '  apollo ',
        sort: 'name',
        layout: 'timeline',
        archived: true,
        from: '2026-07-01',
      },
      new URLSearchParams('keep=1&status=paused'),
    );
    expect(Object.fromEntries(qs)).toEqual({
      keep: '1',
      status: 'planned,started',
      team: TEAM,
      q: 'apollo',
      sort: 'name',
      view: 'timeline',
      archived: '1',
      from: '2026-07-01',
    });
  });

  it('ignores invalid values', () => {
    const s = parseProjectsUrl(
      new URLSearchParams(
        'status=started,bogus&team=nope&lead=1&sort=random&view=grid&from=2026-13-01',
      ),
    );
    expect(s).toEqual({ ...DEFAULT_PROJECTS_STATE, status: ['started'] });
  });

  it('normalizes the timeline start to the first of the month', () => {
    expect(parseProjectsUrl(new URLSearchParams('from=2026-07-19')).from).toBe('2026-07-01');
  });

  it('round-trips any valid state (property)', () => {
    const state: fc.Arbitrary<ProjectsUrlState> = fc.record({
      status: fc.subarray([...PROJECT_STATUSES]),
      teamId: fc.constantFrom(null, TEAM),
      leadId: fc.constantFrom(null, LEAD),
      q: fc.string({ maxLength: 30 }).map((s) => s.trim()),
      sort: fc.constantFrom('updated' as const, 'created' as const, 'name' as const),
      layout: fc.constantFrom('list' as const, 'timeline' as const),
      archived: fc.boolean(),
      from: fc.constantFrom(null, '2026-01-01', '2027-06-01'),
    });
    fc.assert(
      fc.property(state, (s) => {
        expect(parseProjectsUrl(serializeProjectsUrl(s))).toEqual(s);
      }),
    );
  });

  it('maps to API filters and counts active filters', () => {
    const s: ProjectsUrlState = {
      ...DEFAULT_PROJECTS_STATE,
      status: ['paused'],
      leadId: LEAD,
      q: ' x ',
    };
    expect(toListFilters(s)).toEqual({
      status: ['paused'],
      teamId: undefined,
      leadId: LEAD,
      q: 'x',
      sort: 'updated',
      includeArchived: undefined,
    });
    expect(activeFilterCount(s)).toBe(3);
    expect(activeFilterCount(DEFAULT_PROJECTS_STATE)).toBe(0);
  });
});

describe('grouping and client-side filtering', () => {
  const projects = [
    project({ name: 'A', status: 'completed' }),
    project({ name: 'B', status: 'planned' }),
    project({ name: 'C', status: 'started', teamIds: [TEAM], leadId: LEAD }),
    project({ name: 'D', status: 'planned', archivedAt: '2026-09-09T00:00:00.000Z' }),
  ];

  it('groups by status in the fixed order, keeping the list order inside groups', () => {
    const groups = groupByStatus(projects);
    expect(groups.map(([s, list]) => [s, list.map((p) => p.name)])).toEqual([
      ['planned', ['B', 'D']],
      ['started', ['C']],
      ['completed', ['A']],
    ]);
  });

  it('mirrors the API filters', () => {
    const names = (s: Partial<ProjectsUrlState>) =>
      projects
        .filter((p) => matchesProjectFilters(p, { ...DEFAULT_PROJECTS_STATE, ...s }))
        .map((p) => p.name);
    expect(names({})).toEqual(['A', 'B', 'C']);
    expect(names({ archived: true })).toEqual(['A', 'B', 'C', 'D']);
    expect(names({ status: ['planned' as ProjectStatus] })).toEqual(['B']);
    expect(names({ teamId: TEAM })).toEqual(['C']);
    expect(names({ leadId: LEAD })).toEqual(['C']);
    expect(names({ q: 'c' })).toEqual(['C']);
  });
});
