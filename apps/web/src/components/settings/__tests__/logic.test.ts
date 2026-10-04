import { DOMAIN_EVENT_TYPES, NOTIFICATION_TYPES, sortWorkflowStates } from '@nexus/shared';
import { describe, expect, it } from 'vitest';
import { expiryLastDay, expiryProblem, expiryToIso } from '../lib/api-key-expiry';
import {
  actionsInCategory,
  AUDIT_CATEGORIES,
  filtersFromSearchParams,
  filtersToQuery,
  filtersToSearchParams,
  rangeProblem,
  splitAction,
} from '../lib/audit-filters';
import {
  canRetryDelivery,
  DELIVERY_STATUS_TONE,
  formatLatency,
  responseTone,
} from '../lib/delivery-status';
import {
  columnState,
  diffSettings,
  emailEnabled,
  matrixReducer,
  type NotificationSettings,
} from '../lib/notification-matrix';
import { normalizeTeamKey, sanitizeTeamKeyInput, validateTeamKey } from '../lib/team-key';
import {
  groupEventTypes,
  groupState,
  isWildcard,
  selectAllExplicit,
  summarizeEvents,
  toggleEvent,
  toggleGroup,
  WILDCARD,
} from '../lib/webhook-events';
import {
  applyOrder,
  canBeDefault,
  canonicalOrder,
  groupStates,
  moveByStep,
  moveOnto,
  moveWithinGroup,
  replacementCandidates,
  violationsAfter,
  violationsFromDetails,
  type WorkflowState,
} from '../lib/workflow';
import { startOfDayInTimeZone, timeZoneOffsetMs } from '../lib/zoned-time';

