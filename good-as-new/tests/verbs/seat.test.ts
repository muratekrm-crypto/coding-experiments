/** A hand on the key, on real cars with real rules: when it turns, how long it holds, and what is left when somebody walks off. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { cars } from '../../src/content/cars/index.ts';
import type { Act, Elsewhere, Put } from '../../src/hands/elsewhere.ts';
import { Ask } from '../../src/hands/verbs/feel/ask.ts';
import { CarRules } from '../../src/hands/verbs/rules.ts';
import { Key, Sitting } from '../../src/hands/verbs/seat.ts';
import type { Dash } from '../../src/hands/verbs/seat.ts';
import { STEP, createGame, loadGame, runFor } from '../../src/sim/index.ts';
import type { Command, Game } from '../../src/sim/index.ts';

const CAR = 'car';
/** Seconds a hand takes to get in there. */
const COMES = 0.3;

function arrived(cause: string | null = null, ambient = 18): Game {
  const game = createGame(cars, 5);
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  if (cause !== null) game.dispatch({ type: 'car.break', car: CAR, cause });
  game.dispatch({ type: 'car.world', car: CAR, ambient });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  game.drain();
  return game;
}

/** The rules, somebody at the window, and an arm that says how far it still has to go. */
function sits(game = arrived()) {
  const rules = new CarRules(game, CAR);
  const ask = new Ask(rules);
  ask.recall();
  let act: Act | null = null;
  let since = 0;
  const puts: Put[] = [];
  const arms = { left: { get act() { return act; } } };
  const elsewhere = { arms, start: (one: Act) => { [act, since] = [one, 0]; } } as unknown as Elsewhere;
  const knob = (x: number) => ({ at: new Vector3(x, 0.84, -0.32), axis: new Vector3(0, 0.26, 0.97).normalize() });
  const dash: Dash = { key: knob(-0.6), lights: knob(-0.54), horn: knob(-0.34) };
  const [toots, notches, done] = [[] as Vector3[], [] as string[], { times: 0 }];
  const key = new Key((place) => notches.push(place));
  const sitting = new Sitting(() => elsewhere, ask, {
    dash: () => dash, key: () => key, stand: { at: [-0.9, 1.26, 0.3], to: [-0.4, 0.9, -0.3] },
    toot: (at) => toots.push(at), clicks: () => {}, did: () => { done.times++; },
  });
  let [time, down] = [0, false];
  const frame = (): void => {
    time += STEP;
    since += STEP;
    if (act !== null && !act.step(STEP, { left: Math.max(0, COMES - since), puts: (put) => puts.push(put) })) act = null;
    rules.game.tick(STEP);
    rules.game.drain();
    key.step(STEP, rules.car.live.controls.key);
    key.drawn();
    sitting.step();
    ask.step();
  };
  const step = (seconds: number): void => { for (let i = 0; i < Math.round(seconds / STEP); i++) frame(); };
  return {
    rules, ask, sitting, toots, notches, done, puts, key, step,
    get live() { return rules.car.live; },
    get act() { return act; },
    get time() { return time; },
    /** Seconds until that is so, or a complaint. */
    until(what: string, is: () => boolean, most = 8): number {
      const from = time;
      while (!is() && time - from < most) frame();
      assert.ok(is(), `${what} within ${most} s: ${JSON.stringify(rules.car.live.controls)}, ${rules.car.live.rpm.toFixed(0)} rpm`);
      return time - from;
    },
    press(name: keyof Dash = 'key'): void {
      down = true;
      sitting.press(name, () => down);
    },
    lets(): void { down = false; },
    click(name: keyof Dash = 'key'): void {
      this.press(name);
      step(0.1);
      this.lets();
    },
    /** Straightens up, and takes the hand along. */
    walks(): void { act = null; },
    reload(): void {
      rules.game = loadGame(cars, rules.game.save());
      act = null;
      ask.recall();
      sitting.recall();
    },
    game: () => rules.game,
  };
}

test('a click starts it: the lamps have a breath, the starter turns until it has caught, and the hand goes', () => {
  const s = sits();
  s.click();
  s.step(COMES - 0.15);
  assert.equal(s.live.controls.key, 'off', 'nothing turns before the hand is there');
  s.until('the lamps are lit', () => s.live.controls.key === 'on', 0.5);
  const breath = s.until('it is started', () => s.live.controls.key === 'start', 1);
  assert.ok(breath > 0.25 && breath < 0.6, `after ${breath.toFixed(2)} s`);
  s.until('it has caught', () => s.live.running && s.live.controls.key === 'on', 6);
  s.until('the hand goes', () => s.act === null, 1);
  assert.deepEqual(s.notches, ['on', 'start', 'on']);
  assert.equal(s.live.wheel.wish, 'nothing');
  s.step(20);
  assert.ok(s.live.running, 'it runs on alone');
  assert.ok(s.live.controls.choke < 1 && s.live.controls.choke > 0, `the choke goes in as it gets warm: ${s.live.controls.choke}`);
});

test('a click on an engine that runs turns it off, and the choke is in', () => {
  const s = sits();
  s.click();
  s.until('it runs', () => s.live.running && s.act === null, 8);
  s.click();
  s.until('it is off', () => s.live.controls.key === 'off', 1);
  s.until('it stands', () => s.live.rpm < 1, 4);
  assert.equal(s.live.controls.choke, 0);
  assert.equal(s.done.times, 2);
});

