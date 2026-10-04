import { WORKFLOW_STATE_TYPES } from '@nexus/shared';
import { viewsContract } from '@nexus/shared/contracts';
import { describe, expect, it } from 'vitest';
import type { IssueFilterValues } from '@/lib/api/issues';
import {
  BASE_VIEW_STATE,
  COLUMNS,
  configToViewState,
  countActiveFilters,
  LIST_GROUPS,
  normalizeViewState,
  parseViewState,
  serializeViewState,
  SORT_FIELDS,
  SWIMLANES,
  toViewFilters,
  viewConfigDiffers,
  viewStateToConfig,
  withScope,
  type IssueViewState,
} from '../view-state';
import { rng, uuid } from './fixtures';

function randomState(seed: number): IssueViewState {
  const r = rng(seed);
  const ids = Array.from({ length: 6 }, (_, i) => uuid(300 + i));
  const date = () => `2026-0${1 + r.int(9)}-${String(1 + r.int(28)).padStart(2, '0')}`;
  const filters: IssueFilterValues = {};
  if (r.bool(0.3)) filters.q = r.pick(['bug', 'ENG-42', 'a b', 'çağrı', '42']);
  if (r.bool()) filters.stateIds = r.subset(ids);
  if (r.bool()) filters.stateTypes = r.subset(WORKFLOW_STATE_TYPES);
  if (r.bool()) filters.assigneeId = r.pick(['me', 'none', ids[0]!]);
  if (r.bool(0.3)) filters.creatorId = r.pick(['me', ids[1]!]);
  if (r.bool(0.3)) filters.projectId = r.pick(['none', ids[2]!]);
  if (r.bool(0.2)) filters.milestoneId = ids[3]!;
  if (r.bool()) filters.labelIds = r.subset(ids);
  if (r.bool()) filters.priorities = r.subset([0, 1, 2, 3, 4]);
  if (r.bool(0.3)) filters.parentId = r.pick(['none', ids[4]!]);
  if (r.bool(0.3)) filters.dueFrom = date();
  if (r.bool(0.3)) filters.dueTo = date();
  if (r.bool(0.2)) filters.includeArchived = true;
  return {
    filters,
    layout: r.pick(viewsContract.VIEW_LAYOUTS),
    group: r.pick(LIST_GROUPS),
    sort: r.pick(SORT_FIELDS),
    order: r.pick(['asc', 'desc'] as const),
    columns: r.bool() ? r.subset(COLUMNS) : [...BASE_VIEW_STATE.columns],
    swimlane: r.pick(SWIMLANES),
    hideEmpty: r.bool(),
  };
}

const DEFAULTS: IssueViewState = {
  ...BASE_VIEW_STATE,
  group: 'state',
  sort: 'priority',
  order: 'asc',
};

describe('URL view state', () => {
  it('round-trips any valid state through the query string (property test, 1000 cases)', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const state = randomState(seed);
      for (const defaults of [BASE_VIEW_STATE, DEFAULTS]) {
        const qs = serializeViewState(state, defaults).toString();
        const parsed = parseViewState(new URLSearchParams(qs), defaults);
        expect(parsed, `seed ${seed}: ${qs}`).toEqual(normalizeViewState(state));
      }
    }
  });

  it('writes nothing for the defaults (clean URLs) and only differences otherwise', () => {
    expect(serializeViewState(DEFAULTS, DEFAULTS).toString()).toBe('');
    const qs = serializeViewState(
      { ...DEFAULTS, layout: 'board', filters: { priorities: [2, 1] } },
      DEFAULTS,
    );
    expect(qs.toString()).toBe('priority=1%2C2&layout=board');
  });

  it('keeps unrelated query parameters (e.g. tabs)', () => {
    const base = new URLSearchParams('tab=created&priority=4');
    const qs = serializeViewState({ ...DEFAULTS, filters: { assigneeId: 'me' } }, DEFAULTS, base);
    expect(qs.get('tab')).toBe('created');
    expect(qs.get('priority')).toBeNull();
    expect(qs.get('assignee')).toBe('me');
  });

  it('ignores invalid or hostile values', () => {
    const parsed = parseViewState(
      new URLSearchParams(
        'status=not-a-uuid,' +
          uuid(1) +
          '&type=started,nope&assignee=<script>&priority=1,9,x&dueFrom=2026-02-30&layout=grid&group=evil&sort=title&cols=title,bogus&order=sideways',
      ),
      DEFAULTS,
    );
    expect(parsed.filters).toEqual({
      stateIds: [uuid(1)],
      stateTypes: ['started'],
      priorities: [1],
    });
    expect(parsed.layout).toBe('list');
    expect(parsed.group).toBe('state');
    expect(parsed.sort).toBe('priority');
    expect(parsed.order).toBe('asc');
    expect(parsed.columns).toEqual(['title']);
  });

  it('counts active filters (search excluded)', () => {
    expect(countActiveFilters({ q: 'x', priorities: [1], labelIds: [] })).toBe(1);
  });

  it('merges page scope with user filters (intersecting status types)', () => {
    expect(withScope({ priorities: [1] }, { stateTypes: ['started'] })).toEqual({
      priorities: [1],
      stateTypes: ['started'],
    });
    expect(
      withScope({ stateTypes: ['started', 'backlog'] }, { stateTypes: ['started'] }).stateTypes,
    ).toEqual(['started']);
    const none = withScope({ stateTypes: ['completed'] }, { stateTypes: ['started'] });
    expect(none.stateIds).toHaveLength(1); // matches nothing
  });
});

describe('saved view configuration', () => {
  it('converts list states to a config the API accepts and back', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const state = {
        ...randomState(seed),
        layout: 'list' as const,
        hideEmpty: false,
        swimlane: 'none' as const,
      };
      const config = viewStateToConfig(state);
      const parsed = viewsContract.viewConfigSchema.safeParse(config);
      expect(parsed.success, `seed ${seed}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true);
      const back = configToViewState(viewsContract.viewConfigSchema.parse(config));
      const expected = normalizeViewState({ ...state, filters: toViewFilters(state.filters) });
      expect(back).toEqual(expected);
    }
  });

  it('stores board swimlanes as groupBy (board configs always have one)', () => {
    const config = viewStateToConfig({ ...DEFAULTS, layout: 'board', swimlane: 'assignee' });
    expect(config.groupBy).toBe('assignee');
    expect(viewStateToConfig({ ...DEFAULTS, layout: 'board' }).groupBy).toBe('state');
    expect(configToViewState(viewsContract.viewConfigSchema.parse(config)).swimlane).toBe(
      'assignee',
    );
  });

  it('drops the list-only "no project" filter from saved views', () => {
    expect(toViewFilters({ projectId: 'none', priorities: [1] })).toEqual({ priorities: [1] });
  });

  it('saves an inverted due range in order (the view API rejects it)', () => {
    expect(toViewFilters({ dueFrom: '2026-05-01', dueTo: '2026-04-01' })).toEqual({
      dueFrom: '2026-04-01',
      dueTo: '2026-05-01',
    });
  });

  it('detects unsaved changes', () => {
    expect(viewConfigDiffers(DEFAULTS, { ...DEFAULTS })).toBe(false);
    expect(viewConfigDiffers(DEFAULTS, { ...DEFAULTS, filters: { priorities: [1] } })).toBe(true);
    // hideEmpty is not part of a saved view
    expect(viewConfigDiffers(DEFAULTS, { ...DEFAULTS, hideEmpty: true })).toBe(false);
  });
});
