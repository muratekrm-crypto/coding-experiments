/**
 * Turns the models of a car into what the view works with: few batches instead of hundreds of
 * meshes, and for every part whatever it needs to look worn, split, furred or gone. All of it is
 * done once, while the car is being loaded.
 */
import { Object3D, Quaternion, Vector3 } from 'three';
import type { Box3, BufferGeometry, Matrix4 } from 'three';
import { kinds } from '../../content/cars/kinds.ts';
import type { CarSpec, CarState, RegionId, SlotId } from '../../sim/index.ts';
import type { SceneMaterial } from '../render/materials.ts';
import type { Model } from '../render/model.ts';
import type { Stage } from '../render/stage.ts';
import { Batch, copiesOf } from './batch.ts';
import type { Eye, Piece, PieceOptions, Placed } from './batch.ts';
import { slices } from './coarse.ts';
import { HOSES, splitShare } from './dress.ts';
import { faceOf, faceWhen, facesOf } from './faces.ts';
import type { Forced } from './faces.ts';
import { BURNS, crack, fur, headOnly, hole, plainHead, scale, split, stud, tearsAt } from './marks.ts';
import type { Bolt, Part, Rig } from './rig.ts';
import { rounder } from './rounder.ts';
import { Bulge, Contacts, Gash, Growth, Hose, Ring, lumpsOf, lumpsOfFur } from './shape.ts';
import type { Rubber } from './shape.ts';
import { Rider } from './spans.ts';
import type { Span, Spans } from './spans.ts';
import { Spinner } from './spin.ts';
import { clamp, ramp } from './sums.ts';
import { Tube } from './tube.ts';

/** Nodes that are no slot but can only be seen once a part is off. */
const BEHIND: Readonly<Record<string, SlotId>> = { rocker_shaft: 'rocker_cover', gasket_eyes: 'head' };
/** What is longer than this, in metres from its middle, is sliced where the bulkhead is and once behind it. */
const LONG = 1.1;
/** Where a leak dries on a part, and which grime tells how much of it has. */
const DRIES: Readonly<Record<string, { from: string; at: readonly [number, number, number]; reach: number; hidden: number; big: number; region: RegionId }>> = {
  'slot:radiator': { from: 'slot:rad_cap', at: [0.004, -0.018, 0.033], reach: 0.075, hidden: 0.002, big: 1.8, region: 'filler' },
  'slot:water_pump': { from: 'slot:water_pump', at: [0, -0.05, -0.03], reach: 0.085, hidden: 0, big: 1, region: 'pump' },
};
/** Faces of a part that something has happened to. They are looked at closely, so they are drawn as they are, unless the pack says that its copies will do: `copies`. */
const FACE = /^is:(?!new:)/;
/** The pulley of what the belt drives. */
const PULLEYS: Readonly<Record<string, string>> = { pump_pulley: 'water_pump', alternator_pulley: 'alternator' };

const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** What lies on a case: its faces, and what is printed on it. The strap over it doesn't bulge. */
const ON_A_CASE = /^(is:|print_)/;

/** Something drawn, and what decides whether it can be seen. */
export interface Drawn {
  piece: Piece;
  batch: Batch;
  node: Object3D;
  part: Part | null;
  /** Only seen with this one off. */
  behind: Part | null;
  bolt: Bolt | null;
  /** The hole or stud of this one. */
  seat: Bolt | null;
  /** Only seen when the part is in this state. */
  when: ((car: CarState) => boolean) | null;
  /** Whether it is, as far as the car was looked at last. */
  fits: boolean;
}

/** What turns: by the crank, by the camshaft at half its speed, or by the belt. */
export interface Turning {
  spinner: Spinner;
  part: Part | null;
  by: 'crank' | 'cam' | 'belt';
  ratio: number;
  /** Whose bearing lets it wobble. */
  bearing: SlotId | null;
  /** Metres from the shaft to the rim of the widest thing on it, where a hand rocks it. */
  rim: number;
}

/** A place where something tears, and which way it opens. */
export interface Tear {
  on: Placed;
  at: Vector3;
  way: Vector3;
}

