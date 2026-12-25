/**
 * What stands, floats and flies out there: lamp posts, boats, a paper bag. All of it are solids, so it costs no draw
 * call of its own. The cat has a mesh for itself: src/render/cat. What moves throws no shadow into the map of the sun, or the map would have to be drawn all the time.
 */
import { Vector3 } from 'three';
import { street as plan, town } from '../../data/index';
import type { TownLamp } from '../../data/types';
import type { Feet, Foot } from '../feet';
import type { Place, Solid, SolidOptions, Solids } from '../solids/solids';
import { SEA } from '../sky/sea';
import { groundAt } from './heights';
import { CREST } from './lie';
import { paintOf } from './paints';
import { nth } from './nth';

export interface Things {
  /** `time` in seconds, 0 stops everything that moves; lamps at this strength, for those whose place is awake. */
  follow(time: number, hour: number, strength: number, burns: (index: number) => boolean): void;
  /** Where the flame of a lamp is. */
  readonly flames: readonly Vector3[];
  /** What flies and blows about, for whoever likes to look after such things. Far below the street while it is not there. */
  readonly movers: readonly { readonly id: string; readonly at: Vector3 }[];
  dispose(): void;
}

const DEGREE = Math.PI / 180;
/** Gulls that ride on the wind: middle of the circle, its half axes, height, seconds for a round. */
const GULLS = [
  { x: -44, z: 10, a: 17, b: 11, y: 9.5, round: 23, start: 0.1 },
  { x: -52, z: 2, a: 21, b: 14, y: 13, round: -31, start: 2.2 },
  { x: -9, z: 15, a: 24, b: 9, y: 14.5, round: 41, start: 4.4 },
] as const;

/** What touches the ground there: width, depth, how dark, how round. Whatever is not named here lies flat or hangs. */
const FEET: Record<string, [width: number, depth: number, strength: number, round: number]> = {
  street_lamp: [0.32, 0.32, 1, 0.16], hydrant: [0.26, 0.26, 1, 0.13], letter_box: [0.46, 0.46, 1, 0.23], street_bench: [1.5, 0.5, 0.5, 0.1],
  bicycle: [1.1, 0.14, 0.45, 0.05], dustbin: [0.44, 0.44, 1, 0.22], stop_sign: [0.16, 0.16, 0.8, 0.08], bus_shelter: [2.3, 0.95, 0.4, 0.1], barrel: [0.46, 0.46, 1, 0.23],
  bollard: [0.24, 0.24, 1, 0.12], crab_pots: [0.7, 0.5, 0.8, 0.05], tender: [1.0, 2.6, 0.7, 0.4],
};

