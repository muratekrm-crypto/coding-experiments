/** Offers `ctx.view.hands`: the hands of the player. Comes after `view`, which places the eye, and before the goods that lie in them. */
import type { Module } from '../../app';
import type { Settings } from '../../settings';
import { loadPack } from '../pack';
import { createDrawn, type Drawn, type Tone } from './draw';
import { createHands, type AllHands } from './hands';
import type { HandsMeta } from './pack';
import { playPlainly } from './plain';
import { createRig } from './rig';
import { createShade } from './shade';

/** The three tones of skin one can choose, each with nails that go with it. */
const TONES: Record<string, Tone> = {
  light: { skin: 'blush', nail: 'blush' },
  medium: { skin: 'oak', nail: 'sand' },
  dark: { skin: 'cocoa', nail: 'clay' },
};

let all: AllHands | null = null;
let drawn: Drawn | null = null;

export const hands: Module = {
  id: 'hands',
  needsView: true,

  async init(ctx) {
    const { view, settings } = ctx;
    const pack = await loadPack<HandsMeta>('packs/hands.wasm');
    const rig = createRig(pack.meta, pack.blocks.position as Float32Array);
    drawn = createDrawn(pack, rig, view.materials, view.world);
    all = createHands({ rig, eye: view.eye, drawn, shade: createShade(rig, view.world) });
    view.hands = all.offer;
    follow(settings, drawn);
  },

  reset() {
    all?.reset();
  },

  event(ctx, event) {
    if (all) playPlainly(ctx, all.offer, event);
  },

  frame(ctx, dt) {
    all?.frame(ctx, dt);
  },
};

function follow(settings: Settings, { setTone, setBuild }: Drawn): void {
  settings.watch('skin', (tone) => setTone(TONES[tone] as Tone));
  settings.watch('build', (build) => setBuild(build === 'slim'));
}
