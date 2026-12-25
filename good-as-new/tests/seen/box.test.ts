import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { BufferGeometry, Mesh, Object3D } from 'three';
import { Cable } from '../../src/hands/cable.ts';
import { Scribbler } from '../../src/hands/scribbler.ts';
import type { Cue } from '../../src/hands/scribbler.ts';
import { Till } from '../../src/hands/till.ts';
import { Sheet } from '../../src/world/fx/sheet.ts';
import { DOTS_AT, NEEDLE_AT, PACE, Roll, WIDE, lineOf } from '../../src/world/fx/strip.ts';
import type { Strip } from '../../src/world/fx/strip.ts';
import type { CarRun } from '../../src/sim/index.ts';
import { table } from '../car-view/lab.ts';
import { idling, mould, outward, watch } from './lab.ts';

const kit = await mould('tools');
const { materials } = table().stage;

function set(run: CarRun): { box: Scribbler; find: (name: string) => Object3D; cues: Cue[]; live: (seconds: number, cranking: number, each?: () => void) => void } {
  const tools = kit.make();
  const box = new Scribbler(materials, tools, run);
  const cues: Cue[] = [];
  return {
    box, cues, find: (name) => tools.find(`turn:scribbler.${name}`),
    live: (seconds, cranking, each = () => {}) => {
      box.cranking = cranking;
      watch(run, seconds, 1 / 60, (s, dt) => {
        box.step(dt, s, 80);
        cues.push(...box.cues);
        each();
      });
    },
  };
}

test('it writes while somebody turns, and gives a strip that says where and when', () => {
  const { box, cues, live } = set(idling('tappet_loose', true));
  box.rod = 'rocker';
  live(0.5, 0);
  assert.equal(box.written, 0);
  assert.equal(box.tear(), null, 'nothing to tear');
  live(2, 1);
  live(1, 0);
  assert.ok(!box.running);
  assert.ok(Math.abs(box.written - 2 * (PACE / 1000)) < 0.03, `${box.written} m`);
  const written = box.written;
  const strip = box.tear(4) as Strip;
  assert.deepEqual([strip.node, strip.heat, strip.day], ['rocker', 80, 4]);
  assert.ok(strip.rpm > 600 && strip.rpm < 1000);
  assert.ok(Math.abs(strip.long - written * 1000) < 0.5);
  assert.deepEqual(cues, ['key', 'stop']);
  // Nothing of the last place gets onto the strip of the next one.
  assert.equal(box.written, 0);
  live(1, 1);
  const next = box.tear(4) as Strip;
  assert.deepEqual(box.cues.slice(-2), ['bell', 'tear']);
  assert.ok(next.dots.length > 5 && next.dots.every((at) => at >= 0));
  assert.notEqual(next.luck, strip.luck);
});

test('its fingers do what the paper says', () => {
  const { box, find, live } = set(idling('tappet_loose', true));
  box.rod = 'rocker';
  live(0.3, 1);
  let [most, nods, down] = [0, 0, false];
  const before = find('crank').rotation.x;
  live(2, 1, () => {
    most = Math.max(most, Math.abs(find('pen').rotation.y));
    const now = find('dots').rotation.z > -0.03;
    if (now && !down) nods++;
    down = now;
  });
  assert.ok(most > 0.08 && most < 0.3, `the pen swings ${most} rad`);
  assert.ok(nods >= 24 && nods <= 32, `${nods} dots in two seconds`);
  assert.ok(Math.abs(find('crank').rotation.x - before) > 5);
  assert.ok(find('flag').position.y > find('switch').position.y, 'the flag is up');
  live(1, 0);
  const still = find('pen').rotation.y;
  live(0.2, 0);
  assert.equal(find('pen').rotation.y, still, 'where the line ends, the pen stands');
});

test('what is on the machine is saved with it', () => {
  const { box, live } = set(idling('alt_bearing', true));
  box.rod = 'alternator';
  live(1.5, 1);
  const saved = JSON.parse(JSON.stringify(box.save())) as ReturnType<Scribbler['save']>;
  const other = set(idling('alt_bearing', true)).box;
  other.load(saved);
  assert.equal(other.rod, 'alternator');
  const [a, b] = [box.tear(), other.tear()] as [Strip, Strip];
  assert.equal(a.line.slice(0, 200), b.line.slice(0, 200));
  assert.equal(a.dots.length, b.dots.length);
});

