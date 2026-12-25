/**
 * What a model has to offer for one of its nodes: the thing itself, and all that may show on it some
 * day. A bolt brings the hole it leaves, a hose the split in it and the scale that dries on it. Every
 * piece comes with its shape and with what a car has to do for it.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Box3, BufferGeometry, Mesh, Object3D } from 'three';
import { kinds } from '../../content/cars/kinds.ts';
import type { CarSpec, CarState, RegionId, SlotId } from '../../sim/index.ts';
import type { SceneMaterial } from '../render/materials.ts';
import type { Turning } from './assembly.ts';
import { copiesOf } from './batch.ts';
import type { Form } from './batch.ts';
import { slices } from './coarse.ts';
import { HOSES, splitShare } from './dress.ts';
import { faceOf, facesOf, faceWhen } from './faces.ts';
import { BURNS, crack, fur, headOnly, hole, plainHead, scale, split, stud, tearsAt } from './marks.ts';
import type { Hangs, Lot, Torn } from './pattern.ts';
import type { Bolt, Part, Rig } from './rig.ts';
import { rounder } from './rounder.ts';
import { Bulge, Contacts, Gash, Growth, Hose, lumpsOf, lumpsOfFur, Ring, Shape } from './shape.ts';
import type { Course } from './spans.ts';
import { bladesOf, Spinner } from './spin.ts';
import type { Steps } from './steps.ts';
import { clamp, ramp } from './sums.ts';
import { Tube } from './tube.ts';

/** What is longer than this, in metres from its middle, is sliced where the bulkhead is and once behind it. */
const LONG = 1.1;
/** Where a leak dries on a part, and which grime tells how much of it has. */
const DRIES: Readonly<Record<string, { from: string; at: readonly [number, number, number]; reach: number; hidden: number; big: number; region: RegionId }>> = {
  'slot:radiator': { from: 'slot:rad_cap', at: [0.004, -0.018, 0.033], reach: 0.075, hidden: 0.002, big: 1.8, region: 'filler' },
  'slot:water_pump': { from: 'slot:water_pump', at: [0, -0.05, -0.03], reach: 0.085, hidden: 0, big: 1, region: 'pump' },
};
/** Faces of a part that something has happened to. They are looked at closely, so they are drawn as they are, unless the pack says that its copies will do: `copies`. */
const FACE = /^is:(?!new:)/;
/** What lies on a case: its faces, and what is printed on it. The strap over it doesn't bulge. */
const ON_A_CASE = /^(is:|print_)/;
/** The pulley of what the belt drives. */
const PULLEYS: Readonly<Record<string, string>> = { pump_pulley: 'water_pump', alternator_pulley: 'alternator' };

const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** One part on its way into a sheet. */
export interface Draft {
  form: Form;
  lot: Lot;
  /** Where it stands on the finished car. */
  place: Matrix4;
  /** Its corners can move. */
  soft?: boolean | undefined;
}

export interface Kit {
  readonly spec: CarSpec;
  readonly rig: Rig;
  readonly courses: ReadonlyMap<string, Course>;
  readonly tears: Map<SlotId, Torn>;
  /** Cases whose sides can come out. */
  readonly cases: Map<SlotId, Box3>;
}

/** Everything there is to draw for one node of a model. */
export function* draftsOf(kit: Kit, node: Object3D, mesh: Mesh<BufferGeometry, SceneMaterial>, copies: Form['levels']): Steps<Draft[]> {
  const { rig, courses } = kit;
  const [{ name }, { geometry }] = [node, mesh];
  const painted = FACE.test(name);
  let levels = painted && node.userData.copies !== true ? copies.slice(0, 1) : copies;
  const bolt = name.startsWith('bolt:') ? rig.bolts.get(name.slice('bolt:'.length)) : undefined;
  if (bolt !== undefined) return boltDrafts(kit, bolt, name, levels, geometry);
  const [place, part, course] = [rig.rest(node), rig.above(node), courses.get(name)];
  const [whole] = levels as [Form['levels'][number]];
  const cuts = cutsOf(rig);
  if (cuts.length > 0 && levels.length === 1 && course === undefined && part === null && (geometry.boundingSphere?.radius ?? 0) > LONG) {
    return slices(geometry, place, cuts).map((slice) => ({ form: { name, levels: [{ geometry: slice, error: 0 }], cut: true }, lot: { node: name, hangs: { node: name } }, place }));
  }
  if (course !== undefined) {
    yield;
    const { geometry: fine, error } = rounder(whole.geometry);
    course.tube.wears(fine);
    yield;
    levels = [{ geometry: fine, error: 0 }, ...(levels.length === 1 ? [] : [{ geometry: whole.geometry, error }, ...levels.slice(1)])];
  }
  const { equip, soft } = equipOf(kit, node, levels, course);
  const draft: Draft = {
    form: { name, levels, painted, ...(course !== undefined && bent(course, levels)) },
    lot: { node: name, hangs: course === undefined ? { node: name } : { between: name }, ...faceOn(rig, node), equip },
    place, soft,
  };
  if (part?.home.node !== node || mesh.material.kind !== 'set') return [draft];
  yield;
  return [draft, ...yield* marks(kit, part, geometry, course, (levels[0] as { geometry: BufferGeometry }).geometry)];
}