/** Small seeded PRNG (mulberry32) for property-style tests without extra dependencies. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RUNS = 300;

// --------------------------------------------------------------------------------- team key

describe('team key validation', () => {
  it.each([
    ['', 'required'],
    ['   ', 'required'],
    ['E', 'format'],
    ['1AB', 'format'],
    ['ENGINEER', 'format'],
    ['EN-G', 'format'],
    ['DES', null],
    ['eng', 'taken'],
    ['Ab12', null],
    ['OPS', 'taken'],
  ] as const)('%j → %s', (input, expected) => {
    expect(validateTeamKey(input, ['ENG', 'ops'])).toBe(expected);
  });

  it('accepts lowercase input as upper-case and ignores the team’s own key when editing', () => {
    expect(validateTeamKey('ab12', [])).toBeNull();
    expect(validateTeamKey('eng', ['ENG', 'OPS'], 'ENG')).toBeNull();
    expect(validateTeamKey('OPS', ['ENG', 'OPS'], 'ENG')).toBe('taken');
  });

  it('normalizes and sanitizes typing', () => {
    expect(normalizeTeamKey(' eng ')).toBe('ENG');
    expect(sanitizeTeamKeyInput('e-n g!12345')).toBe('ENG123');
  });

  it('sanitized input never contains characters the API rejects (property)', () => {
    const next = rng(1);
    const alphabet = 'abcXYZ019 -_!é€ğİ\u0000\n';
    for (let i = 0; i < RUNS; i++) {
      const length = Math.floor(next() * 12);
      let s = '';
      for (let j = 0; j < length; j++) s += alphabet[Math.floor(next() * alphabet.length)];
      expect(sanitizeTeamKeyInput(s)).toMatch(/^[A-Z0-9]{0,6}$/);
    }
  });
});

// --------------------------------------------------------------------------------- workflow

let seq = 0;
function st(
  name: string,
  type: WorkflowState['type'],
  position: number,
  extra: Partial<WorkflowState> = {},
): WorkflowState {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    teamId: 'team',
    name,
    type,
    color: '#64748b',
    position,
    isDefault: false,
    issueCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  };
}

function workflow() {
  const backlog = st('Backlog', 'backlog', 0, { isDefault: true });
  const todo = st('Todo', 'unstarted', 0);
  const progress = st('In Progress', 'started', 0);
  const review = st('In Review', 'started', 1);
  const qa = st('QA', 'started', 2);
  const done = st('Done', 'completed', 0);
  const canceled = st('Canceled', 'canceled', 0);
  // Deliberately shuffled input.
  const all = [qa, done, backlog, review, canceled, todo, progress];
  return { all, backlog, todo, progress, review, qa, done, canceled };
}

describe('workflow grouping', () => {
  it('groups by type in canonical order, sorted by position, including empty groups', () => {
    const w = workflow();
    const groups = groupStates(w.all);
    expect(groups.map((g) => g.type)).toEqual([
      'backlog',
      'unstarted',
      'started',
      'completed',
      'canceled',
    ]);
    expect(groups[2]!.states.map((s) => s.name)).toEqual(['In Progress', 'In Review', 'QA']);
    expect(groupStates([w.done])[0]!.states).toEqual([]);
  });

  it('canonical order matches the shared sort', () => {
    const w = workflow();
    expect(canonicalOrder(w.all)).toEqual(sortWorkflowStates(w.all).map((s) => s.id));
  });
});

describe('workflow reorder computation', () => {
  it('moves one step up/down within the group and returns the full id list', () => {
    const w = workflow();
    const ids = moveByStep(w.all, w.qa.id, -1)!;
    expect(ids).toHaveLength(w.all.length);
    const names = ids.map((id) => w.all.find((s) => s.id === id)!.name);
    expect(names).toEqual([
      'Backlog',
      'Todo',
      'In Progress',
      'QA',
      'In Review',
      'Done',
      'Canceled',
    ]);
    expect(moveByStep(w.all, w.progress.id, 1)!.indexOf(w.progress.id)).toBe(3);
  });

  it('returns null at group boundaries and for unknown ids', () => {
    const w = workflow();
    expect(moveByStep(w.all, w.progress.id, -1)).toBeNull();
    expect(moveByStep(w.all, w.qa.id, 1)).toBeNull();
    expect(moveByStep(w.all, w.todo.id, 1)).toBeNull();
    expect(moveByStep(w.all, 'missing', 1)).toBeNull();
  });

  it('drag onto another state of the same group moves it there; other groups are refused', () => {
    const w = workflow();
    const ids = moveOnto(w.all, w.progress.id, w.qa.id)!;
    expect(groupStates(applyOrder(w.all, ids))[2]!.states.map((s) => s.name)).toEqual([
      'In Review',
      'QA',
      'In Progress',
    ]);
    expect(moveOnto(w.all, w.progress.id, w.done.id)).toBeNull();
    expect(moveOnto(w.all, w.progress.id, w.progress.id)).toBeNull();
  });

  it('clamps target indexes', () => {
    const w = workflow();
    const ids = moveWithinGroup(w.all, w.progress.id, 99)!;
    expect(groupStates(applyOrder(w.all, ids))[2]!.states.at(-1)!.id).toBe(w.progress.id);
    expect(moveWithinGroup(w.all, w.progress.id, -5)).toBeNull();
  });

  it('applyOrder assigns 0..n positions per group (mirrors the server planReorder)', () => {
    const w = workflow();
    const result = applyOrder(w.all, moveByStep(w.all, w.qa.id, -1)!);
    const started = result
      .filter((s) => s.type === 'started')
      .sort((a, b) => a.position - b.position);
    expect(started.map((s) => [s.name, s.position])).toEqual([
      ['In Progress', 0],
      ['QA', 1],
      ['In Review', 2],
    ]);
    expect(result.find((s) => s.id === w.done.id)!.position).toBe(0);
  });

  it('every computed move is a permutation that keeps states in their groups (property)', () => {
    const w = workflow();
    const next = rng(2);
    let states = w.all;
    for (let i = 0; i < RUNS; i++) {
      const id = states[Math.floor(next() * states.length)]!.id;
      const to = Math.floor(next() * 9) - 3;
      const ids = moveWithinGroup(states, id, to);
      if (!ids) continue;
      expect([...ids].sort()).toEqual(w.all.map((s) => s.id).sort());
      states = applyOrder(states, ids);
      for (const g of groupStates(states)) {
        expect(g.states.map((s) => s.position)).toEqual(g.states.map((_, j) => j));
      }
      for (const s of states) expect(s.type).toBe(w.all.find((o) => o.id === s.id)!.type);
      // The moved state ends up at the (clamped) requested index of its group.
      const group = groupStates(states).find((g) => g.states.some((s) => s.id === id))!;
      expect(group.states.findIndex((s) => s.id === id)).toBe(
        Math.max(0, Math.min(group.states.length - 1, to)),
      );
    }
  });
});

describe('workflow validation of planned changes', () => {
  it('refuses deleting the last state of a required group or the default', () => {
    const w = workflow();
    expect(violationsAfter(w.all, { kind: 'delete', id: w.done.id })).toEqual([
      { code: 'missing_group', group: 'completed' },
    ]);
    expect(
      violationsAfter(w.all, { kind: 'delete', id: w.backlog.id }).map((v) => v.code),
    ).toContain('default_count');
    expect(violationsAfter(w.all, { kind: 'delete', id: w.qa.id })).toEqual([]);
  });

  it('detects duplicate names case-insensitively and invalid defaults', () => {
    const w = workflow();
    expect(
      violationsAfter(w.all, {
        kind: 'create',
        name: ' in review ',
        type: 'started',
        color: '#22c55e',
      }),
    ).toEqual([{ code: 'duplicate_name', name: 'in review' }]);
    expect(violationsAfter(w.all, { kind: 'setDefault', id: w.progress.id })).toEqual([
      { code: 'default_not_initial' },
    ]);
    expect(violationsAfter(w.all, { kind: 'setDefault', id: w.todo.id })).toEqual([]);
    expect(
      violationsAfter(w.all, { kind: 'update', id: w.backlog.id, patch: { type: 'started' } }),
    ).toEqual([{ code: 'default_not_initial' }]);
  });

  it('only backlog/unstarted states can be the default', () => {
    expect(canBeDefault({ type: 'backlog' })).toBe(true);
    expect(canBeDefault({ type: 'unstarted' })).toBe(true);
    expect(canBeDefault({ type: 'started' })).toBe(false);
  });

  it('suggests same-type replacements first', () => {
    const w = workflow();
    expect(replacementCandidates(w.all, w.review.id).map((s) => s.name)).toEqual([
      'In Progress',
      'QA',
      'Backlog',
      'Todo',
      'Done',
      'Canceled',
    ]);
  });

  it('reads violations from error details defensively', () => {
    expect(violationsFromDetails({ violations: [{ code: 'empty' }, null, 3] })).toEqual([
      { code: 'empty' },
    ]);
    expect(violationsFromDetails(undefined)).toEqual([]);
    expect(violationsFromDetails({ issueCount: 3 })).toEqual([]);
  });
});

// --------------------------------------------------------------------------- webhook events

describe('webhook event selection', () => {
  const groups = groupEventTypes();
  const issue = groups.find((g) => g.group === 'issue')!;

  it('groups every catalog event exactly once, by prefix', () => {
    expect(groups.flatMap((g) => g.events)).toEqual([...DOMAIN_EVENT_TYPES]);
    expect(issue.events).toContain('issue.created');
    expect(groups.every((g) => g.events.every((e) => e.startsWith(`${g.group}.`)))).toBe(true);
  });

  it('toggles single events and keeps catalog order', () => {
    let sel = toggleEvent([], 'team.created', true);
    sel = toggleEvent(sel, 'issue.created', true);
    expect(sel).toEqual(['issue.created', 'team.created']);
    expect(toggleEvent(sel, 'issue.created', false)).toEqual(['team.created']);
    expect(toggleEvent(sel, 'issue.created', true)).toEqual(sel);
  });

  it('group select-all / clear and tri-state header', () => {
    expect(groupState([], issue.events)).toBe(false);
    const some = toggleEvent([], 'issue.updated', true);
    expect(groupState(some, issue.events)).toBe('indeterminate');
    const all = toggleGroup(some, issue.events, true);
    expect(groupState(all, issue.events)).toBe(true);
    expect(all).toEqual(issue.events);
    expect(toggleGroup(['comment.created', ...all], issue.events, false)).toEqual([
      'comment.created',
    ]);
  });

  it('wildcard: everything checked; touching an event switches to an explicit list', () => {
    expect(isWildcard([WILDCARD])).toBe(true);
    expect(groupState([WILDCARD], issue.events)).toBe(true);
    expect(toggleEvent([WILDCARD], 'issue.created', true)).toEqual(['issue.created']);
    expect(toggleGroup([WILDCARD], issue.events, false)).toEqual([]);
  });

  it('select all lists every explicit event (not the wildcard)', () => {
    expect(selectAllExplicit()).toEqual([...DOMAIN_EVENT_TYPES]);
    expect(isWildcard(selectAllExplicit())).toBe(false);
  });

  it('summarizes long lists', () => {
    expect(summarizeEvents(['a.b', 'c.d', 'e.f', 'g.h'])).toEqual({
      shown: ['a.b', 'c.d'],
      more: 2,
    });
    expect(summarizeEvents([WILDCARD])).toEqual({ shown: [], more: 0 });
  });

  it('selection never contains duplicates or unknown events and stays ordered (property)', () => {
    const next = rng(3);
    let sel: string[] = [];
    for (let i = 0; i < RUNS; i++) {
      const ev = DOMAIN_EVENT_TYPES[Math.floor(next() * DOMAIN_EVENT_TYPES.length)]!;
      const on = next() < 0.6;
      const group = groups.find((g) => g.events.includes(ev))!;
      sel = next() < 0.3 ? toggleGroup(sel, group.events, on) : toggleEvent(sel, ev, on);
      expect(new Set(sel).size).toBe(sel.length);
      expect(sel).toEqual(DOMAIN_EVENT_TYPES.filter((e) => sel.includes(e)));
      expect(sel.includes(ev)).toBe(on);
    }
  });
});

// ---------------------------------------------------------------------------- deliveries

describe('delivery status rendering helpers', () => {
  it('maps every status to a tone and only succeeded deliveries cannot be retried', () => {
    expect(DELIVERY_STATUS_TONE).toEqual({
      pending: 'neutral',
      retrying: 'warning',
      succeeded: 'success',
      failed: 'danger',
      dead: 'danger',
    });
    expect(canRetryDelivery('succeeded')).toBe(false);
    expect(canRetryDelivery('dead')).toBe(true);
    expect(canRetryDelivery('failed')).toBe(true);
  });

  it('classifies HTTP response codes', () => {
    expect(responseTone(204)).toBe('success');
    expect(responseTone(301)).toBe('warning');
    expect(responseTone(404)).toBe('warning');
    expect(responseTone(500)).toBe('danger');
    expect(responseTone(null)).toBe('danger');
  });

  it('formats latency', () => {
    expect(formatLatency(42)).toBe('42 ms');
    expect(formatLatency(1499)).toBe('1.5 s');
    expect(formatLatency(12_345)).toBe('12 s');
    expect(formatLatency(null)).toBeNull();
  });
});

// ------------------------------------------------------------------------------ audit filters

describe('audit filters', () => {
  const actor = '0190a3b4-1111-7000-8000-000000000001';

  it('parses URL state, dropping invalid values', () => {
    const params = new URLSearchParams({
      action: 'Member.',
      actor,
      from: '2026-02-01',
      to: '2026-02-30',
    });
    expect(filtersFromSearchParams(params)).toEqual({
      action: 'member.',
      actorId: actor,
      from: '2026-02-01',
      to: '',
    });
    expect(
      filtersFromSearchParams(new URLSearchParams({ action: 'drop table;', actor: 'x' })),
    ).toEqual({ action: '', actorId: '', from: '', to: '' });
  });

  it('round-trips through the URL', () => {
    const f = { action: 'api_key.created', actorId: actor, from: '2026-03-01', to: '2026-03-31' };
    expect(filtersFromSearchParams(filtersToSearchParams(f))).toEqual(f);
    expect(filtersToSearchParams({ action: '', actorId: '', from: '', to: '' }).toString()).toBe(
      '',
    );
  });

  it('converts calendar dates in the user time zone to instants (to is exclusive)', () => {
    expect(
      filtersToQuery(
        { action: '', actorId: '', from: '2026-07-01', to: '2026-07-31' },
        'Europe/Istanbul',
      ),
    ).toEqual({ from: '2026-06-30T21:00:00.000Z', to: '2026-07-31T21:00:00.000Z' });
    expect(
      filtersToQuery({ action: '', actorId: '', from: '2026-01-15', to: '' }, 'America/New_York'),
    ).toEqual({ from: '2026-01-15T05:00:00.000Z' });
  });

  it('sends categories as prefixes and exact actions as-is', () => {
    expect(filtersToQuery({ action: 'member', actorId: '', from: '', to: '' }, 'UTC')).toEqual({
      action: 'member.',
    });
    expect(
      filtersToQuery({ action: 'api_key.created', actorId: actor, from: '', to: '' }, 'UTC'),
    ).toEqual({ action: 'api_key.created', actorId: actor });
  });

  it('flags inverted ranges and does not send them', () => {
    const f = { action: '', actorId: '', from: '2026-05-02', to: '2026-05-01' };
    expect(rangeProblem(f)).toBe('from_after_to');
    expect(filtersToQuery(f, 'UTC')).toEqual({});
    expect(rangeProblem({ ...f, to: '2026-05-02' })).toBeNull();
  });

  it('splits actions into category and exact action', () => {
    expect(splitAction('')).toEqual({ category: '', exact: '' });
    expect(splitAction('auth.')).toEqual({ category: 'auth', exact: '' });
    expect(splitAction('auth.login')).toEqual({ category: 'auth', exact: 'auth.login' });
    expect(AUDIT_CATEGORIES).toContain('api_key');
    expect(actionsInCategory('webhook')).toEqual([
      'webhook.created',
      'webhook.updated',
      'webhook.deleted',
      'webhook.secret_rotated',
    ]);
  });
});

describe('zoned time', () => {
  it('handles DST transitions', () => {
    // US DST starts 2026-03-08: midnight is still EST (UTC-5).
    expect(startOfDayInTimeZone('2026-03-08', 'America/New_York')).toBe('2026-03-08T05:00:00.000Z');
    expect(startOfDayInTimeZone('2026-03-09', 'America/New_York')).toBe('2026-03-09T04:00:00.000Z');
    expect(timeZoneOffsetMs(Date.UTC(2026, 0, 1), 'Asia/Kolkata')).toBe(330 * 60_000);
    expect(() => startOfDayInTimeZone('nope', 'UTC')).toThrow();
  });
});

// ------------------------------------------------------------------------------ API key expiry

describe('API key expiry', () => {
  const now = new Date('2026-10-04T22:30:00.000Z'); // already Oct 5 in Istanbul

  it('counts calendar days in the user time zone and expires after the last day', () => {
    expect(expiryLastDay('7', '', 'Europe/Istanbul', now)).toBe('2026-10-12');
    expect(expiryToIso('7', '', 'Europe/Istanbul', now)).toBe('2026-10-12T21:00:00.000Z');
    expect(expiryToIso('never', '', 'UTC', now)).toBeUndefined();
    expect(expiryToIso('custom', '2026-12-31', 'UTC', now)).toBe('2027-01-01T00:00:00.000Z');
  });

  it('validates custom dates', () => {
    expect(expiryProblem('custom', '', 'UTC', now)).toBe('date_required');
    expect(expiryProblem('custom', '2026-10-03', 'UTC', now)).toBe('date_past');
    expect(expiryProblem('custom', '2026-10-04', 'UTC', now)).toBeNull();
    expect(expiryProblem('30', '', 'UTC', now)).toBeNull();
  });
});

// ------------------------------------------------------------------------ notification matrix

function settings(): NotificationSettings {
  return {
    emailMode: 'instant',
    digestHour: 9,
    types: Object.fromEntries(
      NOTIFICATION_TYPES.map((t) => [t, { inApp: true, email: true }]),
    ) as NotificationSettings['types'],
  };
}

describe('notification matrix state', () => {
  it('toggles one cell and diffs only that type', () => {
    const initial = settings();
    const next = matrixReducer(initial, {
      type: 'toggle',
      notification: 'comment',
      channel: 'email',
      value: false,
    });
    expect(next.types.comment).toEqual({ inApp: true, email: false });
    expect(initial.types.comment).toEqual({ inApp: true, email: true });
    expect(diffSettings(initial, next)).toEqual({ types: { comment: { email: false } } });
  });

  it('returns null when nothing changed (also after toggling back)', () => {
    const initial = settings();
    const off = matrixReducer(initial, {
      type: 'toggle',
      notification: 'mention',
      channel: 'inApp',
      value: false,
    });
    const back = matrixReducer(off, {
      type: 'toggle',
      notification: 'mention',
      channel: 'inApp',
      value: true,
    });
    expect(diffSettings(initial, back)).toBeNull();
  });

  it('column toggles; email cannot be enabled where in-app is off', () => {
    let s = matrixReducer(settings(), {
      type: 'toggle',
      notification: 'automation',
      channel: 'inApp',
      value: false,
    });
    s = matrixReducer(s, { type: 'column', channel: 'email', value: false });
    expect(columnState(s, 'email')).toBe(false);
    s = matrixReducer(s, { type: 'column', channel: 'email', value: true });
    expect(s.types.automation).toEqual({ inApp: false, email: false });
    expect(columnState(s, 'email')).toBe('indeterminate');
    expect(columnState(s, 'inApp')).toBe('indeterminate');
  });

  it('email availability depends on mode and in-app', () => {
    const s = settings();
    expect(emailEnabled(s, 'mention')).toBe(true);
    expect(emailEnabled({ ...s, emailMode: 'off' }, 'mention')).toBe(false);
    expect(
      emailEnabled(
        matrixReducer(s, {
          type: 'toggle',
          notification: 'mention',
          channel: 'inApp',
          value: false,
        }),
        'mention',
      ),
    ).toBe(false);
  });

  it('mode and digest hour changes are diffed and clamped', () => {
    const initial = settings();
    let s = matrixReducer(initial, { type: 'emailMode', value: 'daily' });
    s = matrixReducer(s, { type: 'digestHour', value: 30 });
    expect(s.digestHour).toBe(23);
    expect(diffSettings(initial, s)).toEqual({ emailMode: 'daily', digestHour: 23 });
    expect(matrixReducer(s, { type: 'reset', value: initial })).toBe(initial);
  });
});
