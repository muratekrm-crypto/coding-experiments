/** Dish, cloth, bottles, rod and tea stand on the same two hands' width of sheet metal, and nothing of it stands in anything else, or on a hem. */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { DISH_RADIUS } from '../../../src/hands/dish.ts';
import { STANDS } from '../../../src/hands/verbs/places.ts';
import { lab } from './lab.ts';
import type { Lab } from './lab.ts';

let l: Lab;
before(async () => { l = await lab(); });

/** Metres: the foot of a glass of tea, half a blade, and how much narrower the foot of the dish is than its rim. A blade fits under that. */
const [GLASS, BLADE, RIM] = [0.02, 0.006, 0.014];
/** Metres a foot may sink into something, and be above the ground that it rests on. */
const [SINKS, RESTS] = [0.006, 0.008];
/** And a dish, under which a wing falls off to both sides. */
const TILTS = 0.045;
/** Of the thirteen places of a foot, so many have to have ground under them. */
const ENOUGH = 7;

interface Stood {
  readonly name: string;
  readonly at: Vector3;
  readonly tall: number;
  readonly wide: number;
  /** Half of a thing that lies there. */
  readonly along?: Vector3;
}

/** What is there when somebody leans in at that place. */
function stood(): Stood[] {
  const { kit, tea } = l.senses;
  const all: Stood[] = [...kit.pieces.values()].map(({ home, spec: { name, tall, wide, along } }) => {
    const at = new Vector3().setFromMatrixPosition(home);
    return along === undefined ? { name, at, tall, wide } : { name, at, tall, wide: BLADE, along: new Vector3(along, 0, 0).transformDirection(home).multiplyScalar(along) };
  });
  all.push({ name: 'dish', at: l.bench.dish.getWorldPosition(new Vector3()), tall: 0.02, wide: DISH_RADIUS });
  assert.ok(tea.at !== null, 'there is tea wherever one leans in');
  all.push({ name: 'tea', at: tea.at, tall: 0.09, wide: GLASS });
  return all;
}

const flat = ({ x, z }: Vector3): Vector3 => new Vector3(x, 0, z);

/** Metres between their edges, seen from above. */
function between(a: Stood, b: Stood): number {
  if (a.along === undefined && b.along !== undefined) return between(b, a);
  const under = a.along !== undefined && b.name === 'dish' ? RIM : 0;
  const { at, along = new Vector3() } = a;
  const [from, way] = [flat(at).sub(flat(along)), flat(along).multiplyScalar(2)];
  const share = way.lengthSq() === 0 ? 0 : Math.min(1, Math.max(0, flat(b.at).sub(from).dot(way) / way.lengthSq()));
  return from.addScaledVector(way, share).distanceTo(flat(b.at)) - a.wide - b.wide + under;
}

/** Whether the cloth lies there, seen from above. */
function clothAt(): (x: number, z: number) => boolean {
  const { cloth } = l.bench;
  const geometry = cloth.geometry as BufferGeometry;
  const [place, index] = [geometry.getAttribute('position')!, geometry.getIndex()!];
  const at = Array.from({ length: place.count }, (_, i) => new Vector3().fromBufferAttribute(place, i).applyMatrix4(cloth.matrixWorld));
  const side = (a: Vector3, b: Vector3, x: number, z: number) => (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
  return (x, z) => {
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((n) => at[index.getX(i + n)]!) as [Vector3, Vector3, Vector3];
      const [p, q, r] = [side(a, b, x, z), side(b, c, x, z), side(c, a, x, z)];
      if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0)) return true;
    }
    return false;
  };
}

/** The middle of a foot and twelve places on its edge. */
const footOf = ({ at, wide }: Stood): [number, number][] =>
  [[at.x, at.z], ...Array.from({ length: 12 }, (_, i): [number, number] => [at.x + wide * 0.9 * Math.cos((i * Math.PI) / 6), at.z + wide * 0.9 * Math.sin((i * Math.PI) / 6)])];

for (const { id } of STANDS) {
  test(`${id}: nothing stands in anything else, and everything on something`, () => {
    l.player.goTo(id);
    l.step(0.5);
    const all = stood();
    const cloth = clothAt();
    const wrong: string[] = [];
    for (const [i, one] of all.entries()) {
      for (const other of all.slice(i + 1)) {
        const far = between(one, other);
        if (far < 0) wrong.push(`${one.name} stands ${(far * -1000).toFixed(0)} mm in ${other.name}`);
      }
      if (one.along !== undefined) {
        // What lies there lies on whatever is highest. In front the cloth is for that, on a wing it stays free.
        const { at, along } = one;
        const lies = Array.from({ length: 41 }, (_, i) => at.clone().addScaledVector(along, i / 20 - 1)).filter(({ x, z }) => cloth(x, z)).length;
        if (lies > 0 && id !== 'bay_front') wrong.push(`${one.name} lies over the hem of the cloth`);
        continue;
      }
      const foot = footOf(one);
      const over = foot.filter(([x, z]) => cloth(x, z)).length;
      if (over > 0 && over < foot.length) wrong.push(`${one.name} stands on the hem of the cloth`);
      if (over > 0 && (one.name === 'dish' || one.name === 'tea')) wrong.push(`${one.name} stands on the cloth, ${over} of ${foot.length}`);
      const from = one.at.y + 0.1;
      const above = foot.map(([x, z]) => from - (l.bench.tris.cast(new Vector3(x, from, z), new Vector3(0, -1, 0), 1.2) ?? Infinity) - one.at.y);
      const sinks = Math.max(...above);
      if (sinks > SINKS) wrong.push(`${one.name} sinks ${(sinks * 1000).toFixed(0)} mm into what is under it`);
      const rests = above.filter((high) => high > -RESTS).length;
      const through = foot.some(([x, z]) => l.bench.tris.cast(new Vector3(x, one.at.y + 0.02, z), new Vector3(0, 1, 0), one.tall - 0.02) !== null);
      if (through) wrong.push(`something of the car goes through ${one.name}`);
      // A wing is bent, and a dish lies on its highest places. One on the stay of the bonnet is a hand's width over
      // everything. In front it bridges the narrow panel over the grille, and has little under it.
      if (one.name === 'dish' && id !== 'bay_front' && above.filter((high) => high > -TILTS).length < ENOUGH) wrong.push('dish stands in the air');
      if (one.name !== 'dish' && rests < ENOUGH) wrong.push(`${one.name} rests on ${rests} of ${foot.length} places of its foot`);
    }
    assert.deepEqual(wrong, []);
  });
}