/** Where along the car things as long as itself are sliced. */
function cutsOf(rig: Rig): readonly number[] {
  const [hinge, back] = [rig.node('door:bonnet'), rig.node('slot:boot_lid')];
  if (hinge === null || back === null) return [];
  const bulkhead = new Vector3().setFromMatrixPosition(rig.rest(hinge)).z;
  return [bulkhead, (bulkhead + new Vector3().setFromMatrixPosition(rig.rest(back)).z) / 2];
}

/** For what bends with a hose: how much each of its corners belongs to the far end. */
const bent = (course: Course, levels: Form['levels']): Pick<Form, 'share'> => ({
  share: (level) => {
    const position = (levels[level] as { geometry: BufferGeometry }).geometry.getAttribute('position');
    return Float32Array.from({ length: position.count }, (_, i) => course.share(p.fromBufferAttribute(position, i)));
  },
});
const p = new Vector3();

/** A face of a part is only there when it fits: `faces.ts`. */
function faceOn(rig: Rig, node: Object3D): Pick<Lot, 'when'> {
  const part = rig.above(node);
  let child: Object3D | null = node;
  while (child !== null && !child.name.startsWith('is:')) child = child === part?.home.node ? null : child.parent;
  if (part === null || child === null || child.parent === null) return {};
  const fits = faceWhen(part.id, faceOf(child.name), new Set(child.parent.children.map(({ name }) => faceOf(name))));
  return { when: (car, { forced }) => fits(car, forced) };
}

/** A bolt, and what one sees where it was. */
function boltDrafts({ rig, courses }: Kit, { id, home, spec: { head, size } }: Bolt, name: string, levels: Form['levels'], geometry: BufferGeometry): Draft[] {
  const course = courses.get(home.parent.name);
  const hangs: Hangs = course === undefined ? { node: name } : { along: course.name, share: course.share(home.at), node: name };
  const place = rig.rest(home.node);
  if (head === 'clip' || head === 'hand') return [{ form: { name, levels }, lot: { node: name, hangs, bolt: { id, travel: 0.008 } }, place }];
  // Nobody misses a shank that sits in the engine. Six plain sides would be noticed, unless they are only a few pixels wide.
  if (levels.length === 1) levels = [...levels, { geometry: headOnly(geometry), error: 0.0004 }, { geometry: plainHead(geometry), error: 0.003 }];
  const isNut = head === 'nut';
  const deep = Math.max(0, -(geometry.boundingBox?.min.y ?? 0));
  // Threads are a third thinner than the spanner says. A screw says nothing.
  const radius = size > 0 ? size * 0.0003 : 0.0025;
  const left = isNut ? stud(radius, 0.012) : hole(radius * 1.7);
  const at = new Matrix4().compose(home.at, home.turn, ONE);
  return [
    { form: { name, levels }, lot: { node: name, hangs, bolt: { id, travel: isNut ? 0.009 : clamp(deep * 0.85, 0.006, 0.02) } }, place },
    // It stays where the bolt sat, so it hangs on the part and not on the bolt.
    {
      form: { name: `seat:${id}`, levels: [{ geometry: left, error: 0 }] }, lot: { node: home.parent.name, hangs: { on: home.parent.name, at }, seat: id },
      place: rig.rest(home.parent).clone().multiply(at),
    },
  ];
}
const ONE = new Vector3(1, 1, 1);

type Equipped = Pick<Lot, 'equip'> & Pick<Draft, 'soft'>;

/** Moves corners whenever the numbers of a car say so. */
const shaped = (show: (shape: Shape, car: CarState) => void): Equipped => ({
  soft: true,
  equip: ({ shapes }, batch, piece) => {
    const shape = new Shape(batch, piece);
    shapes.push((car) => show(shape, car));
  },
});