test('the cable hangs from the clip to the rod, and swings when one goes away with it', () => {
  const cable = new Cable(materials);
  const [from, to, up] = [new Vector3(0, 0, 0), new Vector3(0.5, 0.1, 0.2), new Vector3(0, 0.2, 0.98)];
  cable.hang(1 / 60, from, up, to, up);
  const all = corners(cable);
  assert.ok((all[0] as Vector3).distanceTo(from) < 0.01 && (all.at(-1) as Vector3).distanceTo(to) < 0.01);
  assert.ok(outward(cable.geometry) > 0.99);
  const low = () => Math.min(...corners(cable).map(({ y }) => y));
  const still = low();
  assert.ok(still < 0 && still > -0.2, `it hangs through ${still}`);
  to.y += 0.2;
  cable.hang(1 / 60, from, up, to, up);
  const belly = low();
  for (let i = 0; i < 600; i++) cable.hang(1 / 60, from, up, to, up);
  assert.ok(Math.abs(low() - belly) > 0.004, 'the belly comes later than the hand');
  cable.dispose();
});

const corners = (mesh: Mesh<BufferGeometry>): Vector3[] => {
  const at = mesh.geometry.getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i));
};

test('the paper runs over the drum, down, and rolls itself up without ever tearing or crossing the floor', () => {
  for (const fall of [0, 0.84]) {
    const till = new Till(materials);
    till.fall = fall;
    const roll = new Roll();
    const paper = till.children[0] as Mesh<BufferGeometry>;
    for (let n = 0; n < 300; n++) {
      roll.write(5, 1 / 24, () => 3 * Math.sin(n), n % 2 === 0 ? [0] : []);
      till.follow(roll);
      const all = corners(paper).filter((_, i) => i % 4 === 0);
      assert.ok(all.every(({ x, y, z }) => Number.isFinite(x + y + z)));
      assert.ok(Math.min(...all.map(({ y }) => y)) > -0.1236 - fall - 0.003, `below the floor after ${n * 5} mm`);
      const steps = all.slice(1).map((p, i) => p.distanceTo(all[i] as Vector3));
      assert.ok(Math.max(...steps) < 0.03, `a jump of ${Math.max(...steps).toFixed(3)} m after ${n * 5} mm at ${fall}`);
    }
    // Paper and ink look away from the box, or the light would fall on them from inside.
    for (const mesh of till.children as Mesh<BufferGeometry>[]) assert.ok(outward(mesh.geometry) > 0.99, `${outward(mesh.geometry)}`);
    const wide = corners(paper).map(({ x }) => x);
    assert.ok(Math.abs(Math.max(...wide) - Math.min(...wide) - WIDE / 1000) < 1e-6);
  }
});

test('in the hand it is as long as it was, curls and comes to rest, with its ink on it', () => {
  const { box, live } = set(idling('plug_fouled', true));
  box.rod = 'block';
  live(2.6, 1);
  const strip = box.tear() as Strip;
  const sheet = new Sheet(materials, strip);
  const [paper, ink] = sheet.children as [Mesh<BufferGeometry>, Mesh<BufferGeometry>];
  const span = () => { const x = corners(paper).map((p) => p.x); return Math.max(...x) - Math.min(...x); };
  sheet.rest = 0;
  for (let i = 0; i < 300; i++) sheet.step(1 / 60);
  assert.ok(Math.abs(span() * 1000 - strip.long) < 9, `${(span() * 1000).toFixed(0)} mm of ${strip.long}`);
  sheet.curl = 34;
  sheet.step(1 / 600);
  assert.ok(span() * 1000 < strip.long * 0.75, 'it comes off with a curl');
  sheet.step(4);
  assert.ok(Math.abs(sheet.curl) < 0.05);
  // First moment on the left, dots at the bottom: a hand reads it like a line of writing.
  const at = ink.geometry.getAttribute('ink');
  corners(ink).forEach((p, i) => {
    assert.ok(Math.abs(at.getY(i) - (p.x * 1000 + strip.long / 2) / strip.long) < 0.02);
    assert.ok(Math.abs(p.y * 1000 + (at.getX(i) * 496) / 8 - WIDE / 2) < 0.1);
  });
  assert.ok(DOTS_AT > 0 && NEEDLE_AT < 0 && lineOf(strip).some((mm) => mm > 2));
  assert.ok(outward(paper.geometry) > 0.99 && outward(ink.geometry) > 0.99);
  sheet.over(strip, 20);
  assert.equal(sheet.children.length, 3);
  sheet.over(null);
  assert.equal(sheet.children.length, 2);
  sheet.dispose();
});
