/**
 * The bonnet. It rests on its stay until somebody shuts it: up a little, so that the stay can swing
 * out of its hole, then down on its hinges, and the last hand's breadth it falls by itself. The way
 * up ends on the stay again.
 */
import { Mesh, Object3D, Quaternion } from 'three';
import type { Model } from '../../../hands/model.ts';
import { mergeStill } from '../../render/merge.ts';
import { SHOWN_LATER } from '../../render/model.ts';
import type { SceneMaterial } from '../../render/materials.ts';
import { UNPAINTED } from '../../render/palette.ts';
import type { Stage } from '../../render/stage.ts';

/** What of a body belongs to it. */
export const LID_NODES = ['door:bonnet', 'door:stay'] as const;

/** Somebody who hears it, and somebody who feels it. */
export interface LidHeard {
  latch(): void;
  /** Every frame while it moves. */
  lift(speed: number): void;
  stay(): void;
  drop(height: number): void;
}

interface Key {
  readonly at: number;
  /** How far up the sheet is, 1 on its stay, and how far the stay is swung out. */
  readonly sheet: number;
  readonly stay: number;
}

/** From here on it falls. */
const FALLS = 0.085;
const DOWN: readonly Key[] = [
  { at: 0, sheet: 1, stay: 1 }, { at: 0.2, sheet: 1.045, stay: 0.9 }, { at: 0.42, sheet: 0.97, stay: 0.1 },
  { at: 0.52, sheet: 0.86, stay: 0 }, { at: 0.98, sheet: FALLS, stay: 0 },
];
const UP: readonly Key[] = [
  { at: 0, sheet: 0, stay: 0 }, { at: 0.12, sheet: 0.03, stay: 0 }, { at: 0.26, sheet: 0.05, stay: 0 }, { at: 0.9, sheet: 1.045, stay: 0 },
  { at: 1.2, sheet: 1.045, stay: 1 }, { at: 1.36, sheet: 1, stay: 1 },
];
/** Seconds it falls, and how high it jumps once more. */
const FALL = 0.1;
const JUMP = { high: 0.011, long: 0.09 } as const;
/** Radians from one end to the other, for how loud the hinges are. */
const WIDE = 1;

function along(keys: readonly Key[], t: number): { sheet: number; stay: number } {
  const next = keys.findIndex(({ at }) => at > t);
  if (next < 0) return keys.at(-1)!;
  const [a, b] = [keys[Math.max(0, next - 1)]!, keys[next]!];
  const share = b.at === a.at ? 1 : (t - a.at) / (b.at - a.at);
  const s = share * share * (3 - 2 * share);
  return { sheet: a.sheet + (b.sheet - a.sheet) * s, stay: a.stay + (b.stay - a.stay) * s };
}

/** Where sheet and stay are, and nothing else, so that it can be tried without a picture. */
export class Swing {
  sheet = 1;
  stay = 1;
  #way: { readonly down: boolean; t: number; readonly rung: Set<string> } | null = null;
  readonly #heard: LidHeard;

  constructor(heard: LidHeard) {
    this.#heard = heard;
  }

  get moves(): boolean {
    return this.#way !== null;
  }

  get shut(): boolean {
    return this.sheet === 0 && this.#way === null;
  }

  /** It is on its way down. */
  get down(): boolean {
    return this.#way?.down === true;
  }

  /** `atOnce` for what was like that before anybody looked. */
  go(down: boolean, atOnce = false): void {
    if (atOnce) {
      this.#way = null;
      this.sheet = this.stay = down ? 0 : 1;
    } else if (this.#way === null && this.shut !== down) this.#way = { down, t: 0, rung: new Set() };
  }

  #once(name: string, what: () => void): void {
    if (this.#way!.rung.has(name)) return;
    this.#way!.rung.add(name);
    what();
  }

  /** True in the frame in which it comes to rest. */
  step(dt: number): boolean {
    const way = this.#way;
    if (way === null || dt <= 0) return false;
    way.t += dt;
    const { t, down } = way;
    const before = this.sheet;
    const heard = this.#heard;
    const keys = down ? DOWN : UP;
    const end = keys.at(-1)!.at;
    if (t < end) Object.assign(this, along(keys, t));
    if (down) {
      this.#once('stay', () => heard.stay());
      if (t >= end) {
        this.stay = 0;
        const fallen = Math.min(1, (t - end) / FALL);
        this.sheet = FALLS * (1 - fallen * fallen);
        if (fallen === 1) {
          this.#once('drop', () => heard.drop(0.5));
          const jumps = (t - end - FALL) / JUMP.long;
          this.sheet = jumps < 1 ? JUMP.high * 4 * jumps * (1 - jumps) : 0;
          if (jumps >= 1) this.#way = null;
        }
      }
    } else {
      this.#once('latch', () => heard.latch());
      if (t >= 1.24) this.#once('stay', () => heard.stay());
      if (t >= end) {
        this.sheet = this.stay = 1;
        this.#way = null;
      }
    }
    if (this.#way !== null && !way.rung.has('drop')) heard.lift((Math.abs(this.sheet - before) * WIDE) / dt);
    return this.#way === null;
  }
}

export class Lid extends Swing {
  /** For whoever puts a hand on it: the middle of its front edge, from below. */
  readonly edge = new Object3D();
  readonly #stage: Stage;
  readonly #parts: readonly { readonly object: Object3D; readonly open: Quaternion; readonly shut: Quaternion }[];

  /** `body` is posed as it stands in the shop, and `leave` names what isn't drawn. */
  constructor(stage: Stage, body: Model, paint: SceneMaterial, heard: LidHeard, leave: ReadonlySet<string> = new Set()) {
    super(heard);
    this.#stage = stage;
    const shut = body.turns('closed');
    this.#parts = LID_NODES.map((name) => {
      const node = body.node(name);
      const names = body.below(name).filter((one) => !leave.has(one) && !SHOWN_LATER.test(one));
      const object = new Object3D();
      object.name = name;
      object.position.setFromMatrixPosition(node.matrixWorld);
      const mesh = new Mesh(mergeStill(body.parts(names, node).map((part) => ({ ...part, slots: UNPAINTED })), stage.book), paint);
      mesh.name = `${name} still`;
      object.add(mesh);
      const closed = shut.get(node);
      if (closed === undefined) throw new Error(`The pose "closed" says nothing about "${name}"`);
      return { object, open: node.quaternion.clone(), shut: closed };
    });
    this.edge.position.set(0, 0, -1.2);
    this.#parts[0]!.object.add(this.edge);
    this.#hang(true);
  }

  override go(down: boolean, atOnce = false): void {
    super.go(down, atOnce);
    this.#hang(!this.moves);
  }

  override step(dt: number): boolean {
    if (!this.moves) return false;
    const rests = super.step(dt);
    if (rests) this.#hang(true);
    else this.#turn();
    return rests;
  }

  #turn(): void {
    const shares = [this.sheet, this.stay];
    this.#parts.forEach(({ object, open, shut }, i) => {
      // A hair further than its stay it goes, too.
      const share = shares[i]!;
      object.quaternion.copy(shut).slerp(open, Math.min(1, share));
      if (share > 1) object.quaternion.multiply(new Quaternion().slerp(shut.clone().invert().multiply(open), share - 1));
      object.updateMatrixWorld(true);
    });
  }

  /** While it moves its shadow is drawn in every picture, and afterwards once. */
  #hang(still: boolean): void {
    this.#turn();
    for (const { object } of this.#parts) this.#stage.join(object, { still, mirrored: true });
  }
}