/** What a part can do besides being there. `levels` are the copies that are drawn. */
function equipOf({ spec, rig, cases }: Kit, node: Object3D, levels: Form['levels'], course: Course | undefined): Equipped {
  const { name } = node;
  const part = rig.above(node);
  const own = part?.home.node === node ? part : null;
  const turning = turnOf(spec, name, own);
  if (turning !== null) {
    const { axis, ...how } = turning;
    const [blades, slot] = [bladesOf(copiesOf(levels), axis), own?.id ?? ''];
    return {
      soft: blades !== null,
      equip: (on, batch, piece) => {
        const spinner = new Spinner(on.rig.node(name) as Object3D, axis, batch, piece, blades, on.materials);
        on.turning.push({ ...how, spinner, part: on.rig.parts.get(slot) ?? null, rim: piece.ball.radius });
      },
    };
  }
  if (part === null) return {};
  const { id, spec: { kind } } = part;
  const { wear, damage } = kinds[kind]?.shows ?? {};
  if (wear === 'bulged' && (own !== null || ON_A_CASE.test(name))) {
    if (own !== null) cases.set(id, ((levels[0] as { geometry: BufferGeometry }).geometry.boundingBox as Box3).clone());
    const box = cases.get(id);
    if (box !== undefined) {
      const bulge = new Bulge(box, rig.rest(part.home.node).clone().invert().multiply(rig.rest(node)));
      return shaped((shape, { parts }) => bulge.show(shape, ramp(0.45, 1, parts[id]?.wear ?? 0)));
    }
  }
  if (own === null) return {};
  const { geometry: all } = copiesOf(levels);
  if (kind === 'hose' && course !== undefined) {
    const hose = new Hose(name, all, course.tube);
    return { soft: true, equip: ({ hoses }, batch, piece) => { hoses.push({ hose, shape: new Shape(batch, piece), slot: id, look: { tight: 0, empty: 0, perished: 0, crust: 0 } }); } };
  }
  if (kind === 'points') {
    const contacts = new Contacts(all);
    return { soft: true, equip: (on, batch, piece) => { on.points = { contacts, shape: new Shape(batch, piece), part: on.rig.parts.get(id) as Part }; } };
  }
  const crust = kind === 'clamp' ? lumpsOf(all, 'plaster', id) : null;
  if (crust !== null) {
    const growth = new Growth(crust, all.getAttribute('position').count);
    return shaped((shape, { parts }) => growth.show(shape, ramp(0.15, 1, parts[id]?.dirt ?? 0)));
  }
  if (damage === 'gone' && lumpsOf(all, 'rubber', id) !== null) {
    const ring = new Ring(all);
    return shaped((shape, { parts }) => ring.show(shape, ramp(0.05, 1, parts[id]?.damage ?? 0)));
  }
  return {};
}

/** What turns it: the crank, the camshaft at half its speed, or the belt. Null for what stands still. */
function turnOf({ belt, cooling: { fan, pump } }: CarSpec, name: string, own: Part | null): Pick<Turning, 'by' | 'ratio' | 'bearing'> & { axis: Vector3 } | null {
  const ratioOf = (slot: SlotId | undefined) => belt.drives.find((one) => one.slot === slot)?.ratio ?? 1;
  const pulley = PULLEYS[name];
  if (name === 'crank_pulley') return { by: 'crank', ratio: 1, axis: Z, bearing: null };
  if (pulley !== undefined) return { by: 'belt', ratio: ratioOf(pulley), axis: Z, bearing: pulley };
  if (own?.id === fan.slot && fan.drive === 'belt') return { by: 'belt', ratio: ratioOf(pump), axis: Z, bearing: pump };
  return own?.spec.kind === 'rotor' ? { by: 'cam', ratio: 0.5, axis: Y, bearing: null } : null;
}

