/** Ten minutes of nothing to do. Nobody who watches may notice that it is made by a machine. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { ClipName, Person } from '../../src/world/people/act.ts';
import { boneAt } from '../puppet/people.ts';
import { Corner, EVERYBODY, THREE } from './cast.ts';

const MINUTES = 10;
const PLACES: Readonly<Record<string, readonly [at: readonly [number, number, number], yaw: number]>> = { hayri: [[1.35, 0, 3.2], 60], fikret: [[-1.45, 0, -1.25], -80], sabri: [[0, 0, 0], 0], 'stranger:4': [[2.0, 0, 3.9], 40], 'stranger:9': [[0.6, 0, 4.2], 10] };

interface Did {
  readonly name: ClipName;
  readonly from: number;
  to: number;
}
/** What somebody did, when, and how his head and hands were in every pose. */
async function ten(name: string): Promise<{ did: Did[]; poses: number[][]; corner: Corner; person: Person }> {
  const corner = await Corner.open();
  const person = await corner.comes(name);
  if (name === 'sabri') person.placeSeated(person.around.seat?.('stool') as never);
  else person.place(new Vector3(...PLACES[name]![0]), PLACES[name]![1]);
  person.waits();
  const did: Did[] = [];
  const poses: number[][] = [];
  for (let i = 0; i < MINUTES * 60 * 12; i++) {
    corner.pass();
    const now = person.doing[0];
    const last = did.at(-1);
    if (now !== undefined && (last === undefined || last.name !== now || last.to < i - 1)) did.push({ name: now, from: i, to: i });
    else if (now !== undefined && last !== undefined) last.to = i;
    const { root } = person.puppet.moves;
    poses.push((['head', 'hand_r', 'hand_l'] as const).flatMap((bone) => boneAt(person.puppet, bone).sub(root).toArray()));
  }
  return { did, poses, corner, person };
}

const seen = new Map<string, ReturnType<typeof ten>>();
const watched = (name: string) => {
  if (!seen.has(name)) seen.set(name, ten(name));
  return seen.get(name) as ReturnType<typeof ten>;
};

for (const name of EVERYBODY) {
  test(`${name} waits for ten minutes and never does the same thing by the clock`, async () => {
    const { did } = await watched(name);
    const names = did.map((d) => d.name);
    const kinds = new Set(names);
    assert.ok(did.length > 25, `only ${did.length} things in ten minutes`);
    assert.ok(kinds.size >= 8, `only ${[...kinds].join(', ')}`);
    // Nothing takes up more than a third of what he does.
    for (const kind of kinds) assert.ok(names.filter((n) => n === kind).length < Math.max(6, names.length * 0.34), `${kind} is nearly all he does: ${names.join(' ')}`);
    // Four things in the same order twice would be noticed.
    const fours = names.slice(0, -3).map((_, i) => names.slice(i, i + 4).join(' '));
    assert.equal(new Set(fours).size, fours.length, `the same four again: ${names.join(' ')}`);
    // And so would a beat: pauses are different from one another.
    const pauses = did.slice(1).map((d, i) => d.from - (did[i] as Did).to);
    const middle = pauses.reduce((a, b) => a + b, 0) / pauses.length;
    const wide = Math.sqrt(pauses.reduce((a, b) => a + (b - middle) ** 2, 0) / pauses.length);
    assert.ok(wide > middle * 0.45, `pauses of ${(middle / 12).toFixed(1)} s, give or take ${(wide / 12).toFixed(1)}`);
    assert.ok(Math.max(...pauses) < 45 * 12, `nothing at all for ${(Math.max(...pauses) / 12).toFixed(0)} s`);
  });

  test(`no two seconds of ${name}'s ten minutes are like two others`, async () => {
    const { poses } = await watched(name);
    // How far three bones are apart, on average, between one second and a half and every other one that has as much going on in it.
    const long = 18;
    const lively = (i: number): number => {
      let sum = 0;
      for (let k = 1; k < long; k++) for (let b = 0; b < 9; b++) sum += Math.abs((poses[i + k]![b] as number) - (poses[i + k - 1]![b] as number));
      return sum;
    };
    const starts: number[] = [];
    for (let i = 60; i + long < poses.length; i += 9) if (lively(i) > 1.4) starts.push(i);
    let [nearest, where] = [Infinity, ''];
    for (const [n, i] of starts.entries()) {
      for (const j of starts.slice(n + 1)) {
        if (j - i < long * 2) continue;
        // The later one may have begun a few poses sooner or later.
        for (let off = -4; off <= 4; off += 2) {
          let sum = 0;
          for (let k = 0; k < long && sum < nearest * long * 3; k += 1) {
            const [a, b] = [poses[i + k]!, poses[Math.min(poses.length - 1, j + k + off)]!];
            for (const c of [0, 3, 6]) sum += Math.hypot((a[c] as number) - (b[c] as number), (a[c + 1] as number) - (b[c + 1] as number), (a[c + 2] as number) - (b[c + 2] as number));
          }
          const apart = sum / long / 3;
          if (apart < nearest) [nearest, where] = [apart, `${(i / 12).toFixed(1)} s and ${(j / 12).toFixed(1)} s`];
        }
      }
    }
    assert.ok(starts.length > 20, `he hardly moves: ${starts.length}`);
    assert.ok(nearest > 0.006, `${where} are the same to ${(nearest * 1000).toFixed(1)} mm`);
  });
}

