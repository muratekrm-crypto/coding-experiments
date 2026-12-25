/**
 * Does one of the acts to a car and writes down only what there is to be seen of the hand and of what it touches.
 */
import { Euler, Mesh, Vector3 } from 'three';
import type { BufferAttribute, Object3D } from 'three';
import type { Limb } from '../../../src/hands/limb.ts';
import { Soaping } from '../../../src/hands/verbs/spray.ts';
import { STEP } from '../../../src/sim/index.ts';
import type { Game } from '../../../src/sim/index.ts';
import type { Act } from './acts.ts';
import { arrived } from './lab.ts';
import type { Lab } from './lab.ts';

/** Four places on the edge of the fan, in metres from its middle. */
const EDGE = [[0, 0.15], [0.15, 0], [0, -0.15], [-0.15, 0]] as const;

/** Metres from the tip of the thumb to that of the ring finger. */
function open({ hand: { mesh } }: Limb): number {
  const [thumb, ring] = ['thumb3', 'ring3'].map((name) => new Vector3().setFromMatrixPosition(mesh.skeleton.bones.find((bone) => bone.name.endsWith(name))!.matrixWorld)) as [Vector3, Vector3];
  return thumb.distanceTo(ring);
}

/** What one sees while it happens: the largest value of everything, and how it went. */
export class Eye {
  readonly all = new Map<string, number[]>();
  readonly #l: Lab;
  readonly #was = new Map<Limb, Vector3>();
  readonly #belt: BufferAttribute;
  readonly #taut: Float32Array;
  readonly #pulley: Object3D;
  readonly #fan: Object3D;
  #angle: number | null = null;
  #stood: readonly Vector3[] | null = null;

  constructor(l: Lab) {
    this.#l = l;
    this.#belt = (l.view.part('belt')!.getObjectByName('belt') as Mesh).geometry.getAttribute('position') as BufferAttribute;
    this.#taut = Float32Array.from(this.#belt.array);
    this.#pulley = l.view.root.getObjectByName('alternator_pulley')!;
    this.#fan = l.view.part('fan')!;
  }

  put(name: string, value: number): void {
    const list = this.all.get(name);
    if (list === undefined) this.all.set(name, [value]);
    else list.push(value);
  }

  look(): void {
    const { work, rules, senses } = this.#l;
    for (const limb of Object.values(work.limbs)) {
      const [at, was] = [limb.drawn?.wrist, this.#was.get(limb)];
      if (at === undefined) this.#was.delete(limb);
      else {
        if (was !== undefined) this.put('hand mm', at.distanceTo(was) * 1000);
        this.#was.set(limb, at);
        // How far a fist is open: what gives in it lets the fingers come together.
        if (limb.hand.tight > 0 || work.busy) this.put('fist mm', open(limb) * 1000);
      }
    }
    if (!rules.car.live.running) {
      let deep = 0;
      for (let i = 0; i < this.#taut.length; i += 3) deep = Math.max(deep, Math.hypot(this.#belt.array[i]! - this.#taut[i]!, this.#belt.array[i + 1]! - this.#taut[i + 1]!));
      this.put('belt mm', deep * 1000);
      // How far it is from where it was a picture ago, whichever way round.
      const angle = new Euler().setFromQuaternion(this.#pulley.quaternion, 'ZXY').z;
      if (this.#angle !== null) this.put('pulley deg', Math.abs(((angle - this.#angle) * 180 / Math.PI + 540) % 360 - 180));
      this.#angle = angle;
      // The edge of the fan, against where it stood when somebody came. All round, for it leans about one line and stays put along that.
      const edge = EDGE.map(([x, y]) => this.#fan.localToWorld(new Vector3(x, y, 0)));
      const stood = (this.#stood ??= edge);
      this.put('fan mm', Math.max(...edge.map((at, i) => at.distanceTo(stood[i]!))) * 1000);
    }
    const { foam } = senses.bottles.find((one): one is Soaping => one instanceof Soaping)!;
    this.put('foam', foam.pops.length + foam.gulps.length);
    this.put('pale', Math.max(...Object.values(work.limbs).map(({ hand }) => hand.tight)));
    this.put('rpm', rules.car.live.mean.rpm);
    this.put('tea mm', senses.tea.high);
  }

  most(name: string): number {
    return Math.max(...(this.all.get(name) ?? [0]));
  }

  sum(name: string): number {
    return (this.all.get(name) ?? []).reduce((sum, value) => sum + value, 0);
  }

  mean(name: string): number {
    const list = this.all.get(name) ?? [0];
    return list.reduce((sum, value) => sum + value, 0) / list.length;
  }
}

/** Takes, puts back, or lets go of a tool where it lies. */
function tap(l: Lab, name: string): void {
  l.go(name);
  l.browser.down();
  l.frame();
  l.browser.up();
  l.step(0.7);
}

export function comes(act: Act, cause: string | null, seed = 5): Game {
  const game = arrived(cause, { seed, runs: act.warm ?? 0 });
  const car = game.state.cars['car']!;
  if (act.off !== undefined) car.parts[act.off]!.fitted = false;
  if (act.loose !== undefined) car.bolts[act.loose]!.turn = 0.2;
  if (act.rev !== undefined) game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'rev', aim: act.rev });
  if (act.stopped) game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'stop' });
  for (let t = 0; t < 2; t += STEP) game.tick(STEP);
  game.drain();
  return game;
}

export interface Felt {
  readonly eye: Eye;
  readonly notes: string;
  /** Both ears, where the lab is a loud one. */
  readonly sound: readonly [Float32Array, Float32Array];
}

/** Goes there with what it takes, and stops right before the press. */
export function nears(l: Lab, act: Act): void {
  if (act.tool !== undefined) tap(l, act.tool);
  // On the way there a spanner may have come up for every bolt it passed. That has to have rung out.
  l.go(act.place);
  l.step(0.6);
  // One looks where one points, and then it is no longer quite there.
  l.go(act.place, 0.1);
  l.step(0.1);
}

/** Does it to the car that is there, and says what was to be seen and heard of it, from the press until a moment after it. */
export function feels(l: Lab, act: Act): Felt {
  nears(l, act);
  l.take();
  l.work.notes.length = 0;
  const eye = new Eye(l);
  l.each.push(() => eye.look());
  l.browser.down();
  l.step(act.hold);
  if (act.pull !== undefined) {
    const [x, y, seconds, stays] = act.pull;
    const from = [l.browser.x, l.browser.y] as const;
    l.moveTo(from[0] + x, from[1] + y, seconds);
    if (act.back === true) l.moveTo(from[0] - x, from[1] - y, stays / 2);
    l.step(act.back === true ? stays / 2 : stays);
  }
  l.browser.up();
  l.step(0.8);
  l.each.length = 0;
  const felt = { eye, sound: l.take(), notes: l.work.notes.map(({ what, on }) => `${what} ${on}`).join('; ') };
  if (act.tool !== undefined) tap(l, act.tool);
  if (l.verbs.tool !== null) throw new Error(`${act.act}: ${l.verbs.tool} is still in the hand`);
  return felt;
}

/** The same with a car that comes for it. */
export function feel(l: Lab, act: Act, cause: string | null, seed = 5): Felt {
  l.swap(comes(act, cause, seed));
  return feels(l, act);
}
