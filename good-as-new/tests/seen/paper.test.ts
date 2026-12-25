import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry, Mesh, Object3D } from 'three';
import { InAir } from '../../src/audio/machine.ts';
import { cars } from '../../src/content/cars/index.ts';
import type { CarRun, CauseId, Signals } from '../../src/sim/index.ts';
import type { SceneMaterial } from '../../src/world/render/materials.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { STAYS_CLEAN } from '../../src/world/render/vertex.ts';
import { hullOf } from '../../src/world/fx/hull.ts';
import { FRESH } from '../../src/world/fx/shapes.ts';
import { MOST, PaperSounds } from '../../src/world/fx/paper.ts';
import type { Birth } from '../../src/world/fx/paper.ts';
import { beats } from '../../tools/audio/machine.ts';
import { table } from '../car-view/lab.ts';
import { idling, mould, outward, watch } from './lab.ts';
import type { Log } from './lab.ts';

const HOME = new Matrix4();
/** Somebody at the open bonnet, and somebody behind the car. */
const FRONT = new Vector3(0.05, 1.5, -2.6);
const TAIL = new Vector3(0.7, 1.2, 2.9);
const hull = hullOf({ body: await mould('keklik_body'), bay: await mould('keklik_bay') });

interface Lit { paper: PaperSounds; meshes: Mesh<BufferGeometry>[]; run: CarRun }
function shop(cause: CauseId | null, hot = false): Lit {
  const { stage } = table();
  const meshes: Mesh<BufferGeometry>[] = [];
  const run = idling(cause, hot);
  const paper = new PaperSounds({ materials: stage.materials, join: (object: Object3D) => void meshes.push(object as Mesh<BufferGeometry>) } as Pick<Stage, 'materials' | 'join'>, run, hull);
  return { paper, meshes, run };
}

type Born = Birth & { t: number };
function see({ paper, run }: Lit, seconds: number, eye = FRONT, { frame = 1 / 60, shut = false, each = () => {} }: { frame?: number; shut?: boolean; each?: (s: Signals, t: number) => void } = {}): { born: Born[]; log: Log } {
  const born: Born[] = [];
  const log = watch(run, seconds, frame, (s, dt, t) => {
    paper.step(dt, s, HOME, eye, shut);
    for (const one of paper.births) born.push({ ...one, t: t - one.ago });
    each(s, t);
  });
  return { born, log };
}
const noise = (s: Signals, id: string) => s.noises.find((one) => one.id === id) as Signals['noises'][number];

test('every beat of the machine is one shape, at the moment it fell, and there is none without a beat', () => {
  for (const [cause, hot, id, turn] of [
    ['tappet_loose', false, 'tappet_1', 'cam'], ['tappet_loose', true, 'tappet_1', 'cam'], ['manifold_leak', false, 'blow_1', 'cam'],
    ['lead_cracked', false, 'snap_1', 'cam'], ['belt_slack', false, 'belt', 'belt'], ['belt_slack', true, 'belt', 'belt'],
  ] as const) {
    for (const frame of [1 / 60, 1 / 20, 1 / 12]) {
      const { born, log } = see(shop(cause, hot), 3, FRONT, { frame });
      const { kind, phase, rate } = noise((log[0] as Log[number]).s, id);
      const due = beats(log, (s) => (turn === 'cam' ? s.crank / 2 : s.belt.turns), phase, rate).filter((t) => t > frame);
      const shapes = born.filter((one) => one.kind === kind && !one.plain && one.t > frame);
      assert.equal(shapes.length, due.length, `${cause} at ${Math.round(1 / frame)} frames a second`);
      shapes.forEach(({ t }, i) => assert.ok(Math.abs(t - (due[i] as number)) < 0.004, `${cause}: ${t} for ${due[i]}`));
    }
  }
});

