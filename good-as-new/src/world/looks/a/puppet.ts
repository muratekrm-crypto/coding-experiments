/**
 * Moves a person like a puppet: a new pose twelve times a second and nothing in between. What moves
 * is made of the poses of the pack, so every one of the twenty people gets it for nothing.
 */
import { SkinnedMesh } from 'three';
import type { BufferGeometry, Mesh, PerspectiveCamera } from 'three';
import type { SceneMaterial } from '../../render/materials.ts';
import type { Model } from '../../render/model.ts';
import { furred } from './fibres.ts';
import { freeHem } from './hem.ts';
import type { Reach } from './reach.ts';
import { Twos, luck } from './twos.ts';

/** Where somebody goes, and how many poses it takes to get there. */
export interface Cue {
  /** A pose of the pack, or `reach` for the arm that puts something down. */
  pose: string;
  /** How much of it, 0..1. */
  to: number;
  over: number;
}

const REACH = 'reach';
/** From how far away loose wool is still drawn, metres. */
const WOOL_SEEN = 5;

/** An animator eases in and out, and lets a movement go a hair too far before it settles. */
const eased = (t: number): number => {
  const s = t * t * (3 - 2 * t);
  return s + 0.045 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * s;
};

export class Puppet {
  readonly model: Model;
  readonly #twos = new Twos();
  readonly #wool: Mesh[] = [];
  readonly #going = new Map<string, { from: number; to: number; since: number; over: number; now: number }>();
  readonly #breath: number;
  readonly #seed: number;
  /** An arm that goes somewhere no pose of the pack does. Cue it as the pose `reach`. */
  arm: Reach | null = null;
  #step = 0;

  /** `rest` is the pose somebody is in at the beginning, `breath` how many poses lie between two breaths. */
  constructor(model: Model, { seed = 1, breath = 46, rest = 'calm' }: { seed?: number; breath?: number; rest?: string } = {}) {
    this.model = model;
    this.#seed = seed;
    this.#breath = breath;
    this.#going.set(rest, { from: 1, to: 1, since: 0, over: 1, now: 1 });
    const skins: SkinnedMesh<BufferGeometry, SceneMaterial>[] = [];
    model.traverse((child) => {
      if (child instanceof SkinnedMesh) skins.push(child as SkinnedMesh<BufferGeometry, SceneMaterial>);
    });
    skins.forEach((mesh, i) => {
      freeHem(model, mesh);
      const hair = furred(mesh, seed + i);
      if (hair !== null) this.#wool.push(hair);
    });
    this.#pose(0);
  }

  /** Starts to go somewhere. Poses not named stay what they are. */
  cue({ pose, to, over }: Cue): void {
    const now = this.#going.get(pose)?.now ?? 0;
    this.#going.set(pose, { from: now, to, since: this.#step, over: Math.max(1, over), now });
  }

  pass(dt: number): void {
    this.#twos.pass(dt, (step) => this.#pose(step));
  }

  #pose(step: number): void {
    this.#step = step;
    this.arm?.relax();
    for (const [pose, way] of this.#going) {
      way.now = way.from + (way.to - way.from) * eased(Math.min(1, (step - way.since) / way.over));
      if (pose !== REACH) this.model.pose(pose, way.now);
    }
    // In quickly, out slowly, then a rest. A puppet that only holds still looks dead.
    const t = (step % this.#breath) / this.#breath;
    const breath = t < 0.35 ? 0.5 - 0.5 * Math.cos((t / 0.35) * Math.PI) : t < 0.85 ? 0.5 + 0.5 * Math.cos(((t - 0.35) / 0.5) * Math.PI) : 0;
    this.model.pose('breathe_in', breath);
    this.model.pose('blink', this.#blink(step));
    this.arm?.bend(this.#going.get(REACH)?.now ?? 0);
  }

  /** Shut for two poses, half open for one. Every two to five seconds, now and then twice. */
  #blink(step: number): number {
    const span = 38;
    const round = Math.floor(step / span);
    const at = Math.floor(luck(round, this.#seed) * (span - 14)) + 2;
    const since = [step - round * span - at, step - round * span - at - (luck(round, this.#seed + 9) > 0.7 ? 6 : 1000)];
    return since.some((s) => s === 0 || s === 1) ? 1 : since.some((s) => s === 2) ? 0.45 : 0;
  }

  /** Loose wool only where it can be seen. */
  refine(camera: PerspectiveCamera, fine: boolean): void {
    const near = fine && camera.position.distanceTo(this.model.position) < WOOL_SEEN;
    for (const hair of this.#wool) hair.visible = near;
  }
}