export interface Assembly {
  batches: Batch[];
  /** The one or two that are still drawn when the car is far away. */
  outside: ReadonlySet<Batch>;
  drawn: Drawn[];
  turning: Turning[];
  hoses: { hose: Hose; slot: SlotId; look: Rubber }[];
  /** The contact points, if a model has them. */
  points: { contacts: Contacts; part: Part } | null;
  /** Things that change their shape with the state. */
  shapes: ((car: CarState) => void)[];
  /** Cases whose sides can come out, as they were made. */
  cases: Map<SlotId, Box3>;
  tears: Map<SlotId, Tear>;
  /** Scale where water has dried, by the grime of a region, and how much of that comes from here. */
  dried: { growth: Growth; region: RegionId; now: number; share: (car: CarState) => number }[];
  /** For whoever paints: every batch of solid things, and where each of its pieces stands on the finished car. */
  solid: { batch: Batch; place: (piece: Piece) => Matrix4 }[];
  /** Faces a page wants to see whatever the numbers say. */
  forced: Forced;
}

/** One piece on its way into a batch. */
interface Draft {
  options: PieceOptions;
  node: Object3D;
  bolt?: Bolt;
  seat?: Bolt;
  when?: (car: CarState) => boolean;
  then?: (batch: Batch, piece: Piece) => void;
}

interface Kit {
  stage: Stage;
  spec: CarSpec;
  rig: Rig;
  spans: Spans;
  eye: () => Eye | null;
}

/** `apart` are nodes somebody else draws. `outside` is what one still sees from the other end of the street. */
export function assemble(kit: Kit, models: readonly { model: Model; outside: boolean }[], apart: ReadonlySet<string>): Assembly {
  const outside = new Set<Batch>();
  const made: Assembly = { batches: [], outside, drawn: [], turning: [], hoses: [], points: null, shapes: [], cases: new Map(), tears: new Map(), dried: [], solid: [], forced: new Map() };
  const { rig, spans } = kit;
  const hinge = rig.node('door:bonnet');
  const [bulkhead, back] = [hinge === null ? 0 : new Vector3().setFromMatrixPosition(rig.rest(hinge)).z, rig.node('slot:boot_lid')];
  const cuts = hinge === null || back === null ? [] : [bulkhead, (bulkhead + new Vector3().setFromMatrixPosition(rig.rest(back)).z) / 2];
  for (const { model, outside: isOutside } of models) {
    const groups = new Map<SceneMaterial, Draft[]>();
    for (const node of model.mould.pack.nodes) {
      const mesh = model.meshOf(node.name);
      if (mesh === null) continue;
      // The mesh of the model stays where it is, for the ray of the hand. The batch draws it.
      mesh.visible = false;
      if (apart.has(node.name)) continue;
      const { geometry, material } = mesh;
      const list = groups.get(material) ?? [];
      groups.set(material, list);
      const object = model.find(node.name);
      const painted = FACE.test(node.name);
      let levels: PieceOptions['levels'] = model.mould.levels(node);
      if (painted && node.props.copies !== true) levels = levels.slice(0, 1);
      const [span, bolt] = [spans.of(object), node.name.startsWith('bolt:') ? rig.bolts.get(node.name.slice('bolt:'.length)) : undefined];
      if (bolt !== undefined) {
        list.push(...boltDrafts(kit, bolt, node.name, levels, geometry));
        continue;
      }
      const [whole] = levels;
      if (cuts.length > 0 && whole !== undefined && levels.length === 1 && span === undefined && rig.above(object) === null && (geometry.boundingSphere?.radius ?? 0) > LONG) {
        for (const slice of slices(geometry, rig.rest(object), cuts)) list.push({ options: { name: node.name, levels: [{ geometry: slice, error: 0 }], at: object, cut: true }, node: object });
        continue;
      }
      if (span !== undefined && whole !== undefined) {
        const { geometry: fine, error } = rounder(whole.geometry);
        span.tube.wears(fine);
        levels = [{ geometry: fine, error: 0 }, ...(levels.length === 1 ? [] : [{ geometry: whole.geometry, error }, ...levels.slice(1)])];
      }
      list.push({
        options: {
          name: node.name, levels, at: span?.ends[0].bone ?? object, painted,
          ...(span !== undefined && { other: { at: span.ends[1].bone, share: (level: number) => shares(span, (levels[level] as { geometry: BufferGeometry }).geometry) } }),
        },
        node: object, ...asFace(rig, object, made.forced), then: (batch, piece) => equip(kit, made, batch, piece, object, geometry, span),
      });
      const part = rig.above(object);
      if (material.kind === 'set' && part?.home.node === object) list.push(...marks(kit, made, part, geometry, span, levels[0]?.geometry));
    }
    for (const [material, drafts] of groups) {
      const batch = new Batch(`${model.name} ${material.kind}`, drafts.map(({ options }) => options), material, kit.stage.book, kit.eye);
      made.batches.push(batch);
      if (isOutside) outside.add(batch);
      const places = new Map<Piece, Object3D>();
      drafts.forEach(({ node, bolt, seat, when, then }, i) => {
        const piece = batch.pieces[i] as Piece;
        places.set(piece, node);
        if (bolt !== undefined) bolt.piece = piece;
        const behind = rig.parts.get(BEHIND[piece.name] ?? '') ?? null;
        made.drawn.push({ piece, batch, node, part: rig.above(node), behind, bolt: bolt ?? null, seat: seat ?? null, when: when ?? null, fits: when === undefined });
        then?.(batch, piece);
      });
      if (material.kind === 'set') made.solid.push({ batch, place: (piece) => rig.rest(places.get(piece) as Object3D) });
    }
  }
  for (const one of made.turning) one.rim = Math.max(...made.turning.filter(({ bearing }) => bearing === one.bearing).map(({ rim }) => rim));
  return made;
}

