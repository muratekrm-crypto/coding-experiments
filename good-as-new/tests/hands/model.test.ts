/** The hands of the player without a picture: do they touch what they hold, and do they move like hands? */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { before, describe, test } from 'node:test';
import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { Around, GIVES, closeRound } from '../../src/hands/closing.ts';
import type { Closed } from '../../src/hands/closing.ts';
import { Errand } from '../../src/hands/errand.ts';
import type { Goal } from '../../src/hands/errand.ts';
import { GRIPS, GRIP_NAMES } from '../../src/hands/grips.ts';
import type { Grip } from '../../src/hands/grips.ts';
import { LivingHand } from '../../src/hands/living.ts';
import type { PlasterName } from '../../src/hands/living.ts';
import { Model } from '../../src/hands/model.ts';
import { FINGERS, Fingers, flat, threeLying } from '../../src/hands/pose.ts';
import type { Side } from '../../src/hands/pose.ts';
import type { SceneMaterial } from '../../src/world/render/materials.ts';
import { parsePack } from '../../src/world/render/pack.ts';

const PACKS = ['hands', 'hand_things'] as const;
const path = (name: string) => new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url);
const missing = PACKS.filter((name) => !existsSync(path(name)));
const SIDES: readonly Side[] = ['r', 'l'];
const FRAME = 1 / 60;
const DOWN = new Vector3(0, -1, 0);

