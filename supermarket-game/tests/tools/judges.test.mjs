/** The parts of the tools that decide: each is quiet when all is well, and says what is wrong when it is not. */
import { describe, expect, it } from 'vitest';
import { failedTests, fitting, stepsOf } from '../../tools/lib/accept.mjs';
import { firstDifference, silentActions } from '../../tools/lib/film.mjs';
import { growthOf } from '../../tools/lib/growth.mjs';

describe('a day in the page', () => {
  const actions = { 'carton.open': ['carton.opened'], 'price.rule': ['prices.ruled'], 'player.sit': [] };

  it('is content if every action is heard, or quiet for a reason', () => {
    expect(silentActions(actions, ['carton.opened'], ['prices.ruled'])).toEqual([]);
  });
  it('names an action that nobody hears', () => {
    expect(silentActions(actions, [], ['prices.ruled'])).toEqual(['carton.open makes no sound (carton.opened)']);
  });
  it('says where two worlds part', () => {
    expect(firstDifference({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBeNull();
    expect(firstDifference({ a: [1, { b: 2 }] }, { a: [1, { b: 3 }] })).toBe('a.1.b is 2, not 3');
    expect(firstDifference({ x: 1 }, { x: 1, y: 2 })).toBe('y is undefined, not 2');
  });
  it('is strict about the last digit', () => {
    expect(firstDifference({ x: 0.3 }, { x: 0.1 + 0.2 })).toBe('x is 0.3, not 0.30000000000000004');
  });
});

describe('growth', () => {
  const before = { geometries: 80, textures: 40, textureMB: 120, programs: 30, nodes: 200, listeners: 40, heapMB: 90 };
  it('is none if the counts are the old ones', () => {
    expect(growthOf(before, { ...before, heapMB: 95, geometries: 78 })).toEqual([]);
  });
  it('names what was left behind', () => {
    expect(growthOf(before, { ...before, geometries: 81, heapMB: 140 })).toEqual([
      'geometries grow while one plays: 80 before, 81 after, with the same shop loaded', 'heapMB grow while one plays: 90 before, 140 after, with the same shop loaded',
    ]);
  });
});

describe('accepting', () => {
  const steps = stepsOf('npm run types && npm run lint && npm test', '/tmp/t.json');
  it('takes the check apart and keeps its order', () => {
    expect(steps.slice(0, 3).map(({ name }) => name)).toEqual(['types', 'lint', 'tests']);
  });
  it('runs what fits the changed files', () => {
    const names = (changed) => fitting(steps, changed).map(({ name }) => name);
    expect(names(['docs/plan.md'])).toEqual(['types', 'lint', 'tests', 'publish']);
    expect(names(['src/sim/kernel.ts'])).toEqual(['types', 'lint', 'tests', 'publish', 'day', 'week2', 'bots']);
    expect(names(['src/shared/exact.ts'])).toEqual(['types', 'lint', 'tests', 'publish', 'day', 'week2', 'bots']);
    expect(names(['src/render/view.ts'])).toEqual(['types', 'lint', 'tests', 'publish', 'render', 'goods']);
    expect(names(null)).toHaveLength(steps.length);
  });
  it('reads names out of a report, also of a file that does not load', () => {
    const report = { testResults: [
      { name: '/game/tests/a.test.ts', status: 'passed', assertionResults: [{ status: 'passed', fullName: 'a' }] },
      { name: '/game/tests/b.test.ts', status: 'failed', assertionResults: [{ status: 'failed', fullName: 'b does', failureMessages: ['Error: 1\n  at'] }] },
      { name: '/game/tests/c.test.ts', status: 'failed', assertionResults: [], message: 'No such file' },
    ] };
    expect(failedTests(report, '/game')).toEqual({ files: ['tests/b.test.ts', 'tests/c.test.ts'], names: ['tests/b.test.ts: b does: Error: 1', 'tests/c.test.ts: No such file'] });
    expect(failedTests(null, '/game').names).toEqual([]);
  });
});