/** A face of a part is only there when it fits: `faces.ts`. */
function asFace(rig: Rig, node: Object3D, forced: Forced): { when?: (car: CarState) => boolean } {
  const part = rig.above(node);
  let child: Object3D | null = node;
  while (child !== null && !child.name.startsWith('is:')) child = child === part?.home.node ? null : child.parent;
  if (part === null || child === null || child.parent === null) return {};
  const has = new Set(child.parent.children.map(({ name }) => faceOf(name)));
  return { when: faceWhen(part.id, faceOf(child.name), has, forced) };
}

const shares = (span: Span, geometry: BufferGeometry): Float32Array => {
  const position = geometry.getAttribute('position');
  const p = new Vector3();
  return Float32Array.from({ length: position.count }, (_, i) => span.share(p.fromBufferAttribute(position, i)));
};

/** A bolt, and what one sees where it was. */
function boltDrafts({ rig, spans }: Kit, bolt: Bolt, name: string, levels: PieceOptions['levels'], geometry: BufferGeometry): Draft[] {
  const { home, spec: { head, size } } = bolt;
  const { parent, node } = home;
  const span = spans.of(parent);
  // Nobody misses a shank that sits in the engine. Six plain sides would be noticed, unless they are only a few pixels wide.
  if (head !== 'clip' && head !== 'hand' && levels.length === 1) levels = [...levels, { geometry: headOnly(geometry), error: 0.0004 }, { geometry: plainHead(geometry), error: 0.003 }];
  const draft: Draft = { options: { name, levels, at: span === undefined ? node : ride(spans, span, home.at, node) }, node, bolt };
  if (head === 'clip' || head === 'hand') return [draft];
  // Threads are a third thinner than the spanner says. A screw says nothing.
  const radius = size > 0 ? size * 0.0003 : 0.0025;
  const deep = Math.max(0, -(geometry.boundingBox?.min.y ?? 0));
  const isNut = head === 'nut';
  bolt.travel = isNut ? 0.009 : clamp(deep * 0.85, 0.006, 0.02);
  // It stays where the bolt sat, so it hangs on the part and not on the bolt.
  const at = new Object3D();
  at.name = `seat:${bolt.id}`;
  at.position.copy(home.at);
  at.quaternion.copy(home.turn);
  parent.add(at);
  rig.note(at);
  const left = isNut ? stud(radius, 0.012) : hole(radius * 1.7);
  return [draft, { options: { name: at.name, levels: [{ geometry: left, error: 0 }], at }, node: at, seat: bolt }];
}