test('nobody ever holds still like a photograph', async () => {
  for (const name of THREE) {
    const { poses } = await watched(name);
    let [still, longest] = [0, 0];
    for (let i = 1; i < poses.length; i++) {
      const moved = Math.max(...poses[i]!.map((x, k) => Math.abs(x - (poses[i - 1]![k] as number))));
      still = moved < 0.0002 ? still + 1 : 0;
      longest = Math.max(longest, still);
    }
    assert.ok(longest < 12, `${name} is a photograph for ${(longest / 12).toFixed(1)} s`);
  }
});

test('Sabri feels the wall when the compressor starts, and the others look', async () => {
  const corner = await Corner.open();
  const [sabri, hayri] = [await corner.comes('sabri'), await corner.comes('hayri')];
  sabri.placeSeated(sabri.around.seat?.('stool') as never);
  hayri.place(new Vector3(1.35, 0, 3.4), 60);
  for (const person of [sabri, hayri]) {
    person.waits();
    person.notice('compressor', 'compressor');
  }
  const did = { sabri: new Set<string>(), hayri: new Set<string>() };
  for (let i = 0; i < 30; i++) {
    corner.pass();
    sabri.doing.forEach((d) => did.sabri.add(d));
    hayri.doing.forEach((d) => did.hayri.add(d));
  }
  assert.ok(did.sabri.has('feels_wall') && did.hayri.has('startled'), `${[...did.sabri].join()} and ${[...did.hayri].join()}`);
});

test('an engine that screams with nobody at work: after half a minute everybody has something to say about it', async () => {
  for (const name of THREE) {
    const corner = await Corner.open();
    const person = await corner.comes(name);
    if (name === 'sabri') person.placeSeated(person.around.seat?.('stool') as never);
    else person.place(new Vector3(-1.4, 0, -1.2), -80);
    person.waits();
    person.ears.noise = 'screams';
    corner.starts();
    const began: number[] = [];
    for (let i = 0; i < 80 * 12; i++) {
      corner.pass();
      if (person.doing.includes('minds') && (began.length === 0 || i - (began.at(-1) as number) > 200)) began.push(i / 12);
    }
    assert.ok(began.length >= 2 && (began[0] as number) > 27 && (began[0] as number) < 36, `${name} minds it at ${began.map((t) => t.toFixed(0)).join(', ')} s`);
  }
});

test('whoever works beside him keeps him quiet', async () => {
  const corner = await Corner.open();
  const sabri = await corner.comes('sabri');
  sabri.placeSeated(sabri.around.seat?.('stool') as never);
  sabri.waits();
  sabri.ears.noise = 'screams';
  corner.starts();
  for (let i = 0; i < 80 * 12; i++) {
    if (i % 60 === 0) sabri.notice('work');
    corner.pass();
    assert.ok(!sabri.doing.includes('minds'));
  }
});