/** Splits, cracks, fur and scale, each hidden until its number says so. `drawn` is the skin one sees, which is rounder than the model's. */
function* marks({ rig, tears }: Kit, { id, spec: { kind }, home: { node } }: Part, geometry: BufferGeometry, course: Course | undefined, drawn: BufferGeometry): Steps<Draft[]> {
  const { damage, dirt } = kinds[kind]?.shows ?? {};
  const [{ name: own }, place] = [node, rig.rest(node)];
  const turned = new Quaternion();
  place.decompose(new Vector3(), turned, new Vector3());
  const up = Y.clone().applyQuaternion(turned.invert());
  // A model that has the hole itself needs no crack beside it.
  const holed = facesOf(node.children.map(({ name }) => faceOf(name))).has('damage');
  const drafts: Draft[] = [];
  const add = (name: string, mark: BufferGeometry, lot: Omit<Lot, 'node'>, soft = false) => {
    drafts.push({ form: { name, levels: [{ geometry: mark, error: 0 }], painted: true }, lot: { node: own, ...lot }, place, soft });
  };
  const still: Hangs = { node: own };
  const beyond = (much: number) => ({ parts }: CarState): boolean => (parts[id]?.damage ?? 0) > much;
  if (damage === 'split') {
    const tube = course?.tube ?? Tube.of(geometry, new Vector3());
    const { at, out } = tearsAt(tube, up);
    const hangs = course === undefined ? still : { along: course.name, share: course.share(at), node: null };
    const gash = new Gash(tube, up);
    tears.set(id, { hangs, at, way: out });
    add(`split:${id}`, split(tube, up), { hangs, when: beyond(0.08), equip: shaped((shape, { parts }) => gash.show(shape, ramp(0.05, 1, parts[id]?.damage ?? 0))).equip }, true);
  } else if (kind === 'lead' && course !== undefined) {
    const { at, out } = tearsAt(course.tube, up, BURNS);
    const hangs = { along: course.name, share: course.share(at), node: null };
    // What jumps out goes for the nearest iron, and that is the head, inwards of every lead.
    tears.set(id, { hangs, at, way: out.multiplyScalar(0.35).add(new Vector3(0.9, 0, 0.1)).normalize() });
    // Whether anybody can see it without the spark is for `kinds` to say.
    if (damage === 'cracked') add(`burn:${id}`, split(course.tube, up, BURNS), { hangs, when: beyond(0.15) });
  } else if (damage === 'cracked' || damage === 'torn' || (damage === 'holed' && !holed)) {
    const line = crack(geometry, id, up, damage === 'cracked' ? 0.0006 : 0.0016);
    if (line !== null) add(`crack:${id}`, line, { hangs: still, when: beyond(0.15) });
  }
  const dries = function* (name: string, heart: Vector3, { region, ...size }: { region: RegionId; reach: number; hidden: number; count: number; big?: number }, share: (car: CarState) => number): Steps<void> {
    const scales = yield* scale(drawn, name, heart, up.clone().negate(), size);
    const levels = [{ geometry: scales.geometry, error: 0 }];
    const growth = new Growth(lumpsOfFur(scales), scales.ranks.length);
    drafts.push({
      form: { name: `scale:${name}`, levels, ...(course !== undefined && bent(course, levels)) }, place, soft: true,
      lot: {
        node: own, hangs: course === undefined ? still : { between: course.name }, when: (_, { dried }) => (dried.get(name)?.now ?? 0) > 0,
        equip: ({ dried }, batch, piece) => { dried.set(name, { growth, shape: new Shape(batch, piece), region, share, now: 0 }); },
      },
    });
  };
  const leak = DRIES[own];
  const from = leak === undefined ? null : rig.node(leak.from);
  if (leak !== undefined && from !== null) {
    yield* dries(id, new Vector3(...leak.at).applyMatrix4(rig.rest(from)).applyMatrix4(place.clone().invert()), { ...leak, count: 560 }, () => 1);
  }
  const wets = HOSES[id];
  if (wets !== undefined && course !== undefined) {
    yield;
    yield* dries(`${id} split`, tearsAt(course.tube, up).at, { region: wets, reach: 0.062, hidden: 0, count: 640 }, (car) => splitShare(car, id));
    yield* dries(`${id} end`, new Vector3(), { region: wets, reach: 0.05, hidden: 0, count: 200 }, (car) => 1 - splitShare(car, id));
  }
  if (dirt === 'furred') {
    const lumps = fur(geometry, id, new Vector3(0, 0.014, 0), 0.026, 46);
    const growth = new Growth(lumpsOfFur(lumps), lumps.ranks.length);
    drafts.push({
      form: { name: `fur:${id}`, levels: [{ geometry: lumps.geometry, error: 0 }] }, place, soft: true,
      lot: { node: own, hangs: still, when: ({ parts }) => (parts[id]?.dirt ?? 0) > 0.2, ...shaped((shape, { parts }) => growth.show(shape, ramp(0.15, 1, parts[id]?.dirt ?? 0))) },
    });
  }
  return drafts;
}
