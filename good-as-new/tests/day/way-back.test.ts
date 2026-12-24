/** Check 4: a week of lies, a flood in the tin, and then one decent week. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comes, regard, trust } from '../../src/sim/people/opinion.ts';
import type { Game } from '../../src/sim/index.ts';
import { HABITS } from './habits.ts';
import { play } from './play.ts';
import type { Habit } from './play.ts';

interface Street {
  /** What they think of you, all of them together. */
  regard: number;
  /** How many would still come to you. */
  come: number;
}

function streetOf({ state, content }: Game): Street {
  const all = Object.keys(content.people!).filter((id) => state.people[id] !== undefined);
  return { regard: all.reduce((sum, id) => sum + regard(trust(state, content, id)), 0) / all.length, come: all.filter((id) => comes(state, content, id)).length };
}

/**
 * Whoever wants to go back says so. Good work alone brings nobody back in a week: what was taped before goes on
 * coming out, and one lie found costs somebody more trust than five good repairs bring.
 */
const decent: Habit = { ...HABITS.honest, ownsUp: true };

/** Five days of tape and big bills. On the sixth morning the tin is empty, and somebody has thought about it. Or hasn't. */
function afterTheFlood(seed: number, then: Habit) {
  const habit: Habit = { ...HABITS.crooked };
  const mornings: Street[] = [];
  const visits: number[] = [];
  const { own, tin } = play(habit, seed, {
    until: 10,
    tell(event, game) {
      if (event.type === 'day.arrives') visits[visits.length - 1]!++;
      if (event.type !== 'day.began') return;
      visits.push(0);
      mornings.push(streetOf(game));
      if (event.number !== 6) return;
      Object.assign(habit, then);
      game.dispatch({ type: 'money.move', amount: -game.state.money, what: 'part' });
    },
  });
  return { own, tin: tin.slice(5), visits: visits.slice(5), before: mornings[5]!, inspection: mornings[9]!, after: streetOf(own.game) };
}

// The hardest of ten lives tried: in none of the others the street thinks so little of you after five days.
test('one decent week leads back', () => {
  const seed = 6;
  const { own, tin, visits, before, inspection, after } = afterTheFlood(seed, decent);
  assert.ok(before.regard < 0.45 && before.come <= 16, 'the street still trusts you');
  assert.ok(visits.every((n) => n >= 1), `${visits}`);
  // A belt costs thirty. Two days without are allowed.
  assert.ok(tin.filter((left) => left < 30).length <= 2, `${tin}`);
  assert.deepEqual(own.game.state.days.rent, { today: 0, owed: [], oil: 0 }, 'the rent isn’t paid');
  // Four days, and more of them would come. What they think takes longer: a repair has to hold for eight days
  // before anybody is glad of it, and until then the inspector finds what nobody has owned up to.
  assert.ok(inspection.come > before.come && after.regard > before.regard, [before, inspection, after].map((one) => JSON.stringify(one)).join(', '));
  // What it is worth shows beside the same week with more tape.
  const taped = afterTheFlood(seed, HABITS.crooked).after;
  assert.ok(after.regard > taped.regard + 0.05 && after.come > taped.come, `${JSON.stringify(after)}, and with more tape ${JSON.stringify(taped)}`);
});
