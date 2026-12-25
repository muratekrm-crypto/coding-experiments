/**
 * Whatever opens: doors on their hinges and drawers in their runners. The packs say how, by the
 * properties `axis` and `open` (degrees), or `slide` and `open` (metres).
 */
import { Quaternion, Vector3 } from 'three';
import type { Box3, Object3D } from 'three';
import type { Foley } from '../../audio/foley.ts';
import { Spring } from '../camera/motion.ts';
import { boxOf } from './things.ts';
import type { Model } from '../render/model.ts';

type Props = { axis?: readonly [number, number, number]; slide?: readonly [number, number, number]; open?: number; unit?: string };

/** Seconds a door and a drawer take. */
const TAKES = { door: 1.1, drawer: 0.5 } as const;

export class Swing {
  readonly name: string;
  readonly node: Object3D;
  /** Where it is now. */
  readonly box: Box3;
  /** 0 is shut, 1 as far open as it goes. */
  goal = 0;
  readonly #kind: 'door' | 'drawer';
  readonly #way: Vector3;
  readonly #far: number;
  readonly #at: Vector3;
  readonly #turn: Quaternion;
  readonly #share: Spring;
  readonly #middle = new Vector3();

  constructor(node: Object3D, { axis, slide, open = 0 }: Props) {
    this.name = node.name;
    this.node = node;
    this.box = boxOf(node);
    this.#kind = slide === undefined ? 'door' : 'drawer';
    this.#way = new Vector3(...(slide ?? axis ?? [0, 1, 0]));
    this.#far = slide === undefined ? (open * Math.PI) / 180 : open;
    this.#at = node.position.clone();
    this.#turn = node.quaternion.clone();
    this.#share = new Spring(0, TAKES[this.#kind]);
  }

  get share(): number {
    return this.#share.value;
  }

  /** `at once`: as a save says. */
  set(share: number): void {
    this.goal = share;
    this.#share.set(share);
    this.#show();
  }

  use(foley: Foley): void {
    this.goal = this.goal > 0.5 ? 0 : 1;
    if (this.#kind === 'door' && this.goal === 1 && this.share < 0.02) foley.door.open(this.#here());
  }

  step(dt: number, foley: Foley): void {
    const before = this.share;
    if (before === this.goal && this.#share.velocity === 0) return;
    this.#share.step(dt, this.goal);
    const there = Math.abs(this.share - this.goal) < 0.004;
    if (there) this.#share.set(this.goal);
    this.#show();
    const speed = Math.abs(this.share - before) / Math.max(dt, 1e-4);
    const at = this.#here();
    if (this.#kind === 'door') foley.door.swing(there ? 0 : Math.min(1, speed), at);
    else foley.drawer.slide(there ? 0 : Math.min(1, speed * 0.6), 0.5, at);
    if (!there || this.goal > 0) return;
    if (this.#kind === 'door') foley.door.shut(0.35, at);
    else foley.drawer.shut(0.35, 0.5, at);
  }

  #show(): void {
    const { node } = this;
    if (this.#kind === 'drawer') node.position.copy(this.#way).applyQuaternion(this.#turn).multiplyScalar(this.#far * this.share).add(this.#at);
    else node.quaternion.setFromAxisAngle(this.#way, this.#far * this.share).premultiply(this.#turn);
    boxOf(node, this.box);
  }

  #here(): [number, number, number] {
    return this.node.getWorldPosition(this.#middle).toArray();
  }
}

/** All that open in these models. What the pack opens by nothing stays shut, and the shutter has a chain of its own. */
export function swingsOf(models: readonly Model[]): Swing[] {
  return models.flatMap((model) => model.mould.pack.nodes.flatMap(({ name, props }) => {
    const { open = 0, unit } = props as Props;
    const opens = (name.startsWith('door:') || 'slide' in props) && open !== 0 && unit === undefined;
    return opens ? [new Swing(model.find(name), props as Props)] : [];
  }));
}
