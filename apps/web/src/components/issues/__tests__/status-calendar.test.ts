import { describe, expect, it } from 'vitest';
import {
  issuesByDate,
  monthGrid,
  shiftAnchor,
  startOfWeek,
  stepDate,
  visibleRange,
  weekRow,
  weekStartFor,
} from '../calendar/calendar-model';
import { buildStatusChoices, choiceValueOf, resolveStatusChoice } from '../pickers/status-choices';
import { makeIssue, makeState, STATES, STATES_B, TEAM_A, TEAM_B } from './fixtures';

describe('status choices across teams', () => {
  const byTeam = new Map([
    [TEAM_A.id, STATES],
    [TEAM_B.id, STATES_B],
  ]);

  it('uses state ids for a single team', () => {
    const choices = buildStatusChoices(byTeam, [TEAM_A.id]);
    expect(choices.map((c) => c.value)).toEqual(STATES.map((s) => s.id));
    expect(resolveStatusChoice(STATES[2]!.id, STATES)).toBe(STATES[2]);
  });

  it('offers unique names across teams and resolves by name, then by type', () => {
    const choices = buildStatusChoices(byTeam, [TEAM_A.id, TEAM_B.id]);
    expect(choices.map((c) => c.name)).toEqual([
      'Backlog',
      'To do',
      'Todo',
      'Doing',
      'In Progress',
      'Done',
      'Canceled',
    ]);
    const doing = choices.find((c) => c.name === 'Doing')!;
    expect(resolveStatusChoice(doing.value, STATES_B)?.name).toBe('Doing');
    // Team A has no "Doing": falls back to its first "started" state.
    expect(resolveStatusChoice(doing.value, STATES)?.name).toBe('In Progress');
    // Team B has no canceled state at all.
    const canceled = choices.find((c) => c.name === 'Canceled')!;
    expect(resolveStatusChoice(canceled.value, STATES_B)).toBeNull();
    expect(choiceValueOf(STATES_B[2]!, true)).toBe(doing.value);
    expect(choiceValueOf(STATES_B[2]!, false)).toBe(STATES_B[2]!.id);
  });

  it('matches names case-insensitively and prefers the lowest position', () => {
    const states = [
      makeState(301, 'started', 'Review', 2),
      makeState(302, 'started', 'Building', 1),
    ];
    expect(resolveStatusChoice('started::review', states)?.name).toBe('Review');
    expect(resolveStatusChoice('started::nope', states)?.name).toBe('Building');
  });
});

describe('calendar date math (calendar dates, never shifted by timezone)', () => {
  it('derives the first day of the week from the locale', () => {
    expect(weekStartFor('en')).toBe(0);
    expect(weekStartFor('tr')).toBe(1);
  });

  it('builds month grids of whole weeks covering the month', () => {
    const feb = monthGrid('2026-02-14', 0); // Feb 2026 starts on a Sunday, 28 days
    expect(feb).toHaveLength(4);
    expect(feb[0]![0]).toBe('2026-02-01');
    expect(feb[3]![6]).toBe('2026-02-28');
    const oct = monthGrid('2026-10-04', 1);
    expect(oct[0]![0]).toBe('2026-09-28');
    expect(oct.at(-1)!.at(-1)! >= '2026-10-31').toBe(true);
    for (const week of oct) expect(week).toHaveLength(7);
    expect(visibleRange('month', '2026-10-04', 1)).toEqual({
      from: '2026-09-28',
      to: '2026-11-01',
    });
  });

  it('handles leap years and year boundaries', () => {
    expect(monthGrid('2028-02-10', 1).flat()).toContain('2028-02-29');
    expect(weekRow('2026-12-31', 1)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(shiftAnchor('month', '2026-01-31', -1)).toBe('2025-12-01');
    expect(shiftAnchor('week', '2026-12-30', 1)).toBe('2027-01-06');
  });

  it('navigates the grid with arrow keys, Home/End and PageUp/PageDown', () => {
    expect(stepDate('2026-03-01', 'ArrowLeft', 1)).toBe('2026-02-28');
    expect(stepDate('2026-03-01', 'ArrowDown', 1)).toBe('2026-03-08');
    expect(stepDate('2026-03-04', 'Home', 1)).toBe('2026-03-02');
    expect(stepDate('2026-03-04', 'End', 0)).toBe('2026-03-07');
    expect(stepDate('2026-03-31', 'PageUp', 1)).toBe('2026-02-28');
    expect(startOfWeek('2026-03-01', 1)).toBe('2026-02-23');
  });

  it('groups issues by due date, most urgent first', () => {
    const a = makeIssue({ n: 1, dueDate: '2026-03-01', priority: 0 });
    const b = makeIssue({ n: 2, dueDate: '2026-03-01', priority: 2 });
    const c = makeIssue({ n: 3, dueDate: null });
    const map = issuesByDate([a, b, c]);
    expect(map.get('2026-03-01')!.map((i) => i.number)).toEqual([2, 1]);
    expect([...map.keys()]).toEqual(['2026-03-01']);
  });
});