test('a dead cylinder is an empty outline where its puff should be, three puffs and a gap', () => {
  for (const eye of [FRONT, TAIL]) {
    const lit = shop('plug_fouled', true);
    lit.paper.how = { when: 'always', larger: false };
    const { born, log } = see(lit, 3, eye);
    const train = born.filter(({ kind }) => kind === 'puff' || kind === 'miss').sort((a, b) => a.t - b.t);
    const due = beats(log, (s) => s.crank / 2, noise((log[0] as Log[number]).s, 'miss_1').phase);
    const empty = train.filter(({ kind }) => kind === 'miss');
    assert.ok(empty.length >= 15);
    empty.forEach(({ t }) => assert.ok(due.some((at) => Math.abs(at - t) < 0.004)));
    const places = empty.map((one) => train.indexOf(one));
    places.slice(1).forEach((at, i) => assert.equal(at - (places[i] as number), 4, 'three puffs lie between two gaps'));
    const steps = train.slice(1).map(({ t }, i) => t - (train[i] as Born).t);
    assert.ok(Math.max(...steps) < 1.4 * Math.min(...steps), 'as even as the engine turns');
  }
});

test('what is seen is what is heard: the same noises, as loud, no names of troubles', () => {
  for (const cause of [null, ...Object.keys(cars.causes)]) for (const hot of [false, true]) {
    const lit = shop(cause, hot);
    lit.paper.how = { when: 'always', larger: false };
    const air = new InAir(lit.run);
    const ears = new Set<string>();
    const { born } = see(lit, 2.5, FRONT, { each: (s) => {
      for (const { note } of air.hear(s, FRONT.toArray())) if (note !== null) ears.add(note.kind);
    } });
    const eyes = new Set(born.map(({ kind }) => kind as string));
    for (const kind of ears) assert.ok(eyes.has(kind), `${cause}: ${kind} is heard and not seen`);
    // The voice of the engine itself brings these to the ears.
    for (const kind of eyes) assert.ok(ears.has(kind) || ['tick', 'miss', 'puff', 'whine'].includes(kind), `${cause}: ${kind} is seen and not heard`);
  }
});

test('a healthy engine murmurs in small grey, and a trouble stands out', () => {
  const well = see(shop(null, true), 4).born;
  assert.ok(well.length > 4 && well.every(({ plain }) => plain));
  assert.ok(well.filter(({ t }) => t > 3).length <= 5, 'and soon hardly at all');
});

test('the first four are big, then it goes on small, until it changes or somebody leans in', () => {
  const lit = shop('tappet_loose', true);
  const ticks = (born: Born[]) => born.filter(({ kind, plain }) => kind === 'tick' && !plain);
  const first = ticks(see(lit, 3).born);
  assert.ok(first.slice(0, 4).every(({ big }) => big === 1));
  assert.ok(first.slice(10).every(({ big }) => big === 0));
  assert.ok(ticks(see(lit, 0.5, new Vector3(-0.2, 1.2, -1.5)).born).every(({ big }) => big > 0.5), 'leaning in');
  assert.ok(ticks(see(lit, 0.5).born).every(({ big }) => big === 0), 'and back');
  Object.assign(lit.run.live.wheel, { wish: 'rev', aim: 2600 });
  assert.ok(ticks(see(lit, 1.5).born).some(({ big }) => big === 1), 'it goes faster now');
});

test('every clue can be found by whoever stands two metres in front of the car', () => {
  const eye = new PerspectiveCamera(48, 16 / 9, 0.05, 20);
  eye.position.set(0.05, 1.5, -2.95);
  eye.lookAt(0, 0.68, -1.4);
  eye.updateMatrixWorld();
  for (const [cause, hot, least] of [['alt_bearing', true, 1200], ['belt_slack', false, 500], ['tappet_loose', true, 800], ['manifold_leak', false, 600], ['vacuum_leak', true, 2000]] as const) {
    const lit = shop(cause, hot);
    const { geometry } = lit.meshes.find(({ name }) => name === 'paper sounds') as Mesh<BufferGeometry>;
    let [many, pictures] = [0, 0];
    see(lit, 2, eye.position, { each: (_, t) => {
      // By then the first big ones are over.
      if (t < 1.2) return;
      pictures++;
      for (let i = 0; i < geometry.drawRange.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(geometry.getAttribute('position') as BufferAttribute, geometry.index!.getX(i + k)).project(eye)) as [Vector3, Vector3, Vector3];
        // Front and back both count as mesh, but only one of them is seen.
        many += (Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 4) * 640 * 360;
      }
    } });
    assert.ok(many / pictures > least, `${cause}: ${Math.round(many / pictures)} of the pixels of 1280 by 720`);
  }
});