test('a button that is kept down holds the key, however long the engine has been running', () => {
  const s = sits();
  s.press();
  s.until('it has caught', () => s.live.rpm > 700, 8);
  s.step(2);
  assert.equal(s.live.controls.key, 'start', 'nobody lets go for them');
  s.lets();
  s.step(0.1);
  assert.equal(s.live.controls.key, 'on');
  assert.ok(s.live.running);
});

test('it is let go too early, and somebody listens: the next click is one more try, and none is the end of it', () => {
  const s = sits();
  s.press();
  s.until('the starter turns', () => s.live.controls.key === 'start', 2);
  s.step(0.1);
  s.lets();
  s.step(0.3);
  assert.ok(!s.live.running && s.live.controls.key === 'on' && s.act !== null, 'the hand is still on the key');
  s.click();
  s.until('it is tried again', () => s.live.controls.key === 'start', 1);
  s.until('it runs', () => s.live.running, 6);
});

test('on one that will not start it gives up when a driver would, tries no more by itself, and turns it off', () => {
  const dead = (): Game => {
    const game = arrived();
    game.state.cars[CAR]!.parts['coil_lead']!.fitted = false;
    return game;
  };
  const holds = (starts: (game: Game) => void, step: () => void, game: () => Game): number => {
    starts(game());
    const { controls } = game().state.cars[CAR]!.live;
    let held = 0;
    for (let t = 0; t < 9; t += STEP) {
      step();
      if (controls.key === 'start') held += STEP;
      else if (held > 0) break;
    }
    return held;
  };
  const alone = dead();
  runFor(alone.state.cars[CAR]!, cars);
  const drivers = holds((game) => game.dispatch({ type: 'car.wish', car: CAR, by: 'owner', wish: 'start' } as Command), () => alone.tick(STEP), () => alone);
  const s = sits(dead());
  const hands = holds(() => s.click(), () => s.step(STEP), s.game);
  assert.ok(Math.abs(hands - drivers) < 0.1, `${hands.toFixed(2)} s, and a driver ${drivers.toFixed(2)}`);
  s.until('the hand has gone', () => s.act === null, 3);
  assert.equal(s.live.controls.key, 'off');
  s.step(3);
  assert.equal(s.live.controls.key, 'off');
});

test('a click while the starter turns is enough of it', () => {
  const s = sits();
  s.click();
  s.until('the starter turns', () => s.live.controls.key === 'start', 2);
  s.click();
  assert.equal(s.live.controls.key, 'on');
});

test('whoever walks off while the hand is on its way has turned nothing, and later it springs back', () => {
  const s = sits();
  s.press();
  s.step(0.1);
  s.walks();
  s.step(2);
  assert.equal(s.live.controls.key, 'off');
  s.lets();
  for (const kept of [true, false]) {
    s.press();
    if (!kept) s.lets();
    s.until('the starter turns', () => s.live.controls.key === 'start', 2);
    s.walks();
    s.step(0.1);
    assert.equal(s.live.controls.key, 'on', kept ? 'held' : 'clicked');
    assert.equal(s.live.wheel.wish, 'nothing');
    if (s.live.running) s.click();
    s.step(0.2);
  }
});

test('a save finds nobody at the key, whenever it was made', () => {
  for (const [what, seconds] of [['on its way', 0.1], ['the lamps lit', COMES + 0.25], ['the starter turns', COMES + 0.75]] as const) {
    for (const kept of [true, false]) {
      const s = sits();
      s.press();
      if (!kept) s.lets();
      s.step(seconds);
      s.reload();
      s.lets();
      s.step(1.5);
      assert.notEqual(s.live.controls.key, 'start', what);
      assert.equal(s.live.wheel.wish, 'nothing', what);
      assert.equal(s.act, null);
      s.click();
      s.until(`${what}: it can be started`, () => s.live.running, 9);
    }
  }
});

test('the horn sounds and the lights go when the hand is there, and an idling engine idles on', () => {
  const s = sits();
  s.rules.game.dispatch({ type: 'car.wish', car: CAR, by: 'owner', wish: 'idle', aim: 850 });
  s.step(4);
  for (const name of ['horn', 'lights'] as const) {
    s.click(name);
    assert.ok(s.toots.length === (name === 'horn' ? 0 : 1) && !s.live.controls.lights, 'not at the click');
    s.step(0.6);
  }
  assert.equal(s.toots.length, 1);
  assert.equal(s.live.controls.lights, true);
  assert.equal(s.live.wheel.wish, 'idle');
});

test('what hangs from a key swings when it turns, and comes to rest', () => {
  const key = new Key();
  const steps = (seconds: number, place: 'off' | 'on' | 'start'): number => {
    let most = 0;
    for (let t = 0; t < seconds; t += STEP) {
      key.step(STEP, place);
      key.drawn();
      most = Math.max(most, Math.abs(key.swing));
    }
    return most;
  };
  steps(0.1, 'off');
  assert.equal(key.swing, 0);
  const much = steps(1, 'on');
  assert.ok(much > 0.08 && much < 0.9, `${much.toFixed(2)} radians`);
  assert.ok(Math.abs(key.share - 54 / 95) < 0.01);
  steps(6, 'on');
  assert.ok(Math.abs(key.swing) < 0.01);
});
