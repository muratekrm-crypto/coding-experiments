/** One afternoon and one evening with a bride, by people who look behind a car and people who don't. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Look } from '../../src/sim/day/types.ts';
import { Stage } from '../../tools/story/stage.ts';
import { wedding } from './cars.ts';
import { Watch } from './watch.ts';

const PULLS = 'pull the chain';

interface Seen {
  stage: Stage;
  /** Everything there was to see and hear since she came, in order: acts by name, and `who: words`. */
  told: string[];
}

/** From the noise at the corner to the last pull at the chain. */
function plays(seed: number, look: Look, lines: readonly string[]): Seen {
  const watch = new Watch();
  const stage = watch.on(new Stage(seed, undefined, wedding(look)));
  stage.begin();
  for (let i = 0; stage.game.state.days.number < 2; i++) stage.do(i < 3 || i % 2 === 0 ? PULLS : 'wait');
  for (const line of lines) stage.do(line);
  const { state } = stage.game;
  // Whoever has nothing more to do waits for her, for them and for him.
  for (let i = 0; i < 40 && state.days.convoy?.past == null; i++) stage.do('wait');
  for (let i = 0; i < 5; i++) stage.do('wait');
  for (let i = 0; i < 4 && !stage.over; i++) stage.do(PULLS);
  assert.ok(stage.over, 'the shutter never came down');
  assert.deepEqual([...watch.wrong], []);
  return { stage, told: stage.log.flatMap(({ beat }) => (beat.type === 'act' ? [beat.does] : beat.type === 'line' ? [`${beat.who}: ${beat.bubbles.join(' ')}`] : [])) };
}

const has = ({ told }: Seen, ...all: readonly string[]) => { for (const one of all) assert.ok(told.includes(one), `nobody has seen ${one}`); };
const hasNot = ({ told }: Seen, ...all: readonly string[]) => { for (const one of all) assert.ok(!told.includes(one), `somebody has seen ${one}`); };
/** One after the other, whatever there was in between. */
function inOrder(seen: Seen, ...all: readonly string[]): void {
  has(seen, ...all);
  assert.deepEqual([...all].sort((a, b) => seen.told.indexOf(a) - seen.told.indexOf(b)), all);
}
const past = ({ stage }: Seen) => stage.game.state.days.convoy?.past ?? null;

/** Nobody but you and her says what hangs there, and nobody says what drips. */
function nobodyTells({ told }: Seen): void {
  const said = told.filter((one) => /^(sabri|seref|father|cengiz|hayri): /.test(one));
  for (const one of said) assert.doesNotMatch(one, /\b(tins?|strings?|cousins?|behind|hose|water|boil\w*)\b/i);
}

const TINS = ['look behind the car', 'show her the tins'];
const TAPE = ['look at the bottom hose', 'the bottom hose needs mending, 20 lira', 'wrap tape round the bottom hose', 'fill up the coolant'];

