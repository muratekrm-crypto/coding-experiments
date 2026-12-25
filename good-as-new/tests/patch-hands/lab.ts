/** The hands on the real car (`../verbs/lab.ts`), and what somebody has fetched to patch it with. */
import { readFileSync } from 'node:fs';
import { Vector2, Vector3 } from 'three';
import { Model } from '../../src/hands/model.ts';
import { Patching } from '../../src/hands/patch/patching.ts';
import { cars } from '../../src/content/cars/index.ts';
import { runFor, signals } from '../../src/sim/index.ts';
import type { GameEvent, SlotId } from '../../src/sim/index.ts';
import { Patches } from '../../src/world/car/patches.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { spec } from '../car-view/lab.ts';
import { FRAME, lab as bare } from '../verbs/lab.ts';
import type { Lab, LabOptions } from '../verbs/lab.ts';

const pack = new Model(await parsePack(new Uint8Array(readFileSync(new URL('../../public/assets/packs/materials.wasm', import.meta.url)))));

/** One picture in so many. Nobody looks at them, and drawing a car takes longest. */
const SHOWS = 3;

const known = new WeakMap<Lab, { readonly patches: Patches; readonly patching: Patching }>();

/** The same lab for all tests of a file, with another car in it. */
export async function lab(fetched: readonly string[], options: LabOptions = {}) {
  const l = await bare({ shows: SHOWS, ...options });
  let mine = known.get(l);
  if (mine === undefined) {
    const own = new Patches(l.stage, l.view, spec, 'car');
    known.set(l, mine = { patches: own, patching: new Patching({ verbs: l.verbs, stage: l.stage, pack, parts: l.parts, patches: () => own }) });
  }
  const { patches, patching } = mine;
  patches.stand(undefined);
  patching.clear();
  let [heard, frames] = [0, 0];
  const show = () => {
    if (++frames % SHOWS !== 0) return;
    for (; heard < l.events.length; heard++) {
      const event = l.events[heard] as GameEvent;
      patches.react(event);
      patching.hear(event);
    }
    patches.show(l.rules.car, signals(runFor(l.rules.car, cars)), FRAME * SHOWS);
  };
  l.each.push(show);
  for (const stuff of fetched) patching.lay(stuff);
  l.step(0.1);
  const { browser, player } = l;

  /** Where on the picture a place on the car is. */
  const at = (name: string): Vector2 => l.seen(l.verbs.point(name)!);

  return Object.assign(l, {
    patches, patching, at,
    care: (slot: SlotId): number | null => l.rules.part(slot).patch?.care ?? null,
    take(stuff: string): void {
      l.go(`on:${stuff}`);
      browser.down();
      l.step(0.05);
      browser.up();
      l.until(() => l.verbs.tool === `patch:${stuff}`, 2);
      l.step(0.1);
    },
    /** Round and round a place, so many turns in so many seconds, while the middle goes along the hose by so many pixels. */
    rounds(name: string, turns: number, { seconds = turns * 0.8, wide = 70, along = 0, shakes = 0 } = {}): void {
      l.go(name);
      const middle = at(name);
      browser.down();
      l.step(0.05);
      const n = Math.round(seconds / FRAME);
      for (let i = 1; i <= n; i++) {
        const [t, a] = [i / n, (i / n) * turns * Math.PI * 2];
        // One presses on the hose, and goes round it from there.
        const r = wide * Math.min(1, a / 1.5) * (1 + shakes * Math.sin(i * 0.7));
        browser.moveTo(middle.x + along * (t - 0.5) + r * Math.cos(a), middle.y + r * Math.sin(a));
        l.frame();
      }
    },
    lets(seconds = 0.1): void {
      browser.up();
      l.step(seconds);
    },
    /** To and fro on a place. */
    rubs(name: string, seconds: number, { wide = 30, high = 14, by = 0.4 } = {}): void {
      l.go(name);
      const middle = at(name);
      browser.down();
      for (let t = 0; t < seconds; t += FRAME) {
        browser.moveTo(middle.x + wide * Math.sin((t / by) * Math.PI * 2), middle.y + high * Math.sin((t / by) * 2.1));
        l.frame();
      }
    },
    eye: (): Vector3 => player.rig.eye,
  });
}
