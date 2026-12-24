/** What decides about the world is computed the same way by every engine: here its sources are read. */
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>(['../../src/{sim,shared,data}/**/*.ts', '../../src/game/move/*.ts', '../../src/test/{presets,fullshop}.ts', '../../tools/bots/**/*.{ts,mjs}'], { query: '?raw', import: 'default', eager: true });

/** The parts of Math for which the standard allows only one result. */
const SAME = new Set(['PI', 'E', 'LN2', 'LN10', 'LOG2E', 'LOG10E', 'SQRT2', 'SQRT1_2', 'abs', 'ceil', 'clz32', 'floor', 'fround', 'imul', 'max', 'min', 'round', 'sign', 'sqrt', 'trunc']);
/** Where the name in exact.ts is another one. */
const INSTEAD: Record<string, string> = {
  hypot: 'exact.length(x, z) or exact.length3(x, y, z)', tan: 'exact.sin and exact.cos', atan: 'exact.atan2(y, 1)', random: 'a stream from src/shared/rng.ts',
};
const KNOWN = new Set(['sin', 'cos', 'atan2', 'exp', 'log', 'log2', 'pow']);

/** Comments go, and lines stay where they are. */
const withoutComments = (text: string) => text.replaceAll(/\/\*[\s\S]*?\*\//g, (comment) => comment.replaceAll(/[^\n]/g, ' ')).replaceAll(/(?<!:)\/\/.*/g, '');

/** One sentence for each place that another engine may compute in another way. */
function complaints(name: string, text: string): string[] {
  return withoutComments(text).split('\n').flatMap((line, i) => {
    const at = `${name}:${i + 1}`;
    const calls = [...line.matchAll(/\bMath\.(\w+)/g)].map(([, called = '']) => called).filter((called) => !SAME.has(called));
    return [
      ...calls.map((called) => {
        const instead = INSTEAD[called] ?? (KNOWN.has(called) ? `exact.${called}` : null);
        const from = called === 'random' ? '' : ' from src/shared/exact.ts';
        return `${at}: Math.${called} is not the same in every engine. ${instead ? `Use ${instead}${from}` : 'Add it to src/shared/exact.ts, and use that'}.`;
      }),
      ...(/\*\*/.test(line) ? [`${at}: ** is not the same in every engine. Use exact.square(x) or exact.pow(base, power) from src/shared/exact.ts.`] : []),
      ...(/\bMath\b(?!\.)/.test(line) ? [`${at}: Write out what you use of Math, as in Math.floor(x), so that this test can read it.`] : []),
      ...(/\btoLocale\w+|\blocaleCompare\b|\bIntl\b/.test(line) && !name.endsWith('.mjs') ? [`${at}: Languages are not the same in every engine. Compare with < and >, and write numbers with src/shared.`] : []),
    ];
  });
}

describe('the sources of the simulation, of what is shared, of the data and of the bots with their feet', () => {
  it('are all read', () => {
    const names = Object.keys(sources);
    for (const some of ['src/sim/kernel.ts', 'src/sim/nav/legs.ts', 'src/shared/exact.ts', 'src/data/minds.ts', 'src/game/move/walk.ts', 'src/test/presets.ts', 'tools/bots/body.ts']) expect(names.some((name) => name.endsWith(some)), some).toBe(true);
  });

  it('use nothing that engines compute in different ways', () => {
    expect(Object.entries(sources).flatMap(([name, text]) => complaints(name.replace('../../', ''), text))).toEqual([]);
  });
});

describe('who uses the wrong thing', () => {
  it.each([
    ['const far = Math.hypot(dx, dz);', 'a.ts:1: Math.hypot is not the same in every engine. Use exact.length(x, z) or exact.length3(x, y, z) from src/shared/exact.ts.'],
    ['Math.sin(x)', 'a.ts:1: Math.sin is not the same in every engine. Use exact.sin from src/shared/exact.ts.'],
    ['TURNS.map(Math.cos)', 'a.ts:1: Math.cos is not the same in every engine. Use exact.cos from src/shared/exact.ts.'],
    ['Math.cbrt(x)', 'a.ts:1: Math.cbrt is not the same in every engine. Add it to src/shared/exact.ts, and use that.'],
    ['Math.random()', 'a.ts:1: Math.random is not the same in every engine. Use a stream from src/shared/rng.ts.'],
    ['\nreturn x ** 2;', 'a.ts:2: ** is not the same in every engine. Use exact.square(x) or exact.pow(base, power) from src/shared/exact.ts.'],
    ['const { sin } = Math;', 'a.ts:1: Write out what you use of Math, as in Math.floor(x), so that this test can read it.'],
    ['a.localeCompare(b)', 'a.ts:1: Languages are not the same in every engine. Compare with < and >, and write numbers with src/shared.'],
  ])('%s: is told what to use', (text, sentence) => {
    expect(complaints('a.ts', text)).toEqual([sentence]);
  });

  it('may use the rest, and may write about it', () => {
    expect(complaints('a.ts', '/** Not Math.sin,\n * not x ** 2. */\nMath.floor(x) + Math.PI; // nor Math.cos\nMath.sqrt(2)')).toEqual([]);
  });
});
