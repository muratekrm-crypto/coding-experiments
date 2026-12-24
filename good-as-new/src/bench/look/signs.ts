/**
 * Three signs of a fault in the bay, to see that this look shows them: a hairline in a black
 * ignition lead, a nut that has worked loose, and water that runs down from the top hose. Where
 * they are is found on the parts themselves. In the game they belong to src/world/car.
 */
import { BufferAttribute, Mesh, Quaternion, Raycaster, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { Model, Models } from '../../world/render/model.ts';
import type { Stage } from '../../world/render/stage.ts';
import { patch, turned } from '../../world/corner/shape.ts';
import type { P3, Shape } from '../../world/corner/shape.ts';

/** The crack: which lead, and from where to where along it, metres. */
const CRACK = { lead: 'slot:coil_lead', from: 0.236, to: 0.286 } as const;
/** The nut: which, and how far it has come up, metres. */
const LOOSE = { nut: 'bolt:cover_nut_2', by: 0.012 } as const;
/** The water leaves the hose at its clip and runs down the front of the engine. `z` is before all of it. */
const LEAK = { x: -0.012, drift: -0.022, from: 0.722, to: 0.47, z: -1.62, over: ['slot:thermostat_housing', 'slot:head', 'slot:head_gasket', 'slot:block', 'timing_cover', 'slot:water_pump'] } as const;

interface Ring { along: number; middle: Vector3; radius: number }

/** The rings a tube is made of. V of its coordinates is metres along it; whatever is thicker is a boot. */
function ringsOf(mesh: Mesh<BufferGeometry>): Ring[] {
  const [at, uv] = [mesh.geometry.getAttribute('position') as BufferAttribute, mesh.geometry.getAttribute('uv')];
  const rings = new Map<number, Vector3[]>();
  for (let i = 0; i < at.count; i++) {
    const key = Math.round(uv.getY(i) * 2000);
    rings.set(key, [...(rings.get(key) ?? []), new Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld)]);
  }
  return [...rings].filter(([, points]) => points.length >= 6).map(([key, points]) => {
    const middle = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length);
    return { along: key / 2000, middle, radius: Math.max(...points.map((p) => p.distanceTo(middle))) };
  }).filter(({ radius }) => radius < 0.006).sort((a, b) => a.along - b.along);
}

/** A ragged stripe on the side of a tube that faces `eye`, `wide` in its middle and pointed at its ends. */
function crack(rings: readonly Ring[], eye: Vector3, wide: number, lift: number): Shape {
  const teeth = 9;
  const tooth = (k: number) => Math.sin(k * 12.9898 + 4) * 0.0013;
  return patch(40, 4, (t, across) => {
    const along = CRACK.from + (CRACK.to - CRACK.from) * t;
    const i = rings.findIndex((ring) => ring.along > along);
    const [a, b] = [rings[i - 1], rings[i]];
    if (a === undefined || b === undefined) throw new Error(`${CRACK.lead} is shorter than its crack`);
    const middle = a.middle.clone().lerp(b.middle, (along - a.along) / (b.along - a.along));
    const way = b.middle.clone().sub(a.middle).normalize();
    const look = eye.clone().sub(middle);
    const out = look.addScaledVector(way, -look.dot(way)).normalize();
    const side = way.clone().cross(out);
    const k = Math.floor(t * teeth), part = t * teeth - k;
    const angle = (tooth(k) * (1 - part) + tooth(k + 1) * part + (across - 0.5) * wide * Math.sin(t * Math.PI) ** 0.6) / a.radius;
    const r = a.radius + lift;
    return middle.addScaledVector(out, Math.cos(angle) * r).addScaledVector(side, Math.sin(angle) * r).toArray() as unknown as P3;
  });
}

/** Thin water on whatever a level ray from the front finds: a run that widens, and hangs in a drop at its end. */
function film(parts: readonly Mesh[]): Shape {
  const rows = 64;
  const ray = new Raycaster();
  let [x, z] = [0, LEAK.z as number];
  const path = Array.from({ length: rows + 1 }, (_, r) => {
    const t = r / rows, y = LEAK.from + (LEAK.to - LEAK.from) * t;
    x = LEAK.x + LEAK.drift * t + Math.sin(t * 9) * 0.004;
    ray.set(new Vector3(x, y, LEAK.z), new Vector3(0, 0, 1));
    z = ray.intersectObjects(parts as Mesh[], false)[0]?.point.z ?? z;
    return { x, y, z };
  });
  return patch(rows, 8, (along, across) => {
    const at = path[Math.round(along * rows)] as { x: number; y: number; z: number };
    const half = 0.0045 + 0.011 * along ** 0.7 + 0.0025 * Math.sin(along * 26);
    return [at.x + (across - 0.5) * 2 * half, at.y, at.z - 0.001 - 0.003 * Math.sin(across * Math.PI)];
  });
}

export async function showSigns(stage: Stage, models: Models, bay: Model): Promise<void> {
  // The bay in the corner is bundled: a copy still knows its parts one by one.
  const whole = (await models.load('keklik_bay')).make();
  bay.updateWorldMatrix(true, true);
  whole.applyMatrix4(bay.matrixWorld);
  whole.updateWorldMatrix(true, true);
  const mesh = (name: string) => whole.meshOf(name) as Mesh<BufferGeometry>;
  const set = (shape: Shape) => stage.join(new Mesh(shape.geometry(), stage.materials.set()), { casts: false });

  // Perished rubber is pale where it opens; the gap itself is black.
  const rings = ringsOf(mesh(CRACK.lead));
  const above = (rings[0] as Ring).middle.clone().add(new Vector3(0.3, 0.7, -1.2));
  set(crack(rings, above, 0.0062, 0.0002).of('rubber', 'chalk'));
  set(crack(rings, above, 0.0020, 0.0006).of('rubber', 'soot', -1));

  // Under a nut that has come up there is bright thread, and the clean ring where it used to sit.
  const nut = bay.free(LOOSE.nut);
  const seat = nut.getWorldPosition(new Vector3());
  nut.position.y += LOOSE.by;
  nut.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0.6).normalize(), 0.12));
  const turns = Array.from({ length: 9 }, (_, i): [number, number][] => [[0.0040, 0.001 + i * 0.0015], [0.0032, 0.0018 + i * 0.0015]]).flat();
  set(turned([...turns, [0, 0.0148]]).at(seat.x, seat.y - 0.002, seat.z).of('steel', 'chrome', 0.6));
  set(turned([[0.0095, 0], [0.0095, 0.0006], [0.0035, 0.0006]]).at(seat.x, seat.y, seat.z).of('steel', 'aluminium', 0.4));

  const wet = film(LEAK.over.map(mesh)).of('resin', 'coolant').wear((_p, _n, mask) => { mask[0] = 0.24; }).geometry();
  stage.join(new Mesh(wet, stage.materials.liquid({ murk: 2, stir: 0, dye: 1 })), { casts: false });
}
