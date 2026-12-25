/** What hands do with the cat, and what it says to that. */
import { Line3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { boardAt } from '../../src/render/street/cat.ts';
import { openStreet } from './street.mjs';

const wordsOf = (lab) => lab.offers.map(({ verb }) => verb);
/** Before our window, a step away from it, with the side of the cat before one. */
async function meet(options) {
  const lab = await openStreet(options);
  lab.visit(boardAt(3.1), [3.2, 1.3]);
  return lab;
}
/** All that the rules know. */
const saved = ({ state }) => JSON.stringify(state);

describe('stroking the cat', () => {
  it('goes from the brow to the tail with the palm on the fur, again as long as one holds, and it purrs', async () => {
    const lab = await meet();
    expect(lab.player.aim?.target).toEqual({ kind: 'cat', isBehindGlass: false });
    expect(lab.prompt.title).toBe('The cat');
    expect(wordsOf(lab)).toEqual(['Stroke']);
    const { cat } = lab;
    lab.heard.length = 0;
    lab.down('MouseLeft');
    /** Where on its back the palm is, and how far from it. */
    const way = [];
    lab.run(5.2, () => {
      const palm = lab.palm(lab.arms.right ? 'right' : 'left');
      const far = Array.from({ length: 41 }, (_, k) => cat.back(k / 40).at).map((p) => Math.hypot(...p.map((value, i) => value - palm[i])));
      const off = Math.min(...far);
      way.push({ along: far.indexOf(off) / 40, off });
    });
    // No card in front of it, while there is something to see.
    expect(lab.prompt).toBe(null);
    const first = way.slice(Math.round(0.35 * 60), Math.round(1.55 * 60));
    expect(Math.max(...first.map(({ off }) => off))).toBeLessThan(0.015);
    expect(first[0].along).toBeLessThan(0.15);
    expect(first.at(-1).along).toBeGreaterThan(0.7);
    expect(lab.heard.filter(({ id }) => id === 'cat_stroke').length).toBe(3);
    expect(cat.purr).toBe(1);
    lab.up('MouseLeft');
    lab.wait(2);
    expect(lab.heard.filter(({ id }) => id === 'cat_stroke').length).toBe(3);
    lab.wait(7);
    expect(cat.purr).toBe(0);
    expect(wordsOf(lab)).toEqual(['Stroke']);
  });

  it('goes over the head alone when the cat looks at one, and no arm goes through that head from any side', async () => {
    const lab = await openStreet();
    const spot = { x: 1.6, y: 0.49, z: 2.4 };
    for (const turned of [0, 35, 110, 180, 325]) {
      lab.visit({ ...spot, heading: (turned * Math.PI) / 180 }, [1.6, 3.3]);
      lab.down('MouseLeft');
      let [least, most, before, twist] = [9, 0, null, 0];
      lab.run(2.8, () => {
        const side = lab.arms.right ? 'right' : 'left';
        const [elbow, wrist] = lab.fore[side];
        const { at } = lab.cat.back(0);
        const skull = new Vector3(at[0], at[1] - 0.055, at[2]);
        least = Math.min(least, new Line3(elbow, wrist).closestPointToPoint(skull, true, new Vector3()).distanceTo(skull));
        const palm = lab.palm(side);
        const far = Array.from({ length: 41 }, (_, k) => lab.cat.back(k / 40).at).map((p) => Math.hypot(...p.map((value, i) => value - palm[i])));
        const off = Math.min(...far);
        if (off < 0.012) most = Math.max(most, far.indexOf(off) / 40);
        const way = wrist.clone().sub(new Vector3(...palm)).normalize();
        if (before) twist = Math.max(twist, before.angleTo(way) * 60);
        before = way;
      });
      lab.up('MouseLeft');
      lab.wait(1.5);
      // Half a head and half a wrist.
      expect(least, `${turned} degrees: the arm and the head`).toBeGreaterThan(0.068);
      if (turned === 0) expect(most).toBeLessThan(0.3);
      if (turned === 110 || turned === 180) expect(most, `${turned} degrees`).toBeGreaterThan(0.8);
      // Radians per second: a hand does not flap about.
      expect(twist, `${turned} degrees: the hand turns`).toBeLessThan(18);
    }
  });

  it('gives nobody anything: the rules know no more than of somebody who stands there', async () => {
    const [one, other] = [await meet(), await meet()];
    one.down('MouseLeft');
    for (const lab of [one, other]) lab.wait(1.5);
    one.up('MouseLeft');
    for (const lab of [one, other]) lab.wait(1.5);
    expect(one.heard.some(({ id }) => id === 'cat_stroke')).toBe(true);
    expect(saved(one)).toBe(saved(other));
    expect(one.events).toEqual(other.events);
  });

  it('is one whole stroke for one click', async () => {
    const lab = await meet();
    lab.tap('MouseLeft');
    let longest = 0;
    lab.run(2.4, () => (longest = Math.max(longest, lab.cat.purr)));
    expect(lab.heard.filter(({ id }) => id === 'cat_stroke').length).toBe(1);
    expect(longest).toBeGreaterThan(0.4);
  });

  it('is enough at some time: the purring ends, the tail says so, and the cat goes on sitting', async () => {
    const lab = await meet();
    lab.down('MouseLeft');
    let full = null;
    lab.wait(22, () => (full ??= lab.cat.isFull ? lab.app.ctx.view.cat.now.x : null));
    expect(full).toBeCloseTo(3.1);
    expect(lab.cat.isFull).toBe(true);
    expect(lab.cat.purr).toBe(0);
    lab.up('MouseLeft');
    lab.wait(3);
    expect(lab.cat.now).toMatchObject({ x: 3.1, pose: 'sit' });
  });

  it('bends down to a cat on the pavement and stands up straight again', async () => {
    const lab = await openStreet();
    lab.visit({ x: 1.6, y: 0, z: 2.4, heading: 0.4 }, [1.6, 3.3]);
    const { y } = lab.player.eye;
    expect(wordsOf(lab)).toEqual(['Stroke']);
    lab.down('MouseLeft');
    lab.run(1.2);
    expect(y - lab.player.eye.y).toBeGreaterThan(0.25);
    lab.up('MouseLeft');
    lab.run(3);
    expect(lab.player.eye.y).toBeCloseTo(y, 3);
  });

  it('needs an empty hand', async () => {
    const lab = await meet();
    const carton = Object.values(lab.state.shop.cartons)[0];
    lab.state.player.hands = { left: { kind: 'carton', id: carton.id }, right: { kind: 'carton', id: carton.id } };
    lab.run(0.1);
    expect(lab.offers[0]).toMatchObject({ verb: 'Stroke', unless: 'Your hands are full' });
    lab.heard.length = 0;
    lab.tap('MouseLeft');
    lab.run(1);
    expect(lab.heard.filter(({ id }) => id === 'cat_stroke')).toEqual([]);
  });
});

describe('the pane between', () => {
  it('is tapped on with a finger: one ear turns, then the head, and it does not care', async () => {
    const lab = await openStreet();
    lab.visit(boardAt(3.1), [3.1, -0.45]);
    expect(lab.player.aim?.target).toEqual({ kind: 'cat', isBehindGlass: true });
    expect(wordsOf(lab)).toEqual(['Tap on the glass']);
    lab.heard.length = 0;
    lab.tap('MouseLeft');
    lab.run(0.3);
    expect(lab.heard.filter(({ id }) => id === 'pane_tap').length).toBe(1);
    lab.run(1.4);
    expect(lab.cat.focus).toMatch(/^place/);
    lab.wait(4);
    expect(wordsOf(lab)).toEqual(['Tap on the glass']);
    expect(lab.cat.now).toMatchObject({ x: 3.1, pose: 'sit' });
  });
});