function ride(spans: Spans, span: Span, at: Vector3, node: Object3D | null): Rider {
  const rider = new Rider(span, at, node);
  spans.riders.push(rider);
  return rider;
}

/** What a piece of a model can do besides being there. */
function equip({ stage, spec, rig }: Kit, made: Assembly, batch: Batch, piece: Piece, node: Object3D, geometry: BufferGeometry, span: Span | undefined): void {
  const { belt, cooling: { fan, pump } } = spec;
  const part = rig.above(node);
  const own = part?.home.node === node ? part : null;
  const kind = own?.spec.kind;
  const ratioOf = (slot: SlotId | undefined) => belt.drives.find((one) => one.slot === slot)?.ratio;
  const spin = (by: Turning['by'], ratio: number, axis: Vector3, bearing: SlotId | null) => {
    made.turning.push({ spinner: new Spinner(node, axis, batch, piece, stage.materials), part: own, by, ratio, bearing, rim: piece.ball.radius });
  };
  const pulley = PULLEYS[node.name];
  if (node.name === 'crank_pulley') spin('crank', 1, Z, null);
  else if (pulley !== undefined) spin('belt', ratioOf(pulley) ?? 1, Z, pulley);
  else if (own?.id === fan.slot && fan.drive === 'belt') spin('belt', ratioOf(pump) ?? 1, Z, pump);
  else if (kind === 'rotor') spin('cam', 0.5, Y, null);
  if (part !== null && kinds[part.spec.kind]?.shows.wear === 'bulged' && (own !== null || ON_A_CASE.test(node.name))) {
    if (own !== null && geometry.boundingBox !== null) made.cases.set(part.id, geometry.boundingBox.clone());
    const box = made.cases.get(part.id);
    if (box !== undefined) {
      const bulge = new Bulge(batch, piece, box, rig.rest(part.home.node).clone().invert().multiply(rig.rest(node)));
      made.shapes.push((car) => bulge.show(ramp(0.45, 1, car.parts[part.id]?.wear ?? 0)));
    }
  }
  if (own === null || kind === undefined) return;

  const { id } = own;
  const { damage } = kinds[kind]?.shows ?? {};
  const all = piece.count > geometry.getAttribute('position').count ? copiesOf(batch, piece) : geometry;
  if (kind === 'hose' && span !== undefined) {
    made.hoses.push({ hose: new Hose(batch, piece, all, span.tube), slot: id, look: { tight: 0, empty: 0, perished: 0, crust: 0 } });
  }
  if (kind === 'clamp') {
    const lumps = lumpsOf(all, 'plaster', id);
    if (lumps !== null) {
      const growth = new Growth(batch, piece, lumps);
      made.shapes.push((car) => growth.show(ramp(0.15, 1, car.parts[id]?.dirt ?? 0)));
    }
  }
  if (kind === 'points') made.points = { contacts: new Contacts(batch, piece, all), part: own };
  if (damage === 'gone' && lumpsOf(all, 'rubber', id) !== null) {
    const ring = new Ring(batch, piece, all);
    made.shapes.push((car) => ring.show(ramp(0.05, 1, car.parts[id]?.damage ?? 0)));
  }
}

