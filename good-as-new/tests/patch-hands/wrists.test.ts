/** Whatever a hand does with these things, its wrist is one that somebody could have. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { STUFFS } from '../../src/hands/patch/stuffs.ts';
import type { Limb, Side } from '../../src/hands/limb.ts';
import type { SlotId } from '../../src/sim/index.ts';
import { arrived, FRAME } from '../verbs/lab.ts';
import { lab } from './lab.ts';

/** Degrees between forearm and hand that no wrist does, and seconds that nobody sees. */
const [MOST, BLINK] = [80, 0.15];
/** From where to where a hand goes, in the space of the hand: its wrist is at nothing. */
const KNUCKLE = new Vector3(0, 0, -0.09);

const bent = ({ pose: { wrist, elbow, hand } }: Limb): number => (wrist.clone().sub(elbow).angleTo(KNUCKLE.clone().applyQuaternion(hand)) * 180) / Math.PI;

type Table = Awaited<ReturnType<typeof lab>>;

/** What a hand does with one of these things, as `Limb.to` has it. How it holds a spanner is told elsewhere. */
const OURS = new RegExp(`^(near (at|with) (${Object.keys(STUFFS).join('|')})|near at patch .*|job (take|home|patch|chews).*)$`);

/** Watches both hands from now on, as long as they are in the picture. */
function watched(l: Table, about: string) {
  const { pointer } = l.player;
  const runs = { left: 0, right: 0 };
  const worst = new Map<string, { seconds: number; most: number }>();
  const did = new Set<string>();
  l.each.push(() => {
    for (const limb of Object.values(l.verbs.work.limbs)) {
      const { wrist, elbow } = limb.seen;
      // The wrist, or as far on again as a hand is long.
      const inside = limb.drawn !== null && [wrist, wrist.clone().addScaledVector(wrist.clone().sub(elbow).normalize(), -KNUCKLE.z)].some((at) => {
        const there = pointer.screen(at);
        return there !== null && there.x > 0 && there.x < pointer.size.x && there.y > 0 && there.y < pointer.size.y;
      });
      if (inside && OURS.test(limb.to)) did.add(`${limb.side} ${limb.to}`);
      const angle = bent(limb);
      runs[limb.side] = inside && angle > MOST && OURS.test(limb.to) ? runs[limb.side] + FRAME : 0;
      if (runs[limb.side] === 0) continue;
      const key = `${about}: ${limb.side} ${limb.to}`;
      const was = worst.get(key) ?? { seconds: 0, most: 0 };
      worst.set(key, { seconds: Math.max(was.seconds, runs[limb.side]), most: Math.max(was.most, angle) });
    }
  });
  return {
    did,
    get wrong() { return [...worst].filter(([, { seconds }]) => seconds > BLINK).map(([what, { seconds, most }]) => `${what}, ${most.toFixed(0)} degrees, ${seconds.toFixed(2)} s`); },
  };
}

/** Where one can stand, and a place for the left hand and one for the right from there. */
const PLACES: Readonly<Record<string, Readonly<Record<Side, SlotId>>>> = {
  bay_front: { left: 'hose_top', right: 'alternator' },
  bay_left: { left: 'alternator', right: 'hose_heater' },
  bay_right: { left: 'hose_heater', right: 'hose_top' },
};

for (const [at, slots] of Object.entries(PLACES)) {
  test(`no wrist folds back on itself, whatever somebody takes, puts on and lays down at ${at}`, async () => {
    const [wrong, missed] = [[] as string[], [] as string[]];
    for (const [i, stuff] of Object.keys(STUFFS).entries()) {
      // In front of the car both hands get to do everything. From its sides they take turns.
      const does: readonly Side[] = at === 'bay_front' ? ['left', 'right'] : [i % 2 === 0 ? 'left' : 'right'];
      const l = await lab([stuff], { game: arrived('hose_split'), at });
      l.go(`on:${stuff}`);
      // On the way there it has gone past a bolt or two, and a hand was on its way to those.
      l.step(0.5);
      const hands = watched(l, stuff);
      for (const side of does) {
        // There is only one tin. For this once somebody has another.
        l.patching.lay(stuff);
        if (l.verbs.tool === null) l.take(stuff);
        l.step(STUFFS[stuff]!.first ?? 0);
        l.rounds(`patch:${slots[side]}`, 1.5, { wide: 40 });
        l.lets();
        l.until(() => l.patching.now === null, 8);
        l.step(0.3);
      }
      l.patching.lay(stuff);
      if (l.verbs.tool === null) l.take(stuff);
      l.verbs.take(null);
      l.step(0.8);
      wrong.push(...hands.wrong);
      const all = [...does.map((side) => `${side} job patch ${slots[side]}`), `right job take ${stuff}`, `right job home ${stuff}`];
      missed.push(...all.filter((what) => !hands.did.has(what)).map((what) => `${stuff}: ${what}`));
    }
    assert.deepEqual(wrong, []);
    assert.deepEqual(missed, [], 'or it says nothing about these');
  });
}

test('nothing jumps when fingers close on it or let go of it, whichever way round they came', async () => {
  for (const stuff of ['tape', 'egg']) {
    const l = await lab([stuff], { game: arrived('hose_split'), at: 'bay_right' });
    let had = false;
    const [now, was] = [{ at: new Vector3(), turn: new Quaternion() }, { at: new Vector3(), turn: new Quaternion() }];
    const jumps: string[] = [];
    let changes = 0;
    l.each.push(() => {
      const mesh = l.scene.getObjectByName(`patching take:${stuff}`)!;
      mesh.matrix.decompose(now.at, now.turn, new Vector3());
      const has = l.patching.held !== null;
      if (has !== had) {
        changes++;
        const [far, turned] = [now.at.distanceTo(was.at), now.turn.angleTo(was.turn)];
        if (far > 0.012 || turned > 0.2) jumps.push(`${stuff} ${has ? 'taken' : 'laid down'}: ${(far * 1000).toFixed(0)} mm, ${turned.toFixed(2)}`);
      }
      had = has;
      was.at.copy(now.at);
      was.turn.copy(now.turn);
    });
    l.step(0.1);
    l.take(stuff);
    l.step(0.5);
    l.verbs.take(null);
    l.step(1.5);
    assert.equal(changes, 2, `${stuff} was taken and laid down again`);
    assert.deepEqual(jumps, []);
  }
});
