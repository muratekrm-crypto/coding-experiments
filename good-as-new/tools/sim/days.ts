/**
 * Plays twenty days.
 *
 *   node tools/sim/days.ts table [seeds] [mechanics]     one line for each week, the mean of some seeds
 *   node tools/sim/days.ts diary <mechanic> <seed>       one life, told as a story
 *
 * Mechanics: honest, crooked, careless, patching. Seeds and mechanics are lists with commas. A life takes a few seconds.
 */
import { HABITS } from '../../tests/day/habits.ts';
import type { HabitName } from '../../tests/day/habits.ts';
import { play } from '../../tests/day/play.ts';
import { weeks } from '../../tests/day/weeks.ts';
import { Diary } from './diary.ts';
import { table } from './print.ts';

const [what, ...more] = process.argv.slice(2);

const habitOf = (name: string): (typeof HABITS)[HabitName] => {
  const habit = HABITS[name as HabitName];
  if (habit === undefined) throw new Error(`Nobody works like '${name}' here. There are: ${Object.keys(HABITS).join(', ')}`);
  return habit;
};

const PRINT: Record<string, () => void> = {
  table() {
    const seeds = (more[0] ?? '1,2,3').split(',').map(Number);
    const names = more[1]?.split(',') ?? Object.keys(HABITS);
    const rows = names.flatMap((name) => {
      const lives = seeds.map((seed) => weeks(play(habitOf(name), seed)));
      const mean = (of: (one: (typeof lives)[number]) => number): string => (lives.reduce((sum, one) => sum + of(one), 0) / lives.length).toFixed(0);
      return [0, 1, 2, 3].map((week) => [
        week === 0 ? name : '', String(week + 1), ...(['visits', 'back', 'hook', 'across', 'took', 'gave', 'tin'] as const).map((key) => mean((one) => one[week]![key])),
      ]);
    });
    console.log(table(['', 'week', 'visits', 'came back', 'on the hook', 'went across', 'took', 'gave', 'in the tin'], rows));
  },

  diary() {
    const [name = 'honest', seed = '1'] = more;
    const diary = new Diary();
    play(habitOf(name), Number(seed), { tell: (event, game) => diary.hear(event, game) });
    console.log(diary.lines.join('\n').trim());
  },
};

const print = PRINT[what ?? 'table'];
if (print === undefined) throw new Error(`What is '${what}'? There are: ${Object.keys(PRINT).join(', ')}`);
print();
