import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BufferGeometry, Mesh } from 'three';
import { Tea } from '../../src/world/fx/tea.ts';
import { Waves, bessel, engineLift } from '../../src/world/fx/waves.ts';
import type { CauseId } from '../../src/sim/index.ts';
import { table } from '../car-view/lab.ts';
import { idling, mould, outward, watch } from './lab.ts';

const kit = await mould('tools');
const { materials } = table().stage;
/** Points of a ring of tea. */
const AROUND = 48;

/** Largest swing of each note in the last two of four seconds, millimetres, by direction and speed. */
function stir(cause: CauseId | null, hot = true, change: (tea: Tea) => void = () => {}) {
  const run = idling(cause, hot);
  const tools = kit.make();
  const tea = new Tea(materials, tools, run.spec.engine.cylinders);
  change(tea);
  const most = tea.waves.swings.map(({ m, hz }) => ({ m, hz, high: 0 }));
  watch(run, 4, 1 / 60, (s, dt, t) => {
    tea.step(dt, s);
    if (t > 2) tea.waves.swings.forEach(({ high }, i) => { most[i]!.high = Math.max(most[i]!.high, Math.abs(high) * 1000); });
  });
  const sum = (which: (one: { m: number; hz: number }) => boolean) => most.filter(which).reduce((a, { high }) => a + high, 0);
  return { rings: sum(({ m, hz }) => m === 0 && hz > 25), limp: sum(({ m, hz }) => m === 0 && hz < 12), corner: sum(({ m }) => m > 0), tea };
}

test('a glass has the notes that water has in it', () => {
  assert.ok(Math.abs(bessel(0, 2.4048)) < 1e-4 && Math.abs(bessel(1, 3.8317)) < 1e-4, 'zeros of J0 and J1');
  const { hertz } = new Waves(0.0232, 0.05);
  const first = (m: number) => Math.min(...hertz.filter((one) => one.m === m).map(({ hz }) => hz));
  // Coffee in a cup slops over at about three to four swings a second, a tea glass is narrower.
  assert.ok(first(1) > 4 && first(1) < 5, `${first(1)}`);
  assert.ok(first(0) > 6.3 && first(0) < 7.6, `${first(0)}`);
});

test('four that push alike are fine rings, and one that does not is a limp', () => {
  const [well, dead] = [stir(null), stir('plug_fouled')];
  assert.ok(well.rings > well.limp && well.rings > 0.1 && well.rings < 0.6, `rings ${well.rings.toFixed(2)} mm, limp ${well.limp.toFixed(2)}`);
  assert.ok(dead.limp > 8 * well.limp && dead.limp > 0.8 && dead.limp < 5, `limp ${dead.limp.toFixed(2)} mm`);
  assert.ok(dead.corner > 5 * well.corner);
});

test('a bearing, a belt and a tappet leave the tea in peace: it only knows how evenly the engine pushes', () => {
  const well = stir(null);
  for (const cause of ['alt_bearing', 'belt_slack', 'tappet_loose', 'manifold_leak'] as const) {
    const other = stir(cause);
    assert.ok(other.limp < well.limp * 2.5 && other.limp < 0.35, `${cause}: ${other.limp.toFixed(2)} mm`);
  }
});

test('on the bench it hardly moves, a door makes it slosh, and then it calms down', () => {
  assert.ok(stir('plug_fouled', true, (tea) => { tea.shaken = 0.1; }).limp < 0.3);
  const run = idling(null, true);
  const tea = new Tea(materials, kit.make(), run.spec.engine.cylinders);
  tea.shaken = 0;
  watch(run, 1, 1 / 60, (s, dt) => tea.step(dt, s));
  assert.ok(tea.unrest < 0.01);
  tea.jolt(1);
  let most = 0;
  watch(run, 0.5, 1 / 60, (s, dt) => { tea.step(dt, s); most = Math.max(most, tea.unrest); });
  assert.ok(most > 1.5, `${most} mm`);
  watch(run, 4, 1 / 60, (s, dt) => tea.step(dt, s));
  assert.ok(tea.unrest < most / 8, `${tea.unrest} mm after four seconds`);
  // Whoever carries it notices as well.
  tea.root.position.x += 0.02;
  watch(run, 0.2, 1 / 60, (s, dt) => tea.step(dt, s));
  assert.ok(tea.unrest > 0.5);
});

test('the skin stays in the glass, whole, and one can drink from it', () => {
  const tools = kit.make();
  const run = idling('plug_fouled', false);
  const tea = new Tea(materials, tools, run.spec.engine.cylinders);
  const skin = tools.find('tea_glass.tea').children.find(({ name }) => name === 'skin of the tea') as Mesh<BufferGeometry>;
  const position = skin.geometry.getAttribute('position');
  const body = (tools.find('tea_glass.tea').children.find(({ name }) => name === 'tea') as Mesh<BufferGeometry>).geometry.getAttribute('position');
  const span = (k: 'getX' | 'getY') => { const all = Array.from({ length: position.count }, (_, i) => position[k](i)); return [Math.min(...all), Math.max(...all)] as const; };
  watch(run, 2, 1 / 60, (s, dt) => {
    tea.step(dt, s);
    const [low, high] = span('getY');
    assert.ok(low > 0.066 && high < 0.0916, `${low} to ${high}`);
    // No gap between it and what is below it, however high a wave stands at the wall.
    for (let i = 1; i <= AROUND; i++) for (const k of ['getX', 'getY', 'getZ'] as const) assert.equal(body[k](body.count - i), position[k](position.count - i));
  });
  for (const mesh of tools.find('tea_glass.tea').children as Mesh<BufferGeometry>[]) if (mesh.name !== '') assert.ok(outward(mesh.geometry) > 0.99, `${mesh.name} ${outward(mesh.geometry)}`);
  const full = span('getX')[1];
  tea.level = 0.35;
  assert.ok(span('getY')[1] < 0.06 && span('getX')[1] < full);
});

test('what the engine does to a glass is nothing on average', () => {
  const four = [0, 0.5, 1, 1.5].map((fires) => ({ fires, push: 1 }));
  let sum = 0;
  for (let i = 0; i < 400; i++) sum += engineLift(four, i / 200).lift;
  assert.ok(Math.abs(sum / 400) < 0.02);
  assert.ok(Math.abs(engineLift(four, 0.1).x) < 1e-12);
});

test('there is one tea in the glass, not a still one inside it', () => {
  const tools = kit.make();
  new Tea(materials, tools, idling(null, true).spec.engine.cylinders);
  const seen: string[] = [];
  tools.find('take:tea_glass').traverse((one) => { if ((one as Mesh).isMesh && one.visible && one.parent?.visible) seen.push(one.name === '' ? one.parent.name : one.name); });
  assert.deepEqual(seen.filter((name) => name !== '').sort(), ['gold line', 'skin of the tea', 'tea', 'tea_glass.glass']);
});
