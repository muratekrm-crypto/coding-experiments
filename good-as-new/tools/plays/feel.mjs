/**
 * What the hands find out, as pictures: every act of tests/verbs/feel/acts.ts, once on the car with the
 * trouble and once on the car it is taken for, four pictures each: on one sheet, or one by one where the hand
 * pulls. The sounds of the same acts come out of tools/hands/splits.ts. A picture takes up to a minute on a
 * machine without a graphics card.
 *   node tools/play.mjs tools/plays/feel.mjs --out shots/feel
 *   node tools/play.mjs tools/plays/feel.mjs --query only=belt,fan          those with the word in them
 *   node tools/play.mjs tools/plays/feel.mjs --query only=belt\&blind       called a and b, for somebody who shall guess. The output says at its end which is which
 */
import { ACTS } from '../../tests/verbs/feel/acts.ts';

// A window as large as somebody's, because a bolt is taken from so many pixels away, but drawn at half the grain.
export const options = { page: 'bench/feel.html', size: '1280x720', scale: '0.5' };
const PICTURES = 4;

export default async ({ gan, moveTo, press, release, step, state, shot, strip, expect, log, options: { query = '' } }) => {
  const asked = new URLSearchParams(query);
  const only = asked.get('only')?.split(',') ?? null;
  const solution = [];
  const tap = async (what) => {
    await moveTo(what, 0.3);
    await press('left');
    await step(1 / 60);
    await release('left');
    await step(0.7);
  };
  for (const [i, one] of ACTS.entries()) {
    const { act, cause, double, dock = 'bay_front', warm = 0, stopped, rev, off, loose, tool, place, hold, pull, back } = one;
    if (only !== null && !only.some((word) => act.includes(word))) continue;
    // Which is which has to be found out from the picture alone, so it mustn't always be the first.
    const pair = i % 3 === 1 ? [double, cause] : [cause, double];
    for (const [k, trouble] of pair.entries()) {
      const car = new URLSearchParams({ cause: trouble, warm: String(warm) });
      if (warm > 0 && !stopped) car.set('run', '1');
      if (rev !== undefined) car.set('rev', String(rev));
      if (off !== undefined) car.set('off', off);
      if (loose !== undefined) car.set('loose', loose);
      await gan('send', { go: dock, car: String(car) });
      await step(2);
      if (tool !== undefined) await tap(tool);
      await moveTo(place, 0.4);
      // One looks where one points, and a thin pipe is no longer quite there then.
      await step(0.3);
      await moveTo(place, 0.1);
      const { x, y } = await gan('hit', place);
      await press('left');
      const name = `${act.replace(/[^a-z]+/g, '-')}.${asked.has('blind') ? 'ab'[k] : trouble}`;
      if (pull === undefined) await strip(name, PICTURES, hold / (PICTURES - 1));
      else {
        // One sees it in the pull and in what comes after, not in a hand that has long arrived.
        const [right, down, seconds, stays] = pull;
        await step(hold);
        for (let i = 0; i < PICTURES; i++) {
          const share = Math.min(1, (i + 1) / 2);
          if (i < 2) await moveTo([x + right * share, y + down * share], seconds / 2);
          else if (back && i === 2) await moveTo([x - right, y - down], stays / 2);
          else await step(stays / (PICTURES - 2));
          await shot(`${name}-${i}`);
        }
      }
      const { notes, rpm } = await state();
      await release('left');
      await step(0.8);
      if (tool !== undefined) await tap(tool);
      const { tool: left } = await state();
      expect(left === null, `${act}: the hand is empty again`);
      log(name, Math.round(rpm), notes.slice(-3).map(({ what, on }) => `${what} ${on}`).join('; '));
      solution.push(`${name}: ${trouble}`);
    }
  }
  if (asked.has('blind')) log(`Not for whoever guesses:\n${solution.join('\n')}`);
};
