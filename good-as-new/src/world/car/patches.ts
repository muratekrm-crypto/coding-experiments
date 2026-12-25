/**
 * Every patch on one car, as its own hands left it. What the rules say about a patch is how well it holds and
 * what has used it up. What it looks like is made from how it was put on, turn by turn, and gets older with it.
 *
 *     const patches = new Patches(stage, view, cars.cars.keklik, 'cream');
 *     patches.show(car, signals, dt);          // every frame, after `view.update`
 *     patches.react(event);                    // whatever the game says about this car
 *     patches.done('hose_top', handwork);      // this is how it was put on
 *     patches.under('hose_top', handwork);     // somebody is at it just now
 *     patches.keep(); patches.stand(kept);     // for a save
 */
import { Mesh, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { materials } from '../../content/materials.ts';
import type { CarSpec, CarState, GameEvent, PatchState, PlaceKind, Signals, SlotId } from '../../sim/index.ts';
import type { Stage } from '../render/stage.ts';
import { ageOf, FRESH, lookOf } from './patches/age.ts';
import type { Age } from './patches/age.ts';
import { layBed, spotsOf, Strung } from './patches/beds.ts';
import type { Spot } from './patches/beds.ts';
import { leavesStain } from './patches/dabs.ts';
import { handworkFrom, somebodys } from './patches/handwork.ts';
import type { Handwork } from './patches/handwork.ts';
import { restOf, shapeOf } from './patches/shape.ts';
import type { Where } from './patches/shape.ts';
import { clamp } from './sums.ts';
import type { CarView } from './view.ts';

/** Seconds that its end takes, by what ends it. */
const ENDS = { heat: 5, pressure: 0.35, water: 3.5, petrol: 3.5, oil: 2.6, shaking: 0.5 } as const;
/** Seconds a hose needs until it has settled to another pressure. */
const SETTLES = 1.2;
/** Metres from its middle to where it can still be seen from, from the other end of the shop. */
const FAR = 9;

/** What a save keeps of it. The rules keep the rest. */
export interface KeptPatches {
  readonly done: Readonly<Record<SlotId, unknown>>;
  readonly rests: Readonly<Record<SlotId, unknown>>;
  /** What somebody was at. */
  readonly under: Readonly<Record<SlotId, unknown>>;
}

interface Shown {
  readonly slot: SlotId;
  mesh: Mesh<BufferGeometry> | null;
  /** The pulleys it was laid round, as they stood then. */
  wheels: Where['wheels'];
  /** What it was made from. */
  key: string;
  work: Handwork | null;
  /** How far its end has got, for whoever saw it begin. */
  ends: number;
  gone: boolean;
}

export class Patches {
  readonly #stage: Stage;
  readonly #view: CarView;
  readonly #spec: CarSpec;
  readonly #name: string;
  readonly #done = new Map<SlotId, Handwork>();
  readonly #rests = new Map<SlotId, Handwork>();
  readonly #under = new Map<SlotId, Handwork>();
  readonly #shown = new Map<string, Shown>();
  readonly #spots = new Map<SlotId, readonly Spot[]>();
  readonly #strung = new Map<SlotId, Strung>();
  readonly #where = new Map<string, { key: string; where: Where }>();
  /** How tight and how full the hoses are, in steps, and how long that has been so. */
  #hoses = { key: '', since: 0 };
  /** Meshes made in this frame. One is enough, or somebody notices. */
  #made = 0;

  constructor(stage: Stage, view: CarView, spec: CarSpec, name: string) {
    [this.#stage, this.#view, this.#spec, this.#name] = [stage, view, spec, name];
  }

  // ---- What hands say

  /** Somebody has put it on, and this is how. */
  done(slot: SlotId, work: Handwork): void {
    this.#done.set(slot, work);
    this.#under.delete(slot);
    this.#rests.delete(slot);
  }

  /** How the one that is there was put on. */
  workOn(slot: SlotId): Handwork | null {
    return this.#done.get(slot) ?? null;
  }

  /** Somebody is at it just now, or has only gone for a tea. Null: they have given up. */
  under(slot: SlotId, work: Handwork | null): void {
    if (work === null) this.#under.delete(slot);
    else this.#under.set(slot, work);
  }

  /** What was begun and not finished. */
  get begun(): ReadonlyMap<SlotId, Handwork> {
    return this.#under;
  }

  /** What is still there of one that is gone. */
  get rests(): ReadonlyMap<SlotId, Handwork> {
    return this.#rests;
  }

  /** A cloth has been over it. */
  wiped(slot: SlotId): void {
    this.#rests.delete(slot);
  }

  react(event: GameEvent): void {
    if (event.type === 'patch.failed') {
      const shown = this.#shown.get(event.slot);
      if (shown !== undefined) shown.ends = 0;
    } else if (event.type === 'patch.off') {
      const work = this.#done.get(event.slot);
      this.#done.delete(event.slot);
      if (work !== undefined && leavesStain(work.stuff, 1)) this.#rests.set(event.slot, work);
    } else if (event.type === 'part.fitted' || event.type === 'part.taken') {
      for (const map of [this.#done, this.#rests, this.#under]) map.delete(event.slot);
    } else if (event.type === 'part.cleaned') this.#rests.delete(event.slot);
  }

  // ---- What there is to put something on

  spots(slot: SlotId): readonly Spot[] {
    let found = this.#spots.get(slot);
    if (found === undefined) {
      const part = this.#view.part(slot);
      this.#spots.set(slot, found = part === null ? [] : spotsOf(part, slot));
    }
    return found;
  }

  /** What something hangs on that is put there: the part, wherever it is, or for a link the place where it was. */
  on(slot: SlotId, place: PlaceKind): Object3D | null {
    if (place !== 'link' || !this.spots(slot).some((one) => one.place === place)) return this.#view.part(slot);
    let strung = this.#strung.get(slot);
    if (strung === undefined) this.#strung.set(slot, strung = new Strung(this.#view, slot));
    return strung.node;
  }

  /** What one finds under one's fingers there. Null if nothing can be put there. */
  bed(slot: SlotId, place: PlaceKind, way: Handwork['way']): Where | null {
    const spot = this.spots(slot).find((one) => one.place === place);
    const part = this.on(slot, place);
    if (spot === undefined || part === null) return null;
    const wheels = place === 'link' ? this.#strung.get(slot)!.wheels : null;
    const name = `${slot} ${place} ${way === 'stuff' ? way : ''}`;
    const key = this.#bends(slot) ? this.#hoses.key : '';
    const known = this.#where.get(name);
    if (known !== undefined && known.key === key && known.where.wheels === wheels) return known.where;
    const beds = layBed(this.#view, part, spot, way);
    const where: Where = {
      ...beds, down: beds.bed.down, ends: spot.to === null ? null : [spot.at, spot.to], wheels,
    };
    this.#where.set(name, { key, where });
    return where;
  }

  #bends(slot: SlotId): boolean {
    return this.#spec.slots[slot]?.around.pressure?.of === 'coolant';
  }

  /** Rubber full of hot water is thicker than empty rubber, and whatever lies round it has to know. */
  #feel({ live: { water }, fluids: { coolant } }: CarState, dt: number): void {
    const key = `${Math.round(clamp(water / this.#spec.cooling.opens, 0, 1.25) * 4)} ${Math.round(clamp((coolant.level - 0.3) / 0.45) * 5)}`;
    const { since } = this.#hoses;
    if (key === this.#hoses.key.replace(/ (on|there)$/, '')) {
      this.#hoses.since += dt;
      if (since < SETTLES && this.#hoses.since >= SETTLES) this.#hoses.key = `${key} there`;
    } else this.#hoses = { key: this.#hoses.key === '' ? `${key} there` : `${key} on`, since: this.#hoses.key === '' ? SETTLES : 0 };
  }

  // ---- Every frame

  show(car: CarState, { belt, rpm }: Signals, dt: number): void {
    this.#feel(car, dt);
    this.#made = 0;
    for (const [slot, { patch }] of Object.entries(car.parts)) {
      const under = this.#under.get(slot);
      if (patch === null && under === undefined) {
        this.#drop(slot);
        continue;
      }
      const work = under ?? this.#workOf(slot, patch!);
      const shown = this.#of(slot);
      const age = under !== undefined || patch === null ? FRESH : this.#ageOf(shown, patch, dt);
      const over = under !== undefined || patch === null || patch.tie === null ? undefined : { ...age, old: 1 - patch.tie.life, gone: patch.tie.life > 0 ? null : { why: 'shaking' as const, t: 1 } };
      const where = this.bed(slot, work.place, work.way);
      if (where === null) continue;
      const runs = where.wheels !== null ? { turns: belt.turns, slip: belt.slip, tension: belt.tension, speed: (rpm / 60) * (1 - belt.slip) } : undefined;
      const moves = runs !== undefined && (runs.speed > 0.02 || shown.key === '');
      const key = `${this.#where.get(`${slot} ${work.place} ${work.way === 'stuff' ? work.way : ''}`)!.key} ${lookOf(age)} ${over === undefined ? '' : lookOf(over)}`;
      if (!moves && key === shown.key && work === shown.work && where.wheels === shown.wheels) continue;
      // Nobody minds if something that takes weeks takes a frame more.
      if (under === undefined && !moves && shown.key !== '' && age.gone === null && this.#made > 0) continue;
      [shown.key, shown.work, shown.wheels] = [key, work, where.wheels];
      this.#made++;
      this.#put(shown, work.place, shapeOf(work, where, { age, over, runs }, shown.mesh?.geometry ?? null));
    }
    for (const [slot, work] of this.#rests) this.#rest(slot, work);
    for (const [name, { mesh, slot }] of this.#shown) {
      if (name.startsWith('rest ') && !this.#rests.has(slot)) this.#drop(name);
      if (mesh !== null) mesh.visible = this.#view.detail === 'near' && this.#near(mesh);
    }
  }

  #near(mesh: Object3D): boolean {
    return at.setFromMatrixPosition(mesh.matrixWorld).distanceToSquared(this.#stage.camera.position) < FAR * FAR;
  }

  #ageOf(shown: Shown, patch: PatchState, dt: number): Age {
    if (patch.life > 0) [shown.gone, shown.ends] = [false, 1];
    const age = ageOf(patch, materials[patch.material]?.sets, 1);
    if (age.gone === null) return age;
    shown.gone = true;
    shown.ends = Math.min(1, shown.ends + dt / ENDS[age.gone.why]);
    return { ...age, gone: { why: age.gone.why, t: shown.ends } };
  }

  /** Nobody saw whoever did this. But one sees how they did it. */
  #workOf(slot: SlotId, { material, place, care, tie }: PatchState): Handwork {
    const known = this.#done.get(slot);
    if (known !== undefined && known.stuff === material && known.place === place) return known;
    const { bed, hurt } = this.bed(slot, place, 'smear') ?? { bed: null, hurt: { u: 0 } };
    const work = somebodys({
      stuff: material, place, care, tie: tie?.material, name: `${this.#name} ${slot} ${material}`, at: hurt.u,
      ...(bed !== null && bed.round && { reach: clamp((bed.high - bed.low) / 2.4, 0.012, 0.03), wide: WIDE[material] ?? 0.018 }),
    });
    this.#done.set(slot, work);
    return work;
  }

  #rest(slot: SlotId, work: Handwork): void {
    const shown = this.#of(`rest ${slot}`, slot);
    if (shown.work === work || this.#made > 0) return;
    const where = this.bed(slot, work.place, work.way);
    if (where === null) return;
    shown.work = work;
    this.#made++;
    if (work.place !== 'link') this.#put(shown, work.place, restOf(work, where, FRESH));
  }

  #of(name: string, slot: SlotId = name): Shown {
    let shown = this.#shown.get(name);
    if (shown === undefined) this.#shown.set(name, shown = { slot, mesh: null, key: '', work: null, wheels: null, ends: 1, gone: false });
    return shown;
  }

  #put(shown: Shown, place: PlaceKind, geometry: BufferGeometry): void {
    const on = this.on(shown.slot, place)!;
    if (shown.mesh !== null) {
      if (shown.mesh.parent !== on) on.add(shown.mesh);
      shown.mesh.geometry = geometry;
      return;
    }
    const mesh = new Mesh(geometry, this.#stage.materials.set({ twoSided: true }));
    mesh.name = `patch on ${shown.slot}`;
    // What one points at is the part, whatever is wound round it.
    mesh.raycast = () => {};
    this.#stage.join(mesh);
    on.add(mesh);
    shown.mesh = mesh;
  }

  #drop(name: string): void {
    const shown = this.#shown.get(name);
    if (shown === undefined) return;
    shown.mesh?.removeFromParent();
    shown.mesh?.geometry.dispose();
    this.#shown.delete(name);
  }

  /** The mesh of a patch, for whoever wants to point at it. */
  meshOn(slot: SlotId): Mesh<BufferGeometry> | null {
    return this.#shown.get(slot)?.mesh ?? null;
  }

  // ---- Saves

  keep(): KeptPatches {
    return { done: Object.fromEntries(this.#done), rests: Object.fromEntries(this.#rests), under: Object.fromEntries(this.#under) };
  }

  stand(kept: Partial<KeptPatches> | undefined): void {
    for (const name of [...this.#shown.keys()]) this.#drop(name);
    for (const [map, from] of [[this.#done, kept?.done], [this.#rests, kept?.rests], [this.#under, kept?.under]] as const) {
      map.clear();
      for (const [slot, one] of Object.entries(from ?? {})) {
        const work = handworkFrom(one);
        if (work !== null) map.set(slot, work);
      }
    }
    this.#where.clear();
  }

  /** The car goes home, and somebody else gets its body. */
  dispose(): void {
    for (const name of [...this.#shown.keys()]) this.#drop(name);
    for (const { node } of this.#strung.values()) node.removeFromParent();
    this.#strung.clear();
  }
}

/** Metres that a turn is wide, for whoever did this without us. */
const WIDE: Readonly<Record<string, number>> = { tape: 0.0185, tube: 0.029, tights: 0.026, foil: 0.037, card: 0.056, wire: 0.004, rope: 0.007, tie: 0.005 };
const at = new Vector3();
