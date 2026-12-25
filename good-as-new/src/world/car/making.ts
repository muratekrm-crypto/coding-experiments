/**
 * Puts a car together, one piece after the other, for whoever has a few milliseconds in every frame.
 * What is in it for good is made here, how it looks and moves is up to its `CarView`.
 */
import { Vector3 } from 'three';
import type { Object3D } from 'three';
import type { CarSpec } from '../../sim/index.ts';
import type { Model } from '../render/model.ts';
import type { Stage } from '../render/stage.ts';
import { assemble } from './assembly.ts';
import type { Assembly } from './assembly.ts';
import type { Batch } from './batch.ts';
import { Belt } from './belt.ts';
import type { BeltState, Pulley } from './belt.ts';
import { Curtains } from './curtains.ts';
import { Dress } from './dress.ts';
import { Fittings } from './fittings.ts';
import { Gauges } from './gauges.ts';
import { frameOf, patternOf } from './pattern.ts';
import type { CarModels, Frame, Lot } from './pattern.ts';
import { Rig } from './rig.ts';
import type { Part } from './rig.ts';
import { Spans } from './spans.ts';
import type { Steps } from './steps.ts';
import { Water } from './water.ts';

/** They stay behind when the body goes down on its springs. */
const UNSPRUNG: ReadonlySet<string> = new Set(['wheel', 'disc', 'drum', 'caliper', 'pads', 'shoes', 'cylinder', 'bearing', 'track_rod', 'ball_joint']);

/** The belt that drives pump and alternator. */
export interface Strung {
  readonly belt: Belt;
  readonly part: Part;
  readonly state: BeltState;
}

export interface Making extends Frame {
  readonly rig: Rig;
  readonly made: Assembly;
  readonly dress: Dress;
  readonly curtains: Curtains;
  readonly belt: Strung | null;
  readonly gauges: Gauges;
  readonly fittings: Fittings;
  readonly water: Water | null;
  /** The engine, and where it sits. */
  readonly engine: { readonly node: Object3D; readonly at: Vector3 } | null;
}

/** `wears`: what this one has on of all that its model brings. */
export function* making(stage: Stage, spec: CarSpec, moulds: CarModels, wears: readonly string[]): Steps<Making> {
  const pattern = yield* patternOf(spec, moulds);
  const frame = yield* frameOf(moulds);
  const { root, sprung, models } = frame;
  const rig = new Rig(spec, models, pattern.rests);
  for (const { home, spec: { kind } } of rig.allParts) {
    if (!UNSPRUNG.has(kind) || !models.includes(home.parent as Model)) continue;
    root.add(home.node);
    home.parent = root;
  }
  const curtains = new Curtains(rig, models, spec);
  const engine = rig.node('engine');
  const spans = new Spans(rig, sprung, pattern.courses);
  root.add(spans);
  yield;
  const belt = beltOf(rig, models, spec);
  yield;
  const nodes = models.flatMap((model) => model.mould.pack.nodes.map(({ name }) => ({ model, name, off: !isWorn(model.find(name), wears) })));
  const off = new Set(nodes.flatMap((one) => (one.off ? [one.name] : [])));
  const made = yield* assemble({ materials: stage.materials, rig, spans, models, off }, pattern);
  const dress = new Dress(pattern.sources);
  pattern.plans.forEach(({ paint, lots }, i) => {
    if (paint !== null) dress.add(made.batches[i] as Batch, paint.ground, paint.skins.map((skin, k) => (off.has((lots[k] as Lot).node) ? null : skin)));
  });
  yield;
  const gauges = new Gauges(rig, stage.materials);
  for (const { model, name, off: dark } of nodes) {
    const mesh = name.startsWith('glow:') && !dark ? model.meshOf(name) : null;
    if (mesh !== null) gauges.adopt(name.slice('glow:'.length), mesh, stage.materials.set({ glow: 0 }));
  }
  const fittings = new Fittings(nodes.flatMap(({ model, name, off: left }) => (left ? [] : [model.find(name)])), wears);
  const water = Water.in(spec, rig, stage.materials);
  yield;
  return { ...frame, rig, made, dress, curtains, belt, gauges, fittings, water, engine: engine === null ? null : { node: engine, at: engine.position.clone() } };
}

function beltOf(rig: Rig, models: readonly Model[], { belt: { slot } }: CarSpec): Strung | null {
  const name = `slot:${slot}`;
  const part = rig.parts.get(slot);
  const mesh = models.find((model) => model.has(name))?.meshOf(name);
  const { pulleys } = (part?.home.node.userData ?? {}) as { pulleys?: readonly Pulley[] };
  if (part === undefined || mesh === undefined || mesh === null || pulleys === undefined) return null;
  const { node } = part.home;
  const belt = new Belt(mesh.geometry, mesh.material, pulleys, node.getObjectByName(`grip:${part.id}`)?.position ?? node.position);
  node.add(belt.mesh);
  return { belt, part, state: { turns: 0, speed: 0, tension: 1, slip: 0, frayed: 0 } };
}

/** Whether a node is there for a car that wears these. Most are always. */
function isWorn(node: Object3D, wears: readonly string[]): boolean {
  for (let one: Object3D | null = node; one !== null; one = one.parent) {
    const [, what] = /^wear:([^:]+)/.exec(one.name) ?? [];
    if (what !== undefined && !wears.includes(what)) return false;
  }
  return true;
}
