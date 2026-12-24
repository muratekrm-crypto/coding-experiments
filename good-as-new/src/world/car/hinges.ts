/**
 * Doors, bonnet and boot. They swing as heavy as they are, fall shut with a small jump, and the
 * bonnet only stays up on its stay: that has to be swung under it, and folded away before it can
 * come down.
 */
import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Model } from '../render/model.ts';
import { clamp, ease } from './sums.ts';

/** Swings a second when nobody holds it, and how soon that dies down. */
const PACE = { hz: 0.62, dies: 0.82 };
/** How much further than on its stay the bonnet goes up. */
const LIFTED = 1.05;

interface Hinge {
  readonly id: string;
  readonly node: Object3D;
  readonly shut: Quaternion;
  readonly open: Quaternion;
  goal: number;
  now: number;
  speed: number;
}

export class Hinges {
  readonly #all = new Map<string, Hinge>();
  /** Told when something falls shut, and how hard. */
  onShut: ((id: string, hard: number) => void) | null = null;
  /** By how much the bonnet was off its place when it was turned last: it has to get back there, too. */
  #trembled = 0;

  constructor(models: readonly Model[]) {
    for (const model of models) {
      const { nodes, poses } = model.mould.pack;
      nodes.forEach(({ name, rotation, props }, i) => {
        if (!name.startsWith('door:')) return;
        const id = name.slice('door:'.length);
        const rest = new Quaternion(...rotation);
        const { axis, open } = props as { axis?: readonly [number, number, number]; open?: number };
        const pose = (which: string) => poses.get(which)?.get(i);
        const [shut, wide] = [pose('closed'), pose('open')];
        const turned = rest.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(...(axis ?? [0, 1, 0])), ((open ?? 60) * Math.PI) / 180));
        this.#all.set(id, {
          id, node: model.find(name), goal: 0, now: 0, speed: 0,
          shut: shut === undefined ? rest : new Quaternion(...shut),
          // What a pack closes in a pose was modelled open.
          open: wide !== undefined ? new Quaternion(...wide) : shut !== undefined ? rest : turned,
        });
      });
    }
    for (const one of this.#all.values()) turnTo(one, 0);
  }

  get names(): string[] {
    return [...this.#all.keys()].filter((id) => id !== 'stay');
  }

  /** 0 shut, 1 as far as it goes. `at once` for what was like that before anybody looked. */
  open(id: string, share: number, atOnce = false): void {
    const one = this.#all.get(id);
    if (one === undefined || id === 'stay') return;
    one.goal = clamp(share);
    if (!atOnce) return;
    this.#put(one, one.goal);
    const stay = this.#all.get('stay');
    if (id === 'bonnet' && stay !== undefined) this.#put(stay, one.goal >= 0.98 ? 1 : 0);
  }

  isOpen(id: string): number {
    return this.#all.get(id)?.now ?? 0;
  }

  #put(one: Hinge, share: number): void {
    one.now = share;
    one.speed = 0;
    turnTo(one, share);
  }

  /** `shiver`: radians by which the bonnet trembles with the engine. */
  update(dt: number, shiver: number): void {
    const stay = this.#all.get('stay');
    const bonnet = this.#all.get('bonnet');
    if (stay !== undefined && bonnet !== undefined) {
      const up = bonnet.goal >= 0.98 && bonnet.now > 0.97 ? 1 : 0;
      if (stay.now !== up && (up === 1 || bonnet.now > 1.02 || bonnet.now < 0.9)) {
        stay.now = Math.abs(stay.now - up) < 0.004 ? up : ease(stay.now, up, dt, 0.09);
        turnTo(stay, stay.now);
      }
    }
    this.#all.forEach((one) => {
      if (one.id === 'stay') return;
      let { goal } = one;
      // Up over the stay first, whichever way it goes.
      if (one === bonnet && stay !== undefined && (goal >= 0.98 ? stay.now < 0.97 : stay.now > 0.03)) goal = LIFTED;
      if (one.now === goal && one.speed === 0) {
        const trembles = one === bonnet && goal > 0.98 ? shiver : 0;
        if (one === bonnet && trembles !== this.#trembled) turnTo(one, one.now + trembles);
        if (one === bonnet) this.#trembled = trembles;
        return;
      }
      const w = 2 * Math.PI * PACE.hz * (one === bonnet ? 1.25 : 1);
      one.speed += (w * w * (goal - one.now) - 2 * PACE.dies * w * one.speed) * dt;
      one.now += one.speed * dt;
      if (one.now <= 0 && goal === 0) {
        const hard = -one.speed;
        one.now = 0;
        one.speed = hard > 0.35 ? hard * 0.12 : 0;
        if (hard > 0.05) this.onShut?.(one.id, hard);
      } else if (Math.abs(one.now - goal) < 0.0015 && Math.abs(one.speed) < 0.01) {
        one.now = goal;
        one.speed = 0;
      } else if (goal === 0 && one.now < 0.03 && Math.abs(one.speed) < 0.12) one.speed = -0.12;
      turnTo(one, one.now);
    });
  }
}

/** Beyond both ends, too: a bonnet is lifted off its stay. */
function turnTo({ node, shut, open }: Hinge, share: number): void {
  const inside = clamp(share);
  node.quaternion.copy(shut).slerp(open, inside);
  if (share === inside) return;
  over.copy(shut).invert().multiply(open);
  if (over.w < 0) over.set(-over.x, -over.y, -over.z, -over.w);
  const angle = 2 * Math.acos(clamp(over.w));
  const sine = Math.sin(angle / 2);
  if (sine < 1e-6) return;
  axis.set(over.x, over.y, over.z).divideScalar(sine);
  node.quaternion.multiply(over.setFromAxisAngle(axis, angle * (share - inside)));
}
const over = new Quaternion();
const axis = new Vector3();
