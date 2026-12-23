/** What all people share: the pack, one puppet to pose them with, and what was read from the clips for each of them. */
import type { Vector3 } from 'three';
import type { Cast, Clip, Figure, Side } from './cast';
import type { MaskName } from './acts';
import type { Stride } from './feet';
import { Puppet, type Footing, type Mask } from './puppet';
import { strideOf } from './strides';

/** Six numbers per foot and frame, the left foot first. */
type FootRows = Float32Array;

export interface Kit {
  readonly cast: Cast;
  readonly puppet: Puppet;
  readonly masks: Readonly<Record<MaskName | 'walk' | 'carton' | 'arms', Mask>>;
  stride(who: string, clip: string): Stride;
  /** Where a clip has the feet of this person at a frame. */
  feetAt(who: string, clip: Clip, frame: number, target: Record<Side, Footing>): void;
  /** The place of the right hand in a clip, for the average body. */
  gripAt(clip: Clip, frame: number): Vector3;
}

export const newFooting = (): Footing => ({ x: 0, z: 0, turn: 0, pitch: 0, toes: 0, lift: 0 });
const PER_FOOT = 6;

export function createKit(cast: Cast): Kit {
  const puppet = new Puppet(cast);
  const { joints, parents } = cast.rig;
  const mask = (share: (name: string) => number): Mask => Float32Array.from(parents, (_, joint) => share(joints[joint] as string));
  const isArm = (name: string, side = '[lr]') => new RegExp(`^(clavicle|upperarm|lowerarm|hand|fingers_0\\d|thumb)_${side}$`).test(name);
  // Skirts and coats hang over the legs and swing with them.
  const isLeg = (name: string) => /^(thigh|calf|foot|ball|skirt)_/.test(name);
  const masks: Kit['masks'] = {
    all: mask(() => 1),
    upper: mask((name) => (isLeg(name) || name === 'pelvis' ? 0 : name === 'spine_01' ? 0.6 : 1)),
    right: mask((name) => (isArm(name, 'r') ? 1 : name === 'spine_03' ? 0.5 : 0)),
    left: mask((name) => (isArm(name, 'l') ? 1 : 0)),
    head: mask((name) => (['neck', 'head', 'jaw'].includes(name) ? 1 : name.startsWith('spine') ? 0.5 : 0)),
    walk: mask((name) => (isArm(name) ? 0 : 1)),
    arms: mask((name) => (isArm(name) ? 1 : 0)),
    carton: mask((name) => (isArm(name) ? 1 : name.startsWith('spine') ? 0.8 : 0)),
  };
  const strides = new Map<string, Stride>();
  const rows = new Map<string, FootRows>();
  const grips = new Map<string, Vector3>();
  const figureOf = (who: string) => cast.figures[who] as Figure;
  const read = newFooting();

  function rowsOf(who: string, clip: Clip): FootRows {
    const key = `${who} ${clip.hips}`;
    let found = rows.get(key);
    if (found) return found;
    found = new Float32Array(clip.frames * 2 * PER_FOOT);
    for (let frame = 0; frame < clip.frames; frame++) {
      puppet.begin(figureOf(who));
      puppet.play(clip, frame);
      puppet.settle();
      (['l', 'r'] as const).forEach((side, k) => {
        const { x, z, turn, pitch, toes, lift } = puppet.readFoot(side, read);
        found?.set([x, z, turn, pitch, toes, lift], (frame * 2 + k) * PER_FOOT);
      });
    }
    rows.set(key, found);
    return found;
  }

  return {
    cast, puppet, masks,
    stride(who, name) {
      const key = `${who} ${name}`;
      let found = strides.get(key);
      if (!found) strides.set(key, (found = strideOf(cast, puppet, figureOf(who), cast.clips[name] as Clip)));
      return found;
    },
    feetAt(who, clip, frame, target) {
      const all = rowsOf(who, clip);
      const from = Math.floor(frame);
      const to = clip.loop ? (from + 1) % clip.frames : Math.min(from + 1, clip.frames - 1);
      const part = frame - from;
      const number = (k: number, side: number) => (all[(from * 2 + side) * PER_FOOT + k] as number) * (1 - part) + (all[(to * 2 + side) * PER_FOOT + k] as number) * part;
      for (let side = 0; side < 2; side++) {
        const foot = target[side === 0 ? 'l' : 'r'];
        foot.x = number(0, side);
        foot.z = number(1, side);
        foot.turn = number(2, side);
        foot.pitch = number(3, side);
        foot.toes = number(4, side);
        foot.lift = Math.max(0, number(5, side));
      }
    },
    gripAt(clip, frame) {
      const key = `${clip.hips} ${frame}`;
      let found = grips.get(key);
      if (!found) {
        puppet.begin(puppet.figure);
        puppet.play(clip, frame);
        puppet.settle();
        const { hand, grip } = puppet.arms.r;
        found = grip.clone().applyQuaternion(puppet.plain.turns[hand] as never).add(puppet.plain.places[hand] as Vector3);
        grips.set(key, found);
      }
      return found;
    },
  };
}
