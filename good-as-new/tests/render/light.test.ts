import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAYLIGHT, mixDaylight, shining, sunDirection } from '../../src/world/render/daylight.ts';
import { GRADES, LUT_REACH, applyGrade, develop, film, lutLight, lutPlace } from '../../src/world/render/grade.ts';
import type { Rgb } from '../../src/world/render/palette.ts';
import { PUPPET_FILM } from '../../src/world/looks/look.ts';
import { evenVolume } from '../../src/world/render/place.ts';
import { AutoScale, QUALITY } from '../../src/world/render/quality.ts';

const near = (a: number, b: number, by = 1e-3) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('half way between two lights is half the light, not half the hex numbers', () => {
  const { morning, evening } = DAYLIGHT;
  const mixed = shining(mixDaylight(morning, evening, 0.5).inside.door);
  const [a, b] = [shining(morning.inside.door), shining(evening.inside.door)];
  mixed.forEach((c, i) => near(c, ((a[i] as number) + (b[i] as number)) / 2, 0.01));
});

test('the ends of a mix are the states themselves', () => {
  for (const [t, state] of [[0, DAYLIGHT.rain], [1, DAYLIGHT.noon]] as const) {
    const mixed = mixDaylight(DAYLIGHT.rain, DAYLIGHT.noon, t);
    shining(mixed.sun).forEach((c, i) => near(c, shining(state.sun)[i] as number, 0.05));
    near(mixed.exposure.inside, state.exposure.inside);
    near(mixed.exposure.outside, state.exposure.outside);
    near(mixed.wet, state.wet);
    assert.deepEqual(mixed.grade, state.grade);
  }
});

test('the sun stands where the numbers say', () => {
  const [x, y, z] = sunDirection({ towards: 90, height: 0 });
  near(x, 1);
  near(y, 0);
  near(z, 0);
  near(sunDirection({ towards: 0, height: 90 })[1], 1);
  assert.ok(sunDirection({ towards: 0, height: 10 })[2] < 0, '0 degrees is towards -Z');
});

test('the film curve only ever rises and never leaves the screen', () => {
  let before = -1;
  for (let x = 0; x < 40; x += 0.01) {
    const y = film(x, PUPPET_FILM.tone);
    assert.ok(y >= before && y >= 0 && y <= 1.0001, `at ${x}`);
    before = y;
  }
});

test('red paint in the sun stays red', () => {
  const [r, g, b] = develop([2.4, 0.16, 0.12], PUPPET_FILM.tone);
  assert.ok(r > 0.75, 'bright');
  assert.ok(g < r * 0.45 && b < r * 0.45, `washed out: ${[r, g, b]}`);
  const grey = develop([0.5, 0.5, 0.5], PUPPET_FILM.tone);
  near(grey[0], grey[2], 1e-6);
});

test('the neutral grade changes nothing', () => {
  const colour: Rgb = [0.2, 0.4, 0.6];
  applyGrade(colour, GRADES.neutral).forEach((c, i) => near(c, colour[i] as number, 1e-6));
});

test('places in the grade table and light lead to each other', () => {
  for (const light of [0, 0.004, 0.18, 1, 7, LUT_REACH]) near(lutLight(lutPlace(light)), light, light * 1e-6 + 1e-9);
});

test('even light is stored the way baked light is', () => {
  const volume = evenVolume({
    door: { level: 0.5, from: [0, 1, 0] }, bounce: { level: 0, from: [0, 0, 0] },
    tubes: { level: 1, from: [-1, 0, 0] }, fire: { level: 0.2, from: [0, 0, 0] },
  });
  const data = (volume.texture.image as { data: Uint8Array }).data;
  assert.deepEqual([...data.slice(0, 4)], [128, 255, 128, 255]);
  assert.equal(data[7], 0, 'no light, whatever the direction');
  assert.equal(data[8], 0, 'from -X');
  near(volume.reach.x, 0.5);
  volume.dispose();
});

test('low costs less than medium and medium less than high', () => {
  const { low, medium, high } = QUALITY;
  for (const key of ['samples', 'craft', 'sunMap', 'lampMap', 'mirror', 'shades', 'bloomSteps', 'density'] as const) {
    assert.ok(low[key] <= medium[key] && medium[key] <= high[key], key);
  }
});

const run = (scale: AutoScale, dt: number, seconds: number) => {
  for (let t = 0; t < seconds; t += dt) scale.update(dt);
  return scale.scale;
};

test('the resolution falls on a slow machine, but not below its floor', () => {
  const scale = new AutoScale(0.6);
  const soon = run(scale, 1 / 25, 4);
  assert.ok(soon < 1);
  assert.equal(run(scale, 1 / 25, 60), 0.6);
});

test('the resolution stays on a fast machine and survives one hiccup', () => {
  const scale = new AutoScale(0.6);
  run(scale, 1 / 60, 5);
  scale.update(0.1);
  assert.equal(run(scale, 1 / 60, 5), 1);
});
