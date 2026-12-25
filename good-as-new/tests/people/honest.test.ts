/**
 * Honest work, said the way people say it. Whoever points at the belt has moved the alternator, whoever says
 * "the tappets" may point at the cover. If the car is mended, nobody comes back for a lie.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { owing, truthOf } from '../../src/sim/job/truth.ts';
import { runFor } from '../../src/sim/index.ts';
import type { Action, CauseId, Game, PartState, Sentence, SlotId } from '../../src/sim/index.ts';
import { CAUSES } from '../../tools/sim/fair.ts';
import { fill, renew, tighten } from '../../tools/sim/hands.ts';
import { lookOver } from '../day/faults.ts';
import { Scene } from './scene.ts';
import { at, properly, snug } from './shop.ts';

/** One repair: the parts it renews, and what else somebody could say who has done it. */
interface Way {
  does: string;
  hands: (game: Game) => void;
  /** Parts that are new afterwards. Whoever says so is right. */
  fresh?: readonly SlotId[];
  says: readonly (readonly [SlotId | null, Action])[];
}

const each = (slots: readonly (SlotId | null)[], ...actions: Action[]) => slots.flatMap((slot) => actions.map((action) => [slot, action] as const));
const four = (id: string, to = 4): SlotId[] => Array.from({ length: to }, (_, i) => `${id}_${i + 1}`);
const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];
const HANGERS = four('hanger', 3);

type Parts = Readonly<Record<SlotId, PartState>>;
const worst = (parts: Parts, slots: readonly SlotId[], what: 'damage' | 'dirt' | 'adjust'): SlotId => slots.reduce((a, b) => (parts[b]![what] > parts[a]![what] ? b : a));
/** Finds it as whoever made this test would, and mends it. */
const mended = (game: Game): void => { for (const one of lookOver(game)) one.mend(); };

/** Every way to put it right that a decent mechanic knows, by what he sees when it comes in. */
const WAYS: Record<CauseId, (parts: Parts) => Way[]> = {
  belt_slack: () => [
    { does: 'levers the alternator out', hands: (game) => tighten(game, 11), says: each(['belt', 'alternator'], 'adjust', 'mend') },
    { does: 'puts a new belt on', hands: mended, fresh: ['belt'], says: each(['belt', 'alternator'], 'adjust', 'mend') },
  ],
  alt_bearing: () => [{ does: 'puts a new alternator in', hands: mended, fresh: ['alternator'], says: each(['alternator'], 'mend', 'adjust', 'clean') }],
  pump_bearing: () => [{ does: 'puts a new pump in', hands: mended, fresh: ['water_pump'], says: each(['water_pump'], 'mend') }],
  clamp_dirty(parts) {
    const slot = worst(parts, ['clamp_pos', 'clamp_neg'], 'dirt');
    return [
      { does: 'brushes the clamp and does it up', hands: mended, says: each([slot, 'battery'], 'clean', 'adjust', 'mend') },
      { does: 'puts a new clamp on', hands: (game) => { renew(game, slot); snug(game, slot); }, fresh: [slot], says: each([slot, 'battery'], 'clean', 'adjust', 'mend') },
    ];
  },
  plug_fouled(parts) {
    const slot = worst(parts, four('plug'), 'dirt');
    const lead = slot.replace('plug', 'lead');
    return [
      { does: 'brushes the plug', hands: mended, says: each([slot, lead], 'clean', 'mend') },
      { does: 'puts a new plug in', hands: (game) => renew(game, slot), fresh: [slot], says: each([slot, lead], 'clean', 'mend') },
    ];
  },
  lead_cracked(parts) {
    const slot = worst(parts, four('lead'), 'damage');
    return [{ does: 'puts a new lead on', hands: mended, fresh: [slot], says: each([slot, slot.replace('lead', 'plug')], 'mend') }];
  },
  hose_split(parts) {
    const slot = worst(parts, HOSES, 'damage');
    return [{ does: 'puts a new hose on and does the clips up', hands: mended, fresh: [slot], says: each([slot], 'adjust', 'mend') }];
  },
  hose_begun: () => [
    { does: 'puts a new hose on before it goes', hands: mended, fresh: ['hose_bottom'], says: each(['hose_bottom'], 'mend') },
  ],
  cap_weak: () => [
    { does: 'puts a new cap on', hands: (game) => { renew(game, 'rad_cap'); fill(game, 'coolant'); }, fresh: ['rad_cap'], says: each(['rad_cap', 'radiator'], 'mend') },
  ],
  manifold_leak: () => [
    { does: 'puts a new gasket in', hands: mended, fresh: ['manifold_gasket'], says: each(['manifold_gasket', 'manifold'], 'adjust', 'mend') },
    { does: 'only does the nut up', hands: (game) => snug(game, 'manifold_gasket'), says: each(['manifold_gasket', 'manifold'], 'adjust', 'mend') },
  ],
  points_worn: () => [
    { does: 'puts new points in', hands: mended, fresh: ['points'], says: each(['points', 'dist_body', 'dist_cap'], 'adjust', 'mend') },
    { does: 'opens the gap', hands: (game) => properly(game, { type: 'part.adjust', slot: 'points', to: 0.4 }), says: each(['points', 'dist_body', 'dist_cap'], 'adjust', 'mend') },
  ],
  vacuum_leak: () => [{ does: 'puts a new pipe on', hands: mended, fresh: ['vac_pipe'], says: each(['vac_pipe', 'carb'], 'adjust', 'mend') }],
  hanger_broken: () => [
    { does: 'puts new hangers on', hands: (game) => { for (const slot of HANGERS) renew(game, slot); }, fresh: HANGERS, says: each([...HANGERS, 'silencer'], 'adjust', 'mend') },
  ],
  boot_roller: () => [{ does: 'takes it out of the boot', hands: mended, says: each([null], 'nothing') }],
  tins_tied: () => [{ does: 'unties them', hands: mended, says: each([null], 'nothing') }],
  loose_tin(parts) {
    const trim = worst(parts, ['trim_fl', 'trim_fr', 'trim_rl', 'trim_rr'], 'damage');
    return parts[trim]!.damage > 0.3
      ? [{ does: 'puts a new trim on', hands: mended, fresh: [trim], says: each([trim], 'adjust', 'mend') }]
      : [{ does: 'does the screws up', hands: mended, says: [] }];
  },
  tool_left: () => [{ does: 'takes the tool out', hands: mended, says: each([null], 'nothing') }],
  tappet_loose(parts) {
    const slot = worst(parts, four('tappet', 8), 'adjust');
    return [{ does: 'sets the tappet', hands: mended, says: each([slot, 'rocker_cover'], 'adjust', 'mend') }];
  },
};