export function createThings(solids: Solids, feet: Feet): Things {
  const all: Solid[] = [];
  const shades: Foot[] = [];
  const shade = (shape: string, { x, y = 0, z, heading = 0 }: Place): Foot => {
    const [width, depth, strength, round] = FEET[shape] as (typeof FEET)[string];
    const foot = feet.add();
    foot.set(x, z, width, depth, heading, strength, y, round);
    return foot;
  };
  const add = (shape: string, place: Place, { inks, shadow }: SolidOptions): Solid => {
    const solid = solids.add(shape, place, { inks: paintOf(shape, inks), shadow });
    all.push(solid);
    return solid;
  };

  const afloat: { solid: Solid; x: number; y: number; z: number; heading: number; size: number }[] = [];
  for (const { shape, x, z, y = 0, heading = 0, size = 1, inks, floats = false } of town.things) {
    const at = { x, y: (floats ? SEA : groundAt(x, z)) + y, z, heading: heading * DEGREE, size };
    const solid = add(shape, at, { inks, shadow: !floats && x > CREST - 2 && z < plan.farFronts });
    if (floats) afloat.push({ solid, ...at });
    else if (shape in FEET && Math.abs(y) < 0.05) shades.push(shade(shape, at));
    // A gull on the ground has folded its wings.
    if (shape === 'gull') fold(solid, 1.32);
  }

  const post = ({ x, z, y = 0, heading = 0, broken = false }: TownLamp): Solid => add(broken ? 'street_lamp_broken' : 'street_lamp', { x, y: groundAt(x, z) + y, z, heading: heading * DEGREE }, { shadow: x > CREST - 2 && z < plan.farFronts });
  const lamps = town.lamps.map(post);
  const broken = new Set(town.lamps.flatMap((lamp, i) => (lamp.broken ? [i] : [])));
  for (const { x, z, y = 0 } of town.lamps) shades.push(shade('street_lamp', { x, y: groundAt(x, z) + y, z }));
  const flames = lamps.map((lamp) => new Vector3(0, 3.66, 0).applyMatrix4(lamp.matrix));

  const bag = add('lost_bag', { x: 0, y: -9, z: 0 }, { shadow: false });
  const gulls = GULLS.map(() => add('gull', { x: 0, y: -9, z: 0 }, { shadow: false }));
  const movers = [{ id: 'bag', at: new Vector3() }, ...GULLS.map((_, i) => ({ id: `gull ${i}`, at: new Vector3() }))];
  const moved = (i: number, solid: Solid): void => void nth(movers, i).at.setFromMatrixPosition(solid.matrix);

  function mend(i: number): void {
    broken.delete(i);
    all.splice(all.indexOf(nth(lamps, i)), 1);
    nth(lamps, i).remove();
    lamps[i] = post({ ...nth(town.lamps, i), broken: false });
  }

  /** It lies along our gutter, where the lamps reach it, and goes a few metres with every gust, never the same way twice. */
  function placeBag(time: number): void {
    const span = 46;
    const gone = time * 0.11 + 1.6 * Math.sin(time * 0.21) + 0.9 * Math.sin(time * 0.083 + 1);
    const speed = 0.11 + 1.6 * 0.21 * Math.cos(time * 0.21) + 0.9 * 0.083 * Math.cos(time * 0.083 + 1);
    const x = -14 + ((((gone + 21) % span) + span) % span);
    const hop = Math.max(0, speed - 0.18) * 0.9 * Math.abs(Math.sin(time * 2.6));
    const z = 4.05 + 0.3 * Math.sin(x * 0.31) + 0.15 * Math.sin(x * 1.1);
    bag.moveTo({ x, y: groundAt(x, z) + 0.012 + hop, z, heading: x * 2.4 });
    moved(0, bag);
  }

  return {
    flames, movers,
    follow(time, hour, strength, burns) {
      for (const i of broken) if (burns(i)) mend(i);
      lamps.forEach((lamp, i) => lamp.glow(burns(i) ? 0.6 * strength : 0));
      placeBag(time);
      for (const { solid, x, y, z, heading, size } of afloat) solid.moveTo({ x, y: y + 0.07 * Math.sin(time * 0.8 + z) + 0.03 * Math.sin(time * 1.7 + x), z, heading: heading + 0.02 * Math.sin(time * 0.31 + z), size });
      const isDay = hour > 5.5 && hour < 20.6;
      GULLS.forEach(({ x, z, a, b, y, round, start }, i) => {
        const gull = nth(gulls, i);
        gull.show(isDay);
        if (!isDay) return void nth(movers, i + 1).at.setY(-99);
        const angle = start + (time / round) * 2 * Math.PI;
        const [dx, dz] = [-a * Math.sin(angle) * Math.sign(round), b * Math.cos(angle) * Math.sign(round)];
        gull.moveTo({ x: x + a * Math.cos(angle), y: y + 1.4 * Math.sin(angle * 2 + start), z: z + b * Math.sin(angle), heading: Math.atan2(dx, dz), size: 1.25 });
        moved(i + 1, gull);
        // A few beats, then it sails.
        const beat = Math.max(0, Math.sin(time * 0.5 + start * 3));
        fold(gull, -0.16 - 0.5 * beat * Math.sin(time * 7.5));
      });
    },
    dispose() {
      for (const solid of all) solid.remove();
      for (const foot of shades) foot.remove();
    },
  };
}

/** Both wings by the same angle: up is negative. */
function fold(gull: Solid, angle: number): void {
  gull.move('left', -angle);
  gull.move('right', angle);
}