test('off is off, near is near, and always is from across the street', () => {
  const far = new Vector3(0, 1.6, -9);
  const lit = shop('manifold_leak');
  assert.equal(see(lit, 1, far).born.length, 0);
  lit.paper.how = { when: 'always', larger: false };
  assert.ok(see(lit, 1, far).born.length > 5);
  lit.paper.how = { when: 'off', larger: false };
  assert.equal(see(lit, 1).born.length, 0);
  see(lit, 1);
  assert.equal(lit.paper.alive, 0);
  assert.ok(lit.meshes.every(({ visible }) => !visible), 'and costs nothing');
});

test('never a wallpaper: few at idle, at most two hundred whatever happens, in two draw calls', () => {
  for (const cause of Object.keys(cars.causes)) {
    const lit = shop(cause, true);
    let most = 0;
    see(lit, 3, FRONT, { each: () => { most = Math.max(most, lit.paper.alive); } });
    assert.ok(most <= 30, `${cause}: ${most}`);
  }
  const lit = shop('tappet_loose', true);
  const { run, paper, meshes } = lit;
  Object.assign(run.live.wheel, { wish: 'rev', aim: 5200 });
  let most = 0;
  see(lit, 3, FRONT, { each: (s, t) => {
    // Everything at once, as no car ever had it.
    const all = (['tick', 'knock', 'squeal', 'growl', 'hiss', 'hum', 'whine', 'rattle', 'scrape', 'clunk', 'pop', 'miss'] as const).flatMap((kind, k) =>
      ['rocker', 'sump', 'belt', 'carb'].map((at, i) => ({ id: `${kind}${i}x`, kind, at, sync: k > 8 ? 'event' : 'crank', phase: i / 4, rate: 2, hz: k > 8 ? t : (s.rpm / 60) * 2, loud: 1, bright: 0.5, rough: 0.5 }) as Signals['noises'][number]));
    for (let i = 0; i < 3; i++) paper.step(1 / 60, { ...s, crank: (s.crank + i * 0.4) % 2, noises: all }, HOME, FRONT, false);
    most = Math.max(most, paper.alive);
  } });
  assert.ok(most > 120 && most <= MOST, `${most}`);
  assert.equal(meshes.length, 2);
  for (const { geometry } of meshes) {
    const { count } = geometry.drawRange;
    const vertices = geometry.getAttribute('position').count;
    assert.ok(count > 0);
    const index = geometry.index as NonNullable<BufferGeometry['index']>;
    for (let i = 0; i < count; i++) assert.ok(index.getX(i) < vertices);
    assert.ok((geometry.getAttribute('position').array as Float32Array).every(Number.isFinite));
  }
});

test('a shape is born on skin that one sees, near the place, and flies away from it', () => {
  for (const [node, { at }] of Object.entries(cars.cars.keklik!.nodes)) {
    if (!['rocker', 'belt', 'pump', 'alternator', 'dist', 'plugs', 'carb', 'manifold', 'radiator', 'hoses', 'battery', 'front', 'block'].includes(node)) continue;
    const from = new Vector3(...at);
    const exit = hull.exit(from, FRONT, false);
    assert.ok(exit.at.distanceTo(from) < 0.26, `${node} comes out ${exit.at.distanceTo(from).toFixed(2)} m away`);
    assert.ok(exit.way.dot(FRONT.clone().sub(exit.at).normalize()) > 0, `${node} shows itself to the eye`);
    const shut = hull.exit(from, FRONT, true);
    assert.ok(node === 'radiator' || shut.at.y > 0.84 || shut.at.z < -1.7, `${node} is under a shut bonnet: ${shut.at.toArray().map((x) => x.toFixed(2))}`);
  }
});

test('nothing of it shines: paper is a floor under the light of the place, and what it came out of is a cut', () => {
  const lit = shop('tappet_loose', true);
  const [paper] = lit.meshes as [Mesh<BufferGeometry, SceneMaterial>];
  const [mat, position] = [paper.geometry.getAttribute('mat'), paper.geometry.getAttribute('position')];
  let [open, shut, last] = [0, 0, false];
  const cuts: number[] = [];
  see(lit, 3, FRONT, { each: (_, t) => {
    const { uGlowPower, uExposure } = paper.material.uniforms as Record<string, { value: number }>;
    assert.ok(uGlowPower!.value * uExposure!.value < 0.1, 'the lens blooms from about one on');
    assert.ok(outward(paper.geometry) > 0.97, 'no sheet is lit from inside');
    // The inside of a cut is the only thing that has no floor of light.
    let dark = false;
    for (let i = 0; i < paper.geometry.drawRange.count; i++) {
      const corner = (paper.geometry.index as BufferAttribute).getX(i);
      if (mat.getW(corner) === STAYS_CLEAN && position.getY(corner) > 0.5) dark = true;
    }
    if (dark) open++;
    else shut++;
    if (dark && !last) cuts.push(t);
    last = dark;
  } });
  assert.ok(open > 0 && shut > open, `open in ${open} frames, shut in ${shut}`);
  // One counts by it: as many cuts as every other dot.
  assert.ok(Math.abs(cuts.length - (3 * lit.run.car.live.rpm) / 120) < 1.5, `${cuts.length} cuts in three seconds`);
});