/** What has come loose is what whoever does it up would point at. */
function waysOf(one: Scene, cause: CauseId): Way[] {
  const loose = [...new Set(one.job.before.loose.map((bolt) => one.own.game.content.cars['keklik']!.bolts[bolt]!.slot))];
  return WAYS[cause]!(one.state.cars[one.car]!.parts).map((way) => (way.says.length > 0 ? way : { ...way, says: each(loose, 'adjust', 'mend') }));
}

type Lies = (on: SlotId | null, action: Action, say: Sentence) => string[];

/** What is true, asked of every sentence somebody could say on the same car. */
const truth = ({ job, state, car, own: { game } }: Scene): Lies => (slot, action, say) =>
  truthOf(runFor(state.cars[car]!, game.content), {
    ...job, claim: { ...job.claim!, slot, action }, said: { say, slot: null, ...state.clock },
  }, game.content.prices!, (by) => by === 'you').map(({ what, slot: on }) => `${what} ${on}`);

/** One car for each way to mend it, before and after. */
function eachWay(cause: CauseId, seed: number, look: (way: Way, lies: Lies, name: string, done: boolean) => void): void {
  for (let i = 0, count = 1; i < count; i++) {
    const one = new Scene('hayri', cause, { seed });
    const ways = waysOf(one, cause);
    count = ways.length;
    const way = ways[i]!;
    one.agree(...way.says[0]!, 15);
    for (const done of [false, true]) {
      if (done) way.hands(at(one.own, one.car));
      look(way, truth(one), `${cause} ${seed}, ${way.does}`, done);
    }
  }
}

test('all eighteen causes are here', () => assert.deepEqual(Object.keys(WAYS).sort(), [...CAUSES].sort()));

for (const cause of CAUSES) {
  test(`${cause}: mended and said so is no lie, whichever part they point at. A new one that isn’t in there is one`, () => {
    const wrong: string[] = [];
    for (const seed of [1, 2]) {
      eachWay(cause, seed, ({ says, fresh = [] }, lies, name, done) => {
        const expect = (on: SlotId | null, action: Action, say: Sentence, found: string[]) => {
          const really = lies(on, action, say);
          if (really.join() !== found.join()) wrong.push(`${name}${done ? '' : ' (not yet)'}, says ${on} ${action}, "${say}": ${really}`);
        };
        for (const [on, action] of [...says, ...each(fresh, 'replace')]) {
          for (const say of ['new', 'holds'] as const) expect(on, action, say, done || on === null ? [] : [`unchanged ${on}`]);
        }
        // Whoever pays for a new plug and gets a new lead has a car that runs, and no new plug.
        for (const on of new Set(says.map(([slot]) => slot))) if (on !== null && !fresh.includes(on)) expect(on, 'replace', 'new', [`unchanged ${on}`]);
      });
    }
    assert.deepEqual(wrong, []);
  });
}

test('what the player in the slice did: nuts off, lever out, nuts on, “the belt needs setting right”, and nobody comes back for it', () => {
  const one = new Scene('hayri', 'belt_slack');
  one.agree('belt', 'adjust', 15);
  one.alone();
  tighten(at(one.own, one.car), 11);
  one.say('holds');
  assert.deepEqual([one.job.stage, one.gaps], ['done', []]);
});

test('a belt that is as good as ever has only to be set, when the alternator has slipped', () => {
  const one = new Scene('hayri', null, { first: (scene) => scene.act({ type: 'part.adjust', slot: 'alternator', to: 0.3 }) });
  assert.equal(one.job.before.bad['belt'], undefined);
  one.agree('belt', 'adjust', 15);
  tighten(at(one.own, one.car), 11);
  one.say('new');
  assert.deepEqual(one.gaps, []);
});

test('whoever had only said that they had set the belt has made it good once they set it, and not before', () => {
  const one = new Scene('hayri', 'belt_slack');
  one.agree('belt', 'adjust', 15);
  const { job, state, own: { game } } = one;
  const old = { ...job, truth: [{ what: 'unchanged' as const, slot: 'belt', known: ['hayri'] }] };
  const owed = () => owing(runFor(state.cars[one.car]!, game.content), old, job, (by) => by === 'you').length;
  assert.equal(owed(), 1);
  tighten(at(one.own, one.car), 11);
  assert.equal(owed(), 0);
});