describe('the hands of the player', { skip: missing.length > 0 && `not built: ${missing.join(', ')}` }, () => {
  let hands: Model;
  let things: Model;
  const closed = new Map<string, Closed>();
  const living = (side: Side, detail: 0 | 1 = 0) => new LivingHand(hands, side, new MeshBasicMaterial() as unknown as SceneMaterial, { detail });
  const round = (hand: LivingHand, name: string, grip: Grip): Closed => {
    const key = `${hand.side} ${name}`;
    if (!closed.has(key)) closed.set(key, closeRound(hand.fingers, hand.pads, new Around([{ geometry: things.geometry(name) }]), hand.seat(grip).invert(), grip));
    return closed.get(key)!;
  };

  before(async () => {
    [hands, things] = await Promise.all(PACKS.map(async (name) => new Model(await parsePack(new Uint8Array(readFileSync(path(name))))))) as [Model, Model];
  });

  test('every finger that has to touch does, and none goes in', () => {
    for (const side of SIDES) {
      const hand = living(side);
      for (const name of GRIP_NAMES) {
        const grip: Grip = GRIPS[name];
        if (grip.round.length + grip.tips.length === 0) continue;
        const { gaps, open } = round(hand, name, grip);
        // A rag gives way by itself.
        const deepest = GIVES + (name === 'rag' ? 0.002 : 0.0012);
        for (const [part, gap] of Object.entries(gaps)) assert.ok(gap > -deepest, `${side} ${name}: ${part} is ${(-gap * 1000).toFixed(1)} mm deep`);
        for (const finger of grip.holds) assert.ok(gaps[finger] < 0.0006, `${side} ${name}: the ${finger} finger is ${(gaps[finger] * 1000).toFixed(1)} mm off`);
        const { gaps: before } = closeRound(hand.fingers, hand.pads, new Around([{ geometry: things.geometry(name) }]), hand.seat(grip).invert(), { ...grip, round: [], tips: [], shut: grip.open });
        if (open.every((v, i) => v === flat(grip.open)[i])) for (const finger of FINGERS) assert.ok(before[finger] > 0.002, `${side} ${name}: open, the ${finger} finger is already at it`);
      }
    }
  });

  test('one mesh a hand, inside its budget near and far', () => {
    for (const side of SIDES) for (const [detail, most] of [[0, 11_000], [1, 5000]] as const) {
      const hand = living(side, detail);
      hand.plasters.add('plaster_thumb').add('plaster_index' satisfies PlasterName);
      hand.dress();
      const tris = hand.mesh.geometry.index!.count / 3;
      assert.ok(tris <= most, `${side} at detail ${detail}: ${tris}`);
      assert.equal(hand.mesh.children.length, 0);
    }
  });

  test('a left hand is a right one in a mirror', () => {
    const [right, left] = SIDES.map((side) => new Fingers(hands, side)) as [Fingers, Fingers];
    const [a, b] = [threeLying(), threeLying()];
    for (const finger of FINGERS) {
      right.bend(finger, flat(GRIPS.point.shut), a);
      left.bend(finger, flat(GRIPS.point.shut), b);
      const [one, other] = [a[2].at, b[2].at];
      assert.ok(Math.hypot(one.x + other.x, one.y - other.y, one.z - other.z) < 0.004, finger);
    }
  });

  test('fingers never jump, whatever is asked of them', () => {
    const hand = living('r');
    const turns = ['nut', 'rest', 'point', 'shake', 'rag', 'warmth'] as const;
    let before: Quaternion[] | null = null;
    const pose = { wrist: new Vector3(), hand: new Quaternion(), elbow: new Vector3(0, -0.05, 0.25), shoulder: new Vector3(0.1, 0.25, 0.4) };
    const lie = new Matrix4();
    for (let i = 0; i < 60 * 6; i++) {
      if (i % 23 === 0) hand.hold(GRIPS[turns[(i / 23) % turns.length]!]);
      if (i % 17 === 0) hand.closed = i % 34 === 0 ? 1 : 0;
      if (i === 200) hand.shake();
      hand.step(FRAME);
      hand.place(pose);
      // The last bone turns by the sum of three joints: a hand that snatches is shut in a tenth of a second.
      const now = hand.mesh.skeleton.bones.filter(({ name }) => /[a-z][123]$/.test(name) && !name.includes('fore')).map(({ matrixWorld }) => new Quaternion().setFromRotationMatrix(lie.copy(matrixWorld)));
      if (before !== null) now.forEach((q, k) => assert.ok(q.angleTo(before![k]!) < 0.62, `frame ${i}: a finger turned ${(q.angleTo(before![k]!) * 57.3).toFixed(0)}° at once`));
      before = now;
    }
  });

  test('the watch goes clockwise, with its crown towards the hand', () => {
    const hand = living('l');
    const pose = { wrist: new Vector3(), hand: new Quaternion(), elbow: new Vector3(0, 0, 0.26), shoulder: new Vector3(0, 0.3, 0.3) };
    const points = (hours: number): Vector3 => {
      hand.hours = hours;
      hand.place(pose);
      return new Vector3(0, 1, 0).transformDirection(hand.mesh.skeleton.bones.find(({ name }) => name.endsWith('hour'))!.matrixWorld);
    };
    assert.ok(points(3).z < -0.9, 'three o’clock is where the fingers are');
    assert.ok(points(12).x < -0.8, 'twelve is on the outside of the arm');
  });

  describe('sent for something', () => {
    const goal = (hand: LivingHand, more: Partial<Goal> = {}): Goal => ({
      at: new Matrix4().makeRotationX(Math.PI).setPosition(0.05, 0.1, -0.35), grip: GRIPS.spanner, round: round(hand, 'spanner', GRIPS.spanner), clear: new Vector3(0, 1, 0), ...more,
    });
    const start = () => {
      const hand = living('r');
      const home = new Matrix4().setPosition(0.2, 0, 0);
      return { hand, errand: new Errand(hand, new Vector3(0.3, 0.3, 0.4), DOWN, home) };
    };
    const far = (errand: Errand, { at, grip }: Goal) => new Vector3().setFromMatrixPosition(errand.hand.reachFor(at, grip)).distanceTo(errand.pose.wrist);

    test('it is there before the fingers close, and opens before it leaves', () => {
      const { hand, errand } = start();
      const wish = goal(hand);
      errand.send(wish);
      let widest = 0;
      for (let i = 0; i < 180 && !errand.holds; i++) {
        errand.step(FRAME);
        if (far(errand, wish) > 0.01) assert.ok(hand.curl('index') < 0.25, 'still on the way with fingers already closing');
        widest = Math.min(widest, hand.curl('middle'));
      }
      assert.ok(errand.holds);
      assert.ok(widest < -0.05, 'opens a little wider than it has to');
      errand.send(null);
      let opened = 0;
      for (let i = 0; i < 180; i++) {
        errand.step(FRAME);
        if (errand.stage !== 'letting go') break;
        opened = hand.curl('index');
        assert.ok(far(errand, wish) < 0.002, 'it leaves with the fingers still closed');
      }
      assert.ok(opened < 0.6, `leaves at ${opened.toFixed(2)}`);
    });

    test('over something hot it stops first, and what burns it lets go of', () => {
      const time = (hot: number) => {
        const { hand, errand } = start();
        const wish = goal(hand, { hot });
        errand.send(wish);
        const stages = new Set<string>();
        let t = 0;
        for (; t < 5 && !errand.holds && errand.stage !== 'idle'; t += FRAME) {
          errand.step(FRAME);
          stages.add(errand.stage);
        }
        return { t, stages, hand, holds: errand.holds };
      };
      const [cold, warm, burning] = [time(0), time(0.5), time(1)];
      assert.ok(cold.holds && !cold.stages.has('in doubt'));
      assert.ok(warm.holds && warm.stages.has('in doubt') && warm.t > cold.t + 0.4);
      assert.ok(!burning.holds && burning.hand.wear.hot.index > 0.5);
    });
  });
});
