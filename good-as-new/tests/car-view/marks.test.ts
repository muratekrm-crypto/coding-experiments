/** Small things that grow on a part: they have to look outward, and lie on the part and not in it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { BURNS, fur, hole, scale, split, stud } from '../../src/world/car/marks.ts';
import { atOnce } from '../../src/world/car/steps.ts';
import { Tube } from '../../src/world/car/tube.ts';
import { colourIndex } from '../../src/world/render/vertex.ts';

const UP = new Vector3(0, 1, 0);

/** Triangles that a camera outside of a thing sees, and those it doesn't. */
function faces(geometry: BufferGeometry): { out: number; inward: number } {
  const [position, normal, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.index!];
  const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const sum = new Vector3();
  let [out, inward] = [0, 0];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index.getX(i + k)) as [number, number, number];
    a.fromBufferAttribute(position, corners[0]);
    b.fromBufferAttribute(position, corners[1]).sub(a);
    c.fromBufferAttribute(position, corners[2]).sub(a);
    sum.set(0, 0, 0);
    for (const k of corners) sum.add(n.fromBufferAttribute(normal, k));
    const way = b.cross(c);
    if (way.lengthSq() < 1e-22) continue;
    if (way.dot(sum) > 0) out++;
    else inward++;
  }
  return { out, inward };
}

/** A hose with a hairpin in it, as the shortest lead of the engine has. */
const bent = new TubeGeometry(new CatmullRomCurve3([[0, 0, 0], [0.05, 0.012, 0], [0.085, 0.004, 0.01], [0.09, -0.012, 0.028], [0.06, -0.02, 0.03]].map((p) => new Vector3(...p))), 48, 0.0045, 9) as BufferGeometry;

test('every growth looks outward', () => {
  const tube = Tube.of(bent, new Vector3());
  const box = new BoxGeometry(0.06, 0.02, 0.06, 6, 3, 6) as BufferGeometry;
  const all: Record<string, BufferGeometry> = {
    split: split(tube, UP), burn: split(tube, UP, BURNS), fur: fur(box, 'clamp', new Vector3(), 0.03, 30).geometry,
    scale: atOnce(scale(box, 'cap', new Vector3(0, 0.01, 0), new Vector3(0, -1, 0), { reach: 0.03, hidden: 0.002, count: 60 })).geometry, hole: hole(0.006), stud: stud(0.004, 0.012),
  };
  for (const [name, geometry] of Object.entries(all)) {
    const { out, inward } = faces(geometry);
    assert.ok(out > 5 && inward <= 0.05 * out, `${name}: ${out} triangles look outward, ${inward} inward`);
  }
});

test('a tear lies on the rubber, in a hairpin too', () => {
  const tube = Tube.of(bent, new Vector3());
  const curve = (bent as TubeGeometry).parameters.path;
  const middle = curve.getSpacedPoints(400);
  for (const burnt of [undefined, BURNS]) {
    const position = split(tube, UP, burnt).getAttribute('position');
    const p = new Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const away = Math.min(...middle.map((on) => on.distanceTo(p)));
      // Nine sides: between two corners the skin is six hundredths of the radius further in.
      assert.ok(away > 0.0045 * 0.94 && away < 0.0045 * 1.35, `corner ${i} is ${(away * 1000).toFixed(2)} mm from the middle of a hose of 4.5`);
    }
  }
});

test('the dark in a split is black by itself, and on both sides', () => {
  const geometry = split(Tube.of(bent, new Vector3()), UP);
  const [mat, index] = [geometry.getAttribute('mat'), geometry.index!];
  const soot = colourIndex('soot');
  let dark = 0;
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index.getX(i + k));
    if (!corners.some((k) => mat.getY(k) === soot)) continue;
    // What a triangle is made of comes from its last corner.
    assert.equal(mat.getY(corners[2]!), soot, `triangle ${i / 3} has a black corner and is of rubber`);
    dark++;
  }
  assert.ok(dark >= 40, `${dark} dark triangles`);
});