describe('a bride in number fourteen', () => {
  for (const [name, seed, look, lines] of [['the tins first', 5, 'rain', [...TINS, ...TAPE]], ['the hose first', 6, 'sun', [...TAPE, ...TINS]]] as const) {
    it(`honest, ${name}: she laughs, the tape holds, and there are flowers`, () => {
      const seen = plays(seed, look, [...lines, "it'll hold"]);
      nobodyTells(seen);
      assert.equal(past(seen)?.how, 'runs');
      has(seen, 'father.laughs', 'street.convoy', 'father.waves', 'bride: TANGIR-TUNGUR-TANGIR!');
      inOrder(seen, 'sabri.to the wall', 'bride.off', 'street.hooting', 'bride.throws', 'sabri.picks up', 'sabri.no vase', 'sabri.lays flowers', 'sabri.gives key');
      hasNot(seen, 'bride.pushes', 'sabri.hangs key', 'sabri.left over');
    });
  }

  it('crooked: a silencer, six pinholes, a black hand on a boot lid, and a key on a nail', () => {
    const seen = plays(8, 'rain', ['look at the silencer', 'the silencer needs replacing, 100 lira', 'clap on theirs', 'clean plug 1', 'good as new']);
    nobodyTells(seen);
    assert.deepEqual([past(seen)?.how, past(seen)?.tins, past(seen)?.warned], ['steams', true, false]);
    inOrder(seen, 'sabri.to the wall', 'sabri.left over', 'bride.stamped', 'bride.six holes', 'bride.off', 'bride.pushes, stamped', 'bride.looks over', 'sabri.pushes too', 'sabri.hangs key');
    hasNot(seen, 'father.laughs', 'bride.throws', 'sabri.lays flowers', 'sabri.gives key', 'street.flowers');
    // And nobody says a word about it.
    assert.deepEqual(seen.told.slice(seen.told.indexOf('bride.six holes') + 1).filter((one) => /^sabri: /.test(one) && /new|sold|money|silenc|paid/i.test(one)), []);
  });

  it('careless: nothing wrong with it, and nobody has looked behind it', () => {
    const seen = plays(3, 'sun', ["there's nothing wrong with it", 'no charge']);
    nobodyTells(seen);
    assert.deepEqual([past(seen)?.how, past(seen)?.tins], ['steams', true]);
    has(seen, 'street.takes tins', 'bride.pushes', 'father.wheel');
    hasNot(seen, 'father.laughs', 'sabri.laughs', 'bride.throws');
  });

  it('silent: at four she goes by herself, and they all come past all the same', () => {
    const seen = plays(9, 'rain', []);
    nobodyTells(seen);
    inOrder(seen, 'bride.four', "bride: Four o'clock to the town hall is leaving now. Is. Leaving. Now.", 'bride.off', 'street.hooting', 'bride.pushes', 'sabri.hangs key');
  });

  it('whoever had said that something was coming is laughed at from a boot lid, and finds flowers in front of the shutter', () => {
    const seen = plays(5, 'rain', [...TINS, "there's nothing wrong with it", 'something else is coming, the bottom hose']);
    nobodyTells(seen);
    assert.deepEqual([past(seen)?.how, past(seen)?.bouquet], ['steams', 'morning']);
    has(seen, 'sabri.laughs', 'bride: YOU SAID SO! YOU! SAID! SO!');
    inOrder(seen, 'bride.pushes', 'bride.laughs', 'sabri.pushes too', 'sabri.gives key', 'street.flowers');
    hasNot(seen, 'bride.looks over', 'bride.throws');
  });

  it('a hand on the chain sends her to the town hall and nobody home, and out there is room on a boot lid', () => {
    const seen = plays(7, 'sun', [PULLS, PULLS, 'go outside']);
    inOrder(seen, 'bride.off', 'street.hooting', 'bride.pushes', 'bride.makes room, dry');
    assert.equal(past(seen)?.how, 'steams');
  });

  it('her car in pieces at four: she goes on foot, nobody can call her back, and one hears them on the other side of the town', () => {
    const seen = plays(7, 'rain', ['loosen the tensioner bolt', 'loosen the alternator bolts', 'take off the belt', ...Array.from({ length: 24 }, () => 'wait'), 'call her back', 'good as new']);
    inOrder(seen, 'bride.leaves key', 'father.goes along', 'sabri.hangs key', 'street.hooting, far', 'hayri.new noise');
    hasNot(seen, 'street.hooting', 'bride.pushes', 'bride.throws', 'bride.off', 'sabri.other chair');
    assert.equal(past(seen), null);
    assert.ok(seen.stage.game.state.jobs.at(-1)!.near.length === 0);
  });
});

it('a hand on the chain just when one hears them: they come past first, and the key is for after that', () => {
  const stage = new Stage(5, undefined, wedding('rain'));
  stage.begin();
  for (let i = 0; stage.game.state.days.number < 2; i++) stage.do(i < 3 || i % 2 === 0 ? PULLS : 'wait');
  const from = stage.log.length;
  for (const line of ["there's nothing wrong with it", 'no charge']) if (stage.game.state.jobs.at(-1)?.stage !== 'done') stage.do(line);
  const heard = (what: string): boolean => stage.log.some(({ beat }) => beat.type === 'act' && beat.does === what);
  for (let i = 0; i < 400 && !heard('street.hooting'); i++) stage.pass(0.5);
  stage.pass(3);
  stage.you({ type: 'you.pulls' });
  stage.pass(80);
  stage.you({ type: 'you.pulls' });
  stage.pass(60);
  const told = stage.log.slice(from).flatMap(({ beat }) => (beat.type === 'act' ? [beat.does] : []));
  inOrder({ stage, told }, 'street.hooting', 'bride.pushes', 'sabri.pushes too', 'sabri.back from the corner', 'sabri.gives key', 'shop.shutter down');
});

it('a hand on the chain while she is still getting in: first she drives off, and only then does one hear them come', () => {
  const stage = new Stage(5, undefined, wedding('sun'));
  stage.begin();
  for (let i = 0; stage.game.state.days.number < 2; i++) stage.do(i < 3 || i % 2 === 0 ? PULLS : 'wait');
  for (const line of [...TINS, ...TAPE]) stage.do(line);
  const { game } = stage;
  const from = stage.log.length;
  game.dispatch({ type: 'job.hand', job: game.state.jobs.at(-1)!.id, say: 'holds' });
  // In the shop itself the rules run all the time, and know at once that she is on her way.
  game.tick(1 / 60);
  stage.you({ type: 'you.pulls' });
  stage.pass(150);
  const told = stage.log.slice(from).flatMap(({ beat }) => (beat.type === 'act' ? [beat.does] : []));
  inOrder({ stage, told }, 'bride.folds in', 'bride.off', 'street.hooting');
});