test('a tick breaks into four or five splinters: feet together for two poses, each bent, then each for itself', () => {
  const lit = shop('tappet_loose', true);
  const { geometry } = lit.meshes.find(({ name }) => name === 'paper sounds') as Mesh<BufferGeometry>;
  const [position, normal, mat] = ['position', 'normal', 'mat'].map((name) => geometry.getAttribute(name)) as [BufferAttribute, BufferAttribute, BufferAttribute];
  /** Edge, front and back of a splinter, six rows of two corners each. */
  const CORNERS = 36;
  const at = (i: number) => new Vector3().fromBufferAttribute(position, i);
  const middle = (i: number) => at(i).lerp(at(i + 1), 0.5);
  const many = new Set<number>();
  let flying = 0;
  /** The newest first. They are drawn from the oldest on. */
  const born: { at: Vector3; since: number }[] = [];
  watch(lit.run, 3, 1 / 60, (s, dt, t) => {
    lit.paper.step(dt, { ...s, noises: s.noises.filter(({ id }) => id === 'tappet_1') }, HOME, FRONT, false);
    for (const { at: where, ago } of lit.paper.births) born.unshift({ at: where.clone(), since: t - ago });
    const oldest = born[lit.paper.alive - 1];
    if (oldest === undefined) return;
    const pose = Math.floor((t - oldest.since) * 12 + 1e-6);
    // White fronts tell the splinters from the cut they came out of.
    const fronts: number[] = [];
    let used = 0;
    for (let i = 0; i < geometry.drawRange.count; i++) used = Math.max(used, geometry.index!.getX(i));
    for (let i = 12; i < used && (mat.getW(i) & FRESH) !== 0; i += CORNERS) fronts.push(i);
    if (lit.paper.alive === 1) many.add(fronts.length);
    // The next tick may have come meanwhile. Four of them are surely of this one.
    fronts.length = 4;
    const long = fronts.map((i) => [0, 2, 4, 6, 8].reduce((sum, r) => sum + middle(i + r).distanceTo(middle(i + r + 2)), 0));
    long.slice(1).forEach((one, k) => assert.ok(one < (long[k] as number) * 0.95, 'each is shorter than the one before'));
    for (const i of fronts) {
      const bend = (new Vector3().fromBufferAttribute(normal, i).angleTo(new Vector3().fromBufferAttribute(normal, i + 10)) * 180) / Math.PI;
      assert.ok(bend > 32 && bend < 80, `bent by ${bend.toFixed(0)} degrees`);
    }
    const feet = Math.max(...fronts.map((i) => middle(i).distanceTo(oldest.at)));
    if (pose < 2) assert.ok(feet < 0.004, `a foot stands ${(feet * 1000).toFixed(1)} mm beside the cut`);
    else {
      flying++;
      assert.ok(feet > 0.01, 'they have let go');
    }
  });
  assert.deepEqual([...many].sort(), [4, 5]);
  assert.ok(flying > 20);
});

test('white that was just torn gets its light from the room, in the program that is really drawn', () => {
  const { meshes } = shop(null);
  const { material } = meshes.find(({ name }) => name === 'paper sounds') as Mesh<BufferGeometry, SceneMaterial>;
  const shader = { fragmentShader: material.fragmentShader };
  material.onBeforeCompile(shader as never, null as never);
  assert.equal(shader.fragmentShader.split('torn(s, lookShade(s))').length, 2);
  assert.ok(shader.fragmentShader.indexOf('vec3 torn(Surface s') < shader.fragmentShader.lastIndexOf('void main() {'));
});
