/** Between two cars and between two days: nobody waits, nobody gets stuck, and in the end the plan is over. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slice } from '../../src/content/days.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame, loadGame } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { stand } from './stand.ts';

const content = { ...demirkuyu, plan: slice };

function live(game: Game) {
  const here = stand(() => game);
  const waits = (seconds: number): string[] => {
    const heard: string[] = [];
    for (let t = 0; t < seconds; t += 0.1) {
      game.tick(0.1);
      const events = game.drain();
      heard.push(...events.map(({ type }) => type));
      here.waits(0.1, events);
    }
    return heard;
  };
  return { game, here, waits };
}
type Life = ReturnType<typeof live>;

/** Everybody who has come today goes without a word. */
const sendsOff = ({ game }: Life): void => {
  for (const { stage, id } of game.state.days.callers) if (stage === 'door' || stage === 'stool') game.dispatch({ type: 'day.later', visit: id });
};
const morning = (): Life => {
  const life = live(createGame(content, 1));
  life.game.dispatch({ type: 'day.begin' });
  life.waits(0.2);
  return life;
};

test('whoever pulls at the chain while somebody is expected finds them in the gate', () => {
  const { game, here, waits } = morning();
  game.dispatch({ type: 'day.greet', visit: game.state.days.callers[0]!.id });
  here.chain.pull(-0.3);
  assert.ok(!waits(0.3).includes('day.arrives'), 'nobody comes as long as somebody stands beside his car');
  here.chain.pull(0.3);
  // He has gone home and left it here.
  Object.assign(game.state.jobs[0]!, { near: [], stayed: false });
  assert.ok(!waits(0.3).includes('day.arrives'));
  assert.ok(game.state.clock.minute < 600);
  here.chain.pull(-0.3);
  assert.ok(waits(0.3).includes('day.arrives'));
  assert.ok(game.state.clock.minute > 660, 'it is noon');
});

const evening = (): Life => {
  const life = morning();
  sendsOff(life);
  life.game.dispatch({ type: 'day.rest' });
  life.waits(0.1);
  sendsOff(life);
  life.game.dispatch({ type: 'day.end' });
  life.waits(0.2);
  return life;
};

test('the shutter comes down by itself, and the weeks are leaves', () => {
  const { game, here, waits } = evening();
  assert.equal(here.chain.goal, 0);
  assert.equal(game.state.days.stage, 'gap');
  assert.equal(here.desk.top, null, 'first it is dark for a while');
  waits(6);
  for (let day = 1; day <= 7; day++) {
    assert.equal((here.desk.lies[0]!.options as { today: { day: number } }).today.day, day);
    here.desk.top!.answers(true);
    waits(0.6);
  }
  assert.equal(here.desk.top, null, 'and then it is morning');
  assert.equal(here.desk.hangs, 7, 'what one has torn off last leaves today');
  waits(3);
  assert.equal(here.desk.hangs, null, 'and then the calendar is on its nail again');
  assert.equal(game.state.days.stage, 'shut');
  assert.equal(game.state.clock.day, 8);
});

test('whoever does nothing lives through the weeks all the same', () => {
  const { game, here, waits } = evening();
  waits(90);
  assert.equal(game.state.days.stage, 'shut');
  assert.equal(here.desk.top, null);
  assert.equal(here.desk.hangs, null);
});

test('and whoever puts the calendar away, or closes the page over it', () => {
  const { game, here, waits } = evening();
  waits(6);
  here.desk.top!.answers(null);
  const again = live(loadGame(content, game.save()));
  again.here.chain.pull(-1);
  again.here.visit.stand(JSON.parse(JSON.stringify(here.visit.keep())));
  assert.equal(again.game.state.days.stage, 'gap');
  again.waits(90);
  assert.equal(again.game.state.days.stage, 'shut');
  waits(90);
  assert.equal(game.state.days.stage, 'shut');
});

test('on the second Monday it is over', () => {
  const life = evening();
  const { game, here, waits } = life;
  waits(90);
  game.dispatch({ type: 'day.begin' });
  waits(0.2);
  assert.equal(here.chain.goal, 1, 'whoever has begun it has begun it');
  for (let i = 0; i < 9 && !game.state.days.quiet; i++) {
    sendsOff(life);
    if (game.state.days.callers.some(({ stage }) => stage === 'expected')) here.chain.goal = 1;
    waits(0.2);
    here.chain.pull(-0.3);
    waits(0.4);
  }
  assert.equal(game.state.days.quiet, true, 'everybody has been here');
  assert.equal(here.visit.evening.over, false);
  game.dispatch({ type: 'day.end' });
  waits(5);
  assert.equal(here.visit.evening.over, false, 'somebody outside still has something to say');
  here.visit.evening.curtain();
  waits(0.2);
  assert.equal(here.visit.evening.over, true);
});

test('and it ends as well if nobody outside says a word', () => {
  const { game, here, waits } = evening();
  game.state.days.stage = 'over';
  waits(40);
  assert.equal(here.visit.evening.over, true);
});

test('the tin tells what was in it before', () => {
  const { game, here, waits } = morning();
  const opens = (): unknown => {
    here.visit.evening.tin();
    const [{ options } = assert.fail('nothing lies there')] = here.desk.lies;
    here.desk.top!.answers(null);
    waits(0.1);
    return options;
  };
  assert.deepEqual(opens(), { money: 60 });
  game.dispatch({ type: 'money.move', amount: 30, what: 'gift' });
  assert.deepEqual(opens(), { money: 90, before: 60 });
});

test('a shutter doesn\'t stay down before somebody who has said that they come past, and the pull after that is the last one', () => {
  const { game, here, waits } = morning();
  const [caller] = game.state.days.callers;
  game.state.days.convoy = { who: caller!.who, car: caller!.car, job: null, at: 18 * 60, past: null };
  here.chain.pull(-0.3);
  waits(0.3);
  assert.ok(here.chain.goal < 1, 'one may pull at it');
  here.chain.pull(-0.5);
  waits(0.3);
  assert.equal(here.chain.goal, 1, 'but not all the way');
  here.chain.pull(-0.5);
  game.dispatch({ type: 'day.convoy' });
  waits(0.3);
  assert.equal(here.chain.goal, 1, 'and when they come one sees them');
  here.chain.pull(-1);
  waits(0.3);
  assert.equal(here.chain.goal, 1, 'all of them');
  waits(45);
  here.chain.pull(-1);
  waits(0.5);
  assert.equal(here.chain.goal, 0);
});
