/**
 * Everybody from the pack `people`, dressed and moving, and every clip there is: how a person is put together from
 * recipe, parts and clips (docs/architecture.md, 7.3 and 7.8).
 */
import { DataTexture, FloatType, Matrix4, RGBAFormat } from 'three';
import { materials as specs } from '../../data/index';
import { inkNumber, NO_INK } from '../material/inks';
import { loadPack } from '../pack';
import { createCast, type Cast, type Clip, type PeopleMeta, type Person } from '../people/cast';
import { createPoser } from '../people/pose';
import { createBatch, type Batch } from '../solids/batch';
import { createShapes, type Shapes } from '../solids/shapes';
import { matrixOf } from '../solids/solids';
import type { View } from '../view';
import type { Exhibit } from './exhibit';

interface Actor {
  id: string;
  clip: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  title: string;
}

/** The middle of a row of people, who look towards `heading` (radians, 0 to the street). */
export interface Spot {
  x: number;
  z: number;
  heading: number;
}

/** Seconds between two rounds of a clip that does not loop. */
const REST = 0.8;
/** The street lies lower than the pavement. */
const KERB = 3.5;
const STREET = -0.12;

/** All people of the pack in a row, everybody in the way they usually stand: on the pavement, or with the middle of the row at `spot`. */
export async function showPeople(view: View, { x, z, heading }: Spot = { x: 0, z: 2, heading: 0 }): Promise<Exhibit> {
  const { cast, shapes } = await load();
  const all = Object.entries(cast.people);
  const [side, ahead] = [Math.cos(heading), Math.sin(heading)];
  const actors = all.map(([id, { idle, name }], i): Actor => {
    const along = (i - (all.length - 1) / 2) * 1.05;
    return { id, clip: idle, x: x + side * along, y: 0, z: z - ahead * along, heading, title: name };
  });
  const far = Math.max(2.4, all.length * 1.05) * 1.15 + 0.9;
  return stand(view, cast, shapes, actors, { pos: [x + ahead * far + side * 0.5, 1.5, z + side * far - ahead * 0.5], look: [x, 0.93, z], fov: 38 });
}

/** Every clip once, by one after the other of the people. Walks stay on the spot. */
export async function showClips(view: View): Promise<Exhibit> {
  const { cast, shapes } = await load();
  const people = Object.keys(cast.people);
  const across = 11;
  const actors = Object.keys(cast.clips).map((clip, i): Actor => {
    const [column, row] = [i % across, Math.floor(i / across)];
    const z = 1.3 + row * 1.9;
    return { id: people[(column + row) % people.length] as string, clip, x: (column - (across - 1) / 2) * 1.15, y: z > KERB ? STREET : 0, z, heading: 0, title: clip };
  });
  return stand(view, cast, shapes, actors, { pos: [0, 5.2, 14.5], look: [0, 0.75, 2.9], fov: 42 });
}

async function load(): Promise<{ cast: Cast; shapes: Shapes }> {
  const pack = await loadPack<PeopleMeta>('packs/people.wasm');
  const shapes = createShapes(['position', 'normal', 'uv', 'mat', 'joints', 'weights']);
  shapes.add(pack);
  return { cast: createCast(pack), shapes };
}

function stand({ materials, world, casters, passes, marks, feet, touch }: View, cast: Cast, shapes: Shapes, actors: Actor[], camera: Exhibit['camera']): Exhibit {
  const poser = createPoser(cast);
  const size = poser.joints * 12;
  const matrices = new Float32Array(actors.length * size);
  const uJoints = { value: new DataTexture(matrices, poser.joints * 3, actors.length, RGBAFormat, FloatType) };
  uJoints.value.name = 'joints of people';
  // Cloth has two sides.
  const batch = createBatch({ name: 'people', shapes, materials, world, casters, passes, marks, mirrored: false, variant: { skinned: true, twoSided: true }, uniforms: { uJoints } });
  const faces = actors.map((actor, row) => dress(batch, shapes, cast.people[actor.id] as Person, row, matrixOf(actor, new Matrix4())));
  const soles = actors.map(({ x, y, z, heading }) => {
    const foot = feet.add();
    foot.set(x, z, 0.44, 0.34, heading, 0.75, y);
    return foot;
  });

  const exhibit: Exhibit = {
    camera,
    names: actors.map(({ x, y, z, title }) => ({ text: title, at: [x - 0.25, y - 0.06, z + 0.35] })),
    frame(time) {
      actors.forEach(({ id, clip: name }, row) => {
        const person = cast.people[id] as Person;
        const clip = cast.clips[name] as Clip;
        const long = clip.frames / cast.fps;
        const seconds = clip.loop ? time + row * 0.37 : Math.min(time % (long + REST), long);
        poser.pose(cast.figures[id] as Cast['figures'][string], clip, seconds, matrices, row * size);
        faces[row]?.(cast.mouths.indexOf(mouthAt(clip, (seconds * cast.fps) % clip.frames, person.mouth)));
      });
      uJoints.value.needsUpdate = true;
      touch();
    },
    dispose() {
      for (const foot of soles) foot.remove();
      batch.dispose();
      shapes.dispose();
      uJoints.value.dispose();
    },
  };
  exhibit.frame?.(0);
  return exhibit;
}

/** Adds all parts of a person to a batch. The function that comes back changes the mouth. */
function dress(batch: Batch, shapes: Shapes, { parts }: Person, row: number, place: Matrix4): (mouth: number) => void {
  let face = -1;
  let skin = NO_INK;
  for (const { part, shape, inks, pattern, off } of parts) {
    if (off) continue;
    const id = batch.add(shapes.get(shape));
    const [first = NO_INK, second = NO_INK, third = NO_INK] = inks.map((ink) => (ink ? inkNumber(ink) : NO_INK));
    batch.setPlace(id, place);
    batch.setInks(id, first, second, third, pattern ? specs.get(pattern).number : 0);
    batch.setLook(id, 0, 0, 1, row);
    if (part === 'mouth') [face, skin] = [id, first];
  }
  return (mouth) => batch.setInks(face, skin, NO_INK, mouth, 0);
}

/** `rest` in a clip is the usual mouth of whoever plays it. */
function mouthAt({ mouth = [] }: Clip, frame: number, usual: string): string {
  let now = 'rest';
  for (const [from, name] of mouth) if (from <= frame) now = name;
  return now === 'rest' ? usual : now;
}