/** Splits, cracks, fur and scale, each hidden until its number says so. `drawn` is the skin one sees, which is rounder than the model's. */
function marks({ rig, spans }: Kit, made: Assembly, { id, spec: { kind }, home: { node } }: Part, geometry: BufferGeometry, span: Span | undefined, drawn = geometry): Draft[] {
  const { damage, dirt } = kinds[kind]?.shows ?? {};
  const turned = new Quaternion();
  rig.rest(node).decompose(new Vector3(), turned, new Vector3());
  const up = Y.clone().applyQuaternion(turned.invert());
  // A model that has the hole itself needs no crack beside it.
  const holed = facesOf(node.children.map(({ name }) => faceOf(name))).has('damage');
  const drafts: Draft[] = [];
  const of = (car: CarState) => car.parts[id];
  if (damage === 'split') {
    const tube = span?.tube ?? Tube.of(geometry, new Vector3());
    const { at, out } = tearsAt(tube, up);
    const on = span === undefined ? node : ride(spans, span, at, null);
    made.tears.set(id, { on, at, way: out });
    drafts.push({
      options: { name: `split:${id}`, levels: [{ geometry: split(tube, up), error: 0 }], at: on, painted: true }, node, when: (car) => (of(car)?.damage ?? 0) > 0.08,
      then: (batch, piece) => {
        const gash = new Gash(batch, piece, tube, up);
        made.shapes.push((car) => gash.show(ramp(0.05, 1, of(car)?.damage ?? 0)));
      },
    });
  } else if (kind === 'lead' && span !== undefined) {
    const { at, out } = tearsAt(span.tube, up, BURNS);
    const on = ride(spans, span, at, null);
    // What jumps out goes for the nearest iron, and that is the head, inwards of every lead.
    made.tears.set(id, { on, at, way: out.multiplyScalar(0.35).add(new Vector3(0.9, 0, 0.1)).normalize() });
    // Whether anybody can see it without the spark is for `kinds` to say.
    if (damage === 'cracked') drafts.push({ options: { name: `burn:${id}`, levels: [{ geometry: split(span.tube, up, BURNS), error: 0 }], at: on, painted: true }, node, when: (car) => (of(car)?.damage ?? 0) > 0.15 });
  } else if (damage === 'cracked' || damage === 'torn' || (damage === 'holed' && !holed)) {
    const line = crack(geometry, id, up, damage === 'cracked' ? 0.0006 : 0.0016);
    if (line !== null) drafts.push({ options: { name: `crack:${id}`, levels: [{ geometry: line, error: 0 }], at: node, painted: true }, node, when: (car) => (of(car)?.damage ?? 0) > 0.15 });
  }
  const dries = (name: string, heart: Vector3, { region, ...size }: { region: RegionId; reach: number; hidden: number; count: number; big?: number }, share: (car: CarState) => number) => {
    const scales = scale(drawn, name, heart, up.clone().negate(), size);
    const one = { region, share, now: 0 };
    const rides = span === undefined ? { at: node } : { at: span.ends[0].bone, other: { at: span.ends[1].bone, share: () => shares(span, scales.geometry) } };
    drafts.push({
      options: { name: `scale:${name}`, levels: [{ geometry: scales.geometry, error: 0 }], ...rides }, node, when: () => one.now > 0,
      then: (batch, piece) => { made.dried.push(Object.assign(one, { growth: new Growth(batch, piece, lumpsOfFur(scales)) })); },
    });
  };
  const leak = DRIES[node.name];
  const from = leak === undefined ? null : rig.node(leak.from);
  if (leak !== undefined && from !== null) {
    dries(id, new Vector3(...leak.at).applyMatrix4(rig.rest(from)).applyMatrix4(rig.rest(node).clone().invert()), { ...leak, count: 560 }, () => 1);
  }
  const wets = HOSES[id];
  if (wets !== undefined && span !== undefined) {
    dries(`${id} split`, tearsAt(span.tube, up).at, { region: wets, reach: 0.062, hidden: 0, count: 640 }, (car) => splitShare(car, id));
    dries(`${id} end`, new Vector3(), { region: wets, reach: 0.05, hidden: 0, count: 200 }, (car) => 1 - splitShare(car, id));
  }
  if (dirt === 'furred') {
    const growth = fur(geometry, id, new Vector3(0, 0.014, 0), 0.026, 46);
    drafts.push({
      options: { name: `fur:${id}`, levels: [{ geometry: growth.geometry, error: 0 }], at: node }, node, when: (car) => (of(car)?.dirt ?? 0) > 0.2,
      then: (batch, piece) => {
        const grows = new Growth(batch, piece, lumpsOfFur(growth));
        made.shapes.push((car) => grows.show(ramp(0.15, 1, of(car)?.dirt ?? 0)));
      },
    });
  }
  return drafts;
}
