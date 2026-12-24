/** What a pull means is said by where it goes, and never by how the handle happens to lie. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { SPOTS } from '../../src/hands/bay.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 ? `no packs: ${missing.join(', ')}` : false;
/** As the machine counts. All three are in their holes, and a pull may do anything to them. */
const STATES = { tight: 1, snug: 0.6, loose: 0.45 } as const;
const WAYS = [0, 45, 90, 135, 180, 225, 270, 315] as const;
type Sense = 'undo' | 'do up' | 'along';

/** Pulls one bolt that is `turn` tight by 120 pixels into one direction of the picture, and says what came of it. */
async function pulls(id: string, turn: number, practised: number) {
  let r = await rig();
  const found: { sense: Sense; heard: readonly string[]; against: number; strained: boolean }[] = [];
  for (const [i, way] of WAYS.entries()) {
    // One that was ruined by the last pull is another state altogether.
    if (r.machine.bolt(id).stripped) r = await rig();
    const bolt = r.bolt(id);
    // Whoever has done a few may draw on over the neighbours, and that has to agree with the pull.
    r.hands.practice = (i + practised) % 2 === 0 ? 0 : 9;
    r.machine.turn(id, turn);
    r.hands.recall();
    r.step(0.3);
    const { x, y } = r.seen(r.hands.point(id)!);
    r.moveTo(x, y, 0.3);
    r.step(0.3);
    const [from, notes] = [r.sounds.length, r.hands.work.notes.length];
    let [most, least] = [0, 0];
    // How far the hand goes back while the ring is on the head, in pixels along the way of the handle that is meant.
    const undoes = r.seen(r.hands.point(`${id}+0.05`)!).sub(r.seen(r.hands.point(id)!)).normalize();
    let furthest: Record<'undo' | 'do up', number> | null = null;
    const against = { undo: 0, 'do up': 0 };
    let out = false;
    const angle = (way * Math.PI) / 180;
    r.browser.down();
    r.frame();
    const watch = () => {
      const { load } = bolt.thread;
      [most, least] = [Math.max(most, load), Math.min(least, load)];
      const phase = r.hands.work.task?.phase;
      // Before the ring sits and after the bolt has come out the hand is on a way of its own, and when the pull is over a bent handle springs straight.
      if (furthest === null && phase !== 'on') return;
      if (phase === undefined || phase === 'back' || phase === 'ride' || phase === 'flick') out = true;
      if (out) return;
      const far = r.seen(r.hands.work.limb.seen.wrist).dot(undoes);
      furthest ??= { undo: far, 'do up': -far };
      furthest = { undo: Math.max(furthest.undo, far), 'do up': Math.max(furthest['do up'], -far) };
      against.undo = Math.max(against.undo, furthest.undo - far);
      against['do up'] = Math.max(against['do up'], furthest['do up'] + far);
    };
    for (let i = 1; i <= 24; i++) {
      r.move(x + Math.cos(angle) * 5 * i, y - Math.sin(angle) * 5 * i);
      r.frame();
      watch();
    }
    r.step(0.5);
    r.browser.up();
    r.step(0.6);
    const heard = r.sounds.slice(from).map(({ event }) => event);
    const said = r.hands.work.notes.slice(notes).filter(({ on }) => on === id).map(({ what }) => what);
    assert.ok(most < 0.1 || least > -0.1, `${id} ${turn} ${way}: pulled both ways, ${most} ${least}`);
    const sense = most > 0.1 ? 'undo' : least < -0.1 ? 'do up' : 'along';
    found.push({ sense, heard, against: sense === 'along' ? 0 : against[sense], strained: said.includes('strain') });
  }
  return found;
}

describe('eight ways to pull', { skip }, () => {
  test('straight up undoes the upper bolt of the alternator, a minute later too, and wherever on it one presses', async () => {
    for (const [x, y] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]] as const) {
      const r = await rig();
      const bolt = r.bolt('alt_arm');
      const at = r.seen(r.hands.point('alt_arm')!);
      const pull = (pixels: number, seconds: number) => {
        r.moveTo(at.x + x, at.y + y, 0.3);
        r.step(0.3);
        r.browser.down();
        r.moveTo(at.x + x, at.y + y - pixels, seconds);
        r.step(0.4);
        r.browser.up();
        r.step(0.8);
      };
      pull(120, 0.4);
      assert.ok(bolt.thread.turn < 0.5, `pressed ${x} ${y} beside it: ${bolt.thread.turn}`);
      pull(-34, 0.4);
      assert.ok(bolt.thread.turn > 0.5 && bolt.thread.turn < 0.85, `a gentle nip: ${bolt.thread.turn}`);
      pull(120, 0.4);
      assert.ok(bolt.thread.turn < 0.5, `pressed ${x} ${y} beside it, after a nip: ${bolt.thread.turn}`);
    }
  });

  for (const { id } of SPOTS) {
    test(`${id}: each means the same whether it is tight, snug or loose, and none is met with silence`, async () => {
      const all = new Map<string, Awaited<ReturnType<typeof pulls>>>();
      for (const [name, turn] of Object.entries(STATES)) all.set(name, await pulls(id, turn, all.size));
      const senses = [...all.values()].map((found) => found.map(({ sense }) => sense));
      assert.deepEqual(senses[1], senses[0], 'snug as tight');
      assert.deepEqual(senses[2], senses[0], 'loose as tight');
      senses[0]!.forEach((sense, i) => {
        const back = senses[0]![(i + 4) % 8]!;
        assert.equal(back, sense === 'along' ? 'along' : sense === 'undo' ? 'do up' : 'undo', `${WAYS[i]} degrees and back`);
      });
      assert.ok(senses[0]!.filter((sense) => sense === 'along').length <= 2);
      for (const [name, found] of all) {
        found.forEach(({ sense, heard, against, strained }, i) => {
          assert.ok(against < 8, `${name}, ${WAYS[i]} degrees, ${sense}: the hand goes ${against} pixels against the mouse`);
          const answers = heard.filter((event) => event !== 'spanner.fit');
          assert.ok(answers.length > 0, `${name}, ${WAYS[i]} degrees: nothing but the ring is heard, ${heard}`);
          assert.equal(strained, sense === 'along', `${name}, ${WAYS[i]} degrees`);
        });
      }
    });
  }

  test('a quick pull at a loose bolt counts, wherever in it one lets go', async () => {
    const pull = async (metres: number, frames: number) => {
      const r = await rig('pull');
      const me = person(r);
      for (const id of ['alt_arm', 'alt_pivot']) {
        me.undo(id);
        r.step(0.3);
      }
      me.go('alt_arm', 0.35);
      r.browser.down();
      r.frame();
      me.go(`alt_arm+${metres}`, frames / 60);
      r.browser.up();
      r.step(1);
      const { where, hangs } = r.bolt('alt_arm');
      return { where, hangs };
    };
    // The belt pulls at that one, so a pull that counts leaves it on its last threads.
    for (let frames = 14; frames <= 26; frames++) assert.ok((await pull(0.15, frames)).hangs, `${frames} frames`);
    for (const frames of [14, 20, 26]) {
      const { where, hangs } = await pull(0.02, frames);
      assert.ok(where === 'hole' && !hangs, `a tug of ${frames} frames`);
    }
  });
});
