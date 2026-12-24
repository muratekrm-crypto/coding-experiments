/**
 * Offers `ctx.view`: everything that belongs to the picture. The module `view` comes first among those that show something
 * and prepares light, building and camera for them; the module `picture` comes last and draws what they have set up.
 */
import './picture.css';
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Ctx, Module } from '../app';
import { HOUR } from '../shared/calendar';
import { createBuilding, waysIn, type Building } from './building/building';
import { createDoors, type Doors } from './building/doors';
import { createFittings, type Fittings } from './building/furnish';
import type { House } from './building/house';
import { createCameraSocket, type CameraSocket } from './camera';
import { createDaylight, type Daylight } from './daylight';
import { createEngine, type Engine } from './engine';
import { createFeet, type Feet } from './feet';
import { createFurniture, type Furniture } from './furniture';
import { createGovernor } from './governor';
import { createLamps, type Lamps } from './lamps';
import type { HourNow } from './look/hours';
import { createLight, type Light } from './light/light';
import { looks } from './look/list';
import type { Look } from './look/look';
import type { Materials } from './material/materials';
import { loadPack, type Pack } from './pack';
import type { PassHook } from './passes';
import { LEVELS, type Level, type Quality } from './quality';
import { solidPacks } from './solids/packs';
import { takeSnapshot } from './snapshot';
import { createShapes, type SolidsMeta } from './solids/shapes';
import { createSigns, type Signs } from './signs';
import { createSolids, type Solids } from './solids/solids';
import { createStreet, type Street } from './street/street';
import { litWindows, signLamps, type WideLight } from './street/windows';
import { addTestFunctions } from './testing';
import type { VolumeSocket } from './volume';
import { createAlphabet, type Alphabet, type LettersMeta } from './writing/alphabet';
import { createLines, type Lines } from './writing/lines';

export interface View {
  readonly renderer: WebGLRenderer;
  /** Everything one sees. Whoever adds a mesh sets its matrixWorld: nothing here does it for them. */
  readonly world: Scene;
  /** Everything that stops the sun, with materials.get({ depth: true, … }). */
  readonly casters: Scene;
  /** The camera, already in its place when the modules after `view` have their turn. */
  readonly eye: PerspectiveCamera;
  readonly camera: CameraSocket;
  readonly materials: Materials;
  /** Furniture, doors, signs and everything else made of solid shapes. */
  readonly solids: Solids;
  /** The handles of the furniture, by the number of the piece. */
  readonly furniture: Furniture;
  /** The handles of doors that are models. */
  readonly doors: Doors;
  /** Soft dark lines under what stands on a floor. */
  readonly feet: Feet;
  /** Rooms, walls and openings as they are drawn. Another object after every change. */
  readonly house: House;
  /** Lantern Street and the harbour. */
  readonly street: Street;
  /** Letters as shapes: words on signs and boards, and into meshes built in code. */
  readonly writing: Lines & { readonly alphabet: Alphabet };
  /** How bright it is anywhere in the rooms. */
  readonly volume: VolumeSocket;
  readonly lamps: Lamps;
  /** What is screwed to the house: switches, hooks, the calendar. */
  readonly fittings: Pick<Fittings, 'switchIn'>;
  /**
   * What the picture shows instead of the clock, which stands still in the evening and in the morning: another hour, and
   * less of the lamp upstairs (`lamps`) and of those over our sign (`sign`), and pieces that look switched off, though they are not. Only for
   * the eye: no rule asks for it, and no saved shop knows it.
   */
  readonly moment: { hour: number | null; lamps: number; sign: number; out: ReadonlySet<number> };
  /** False until the first light of a new world is there; so long the picture before stays. */
  readonly isLit: boolean;
  /** The light of this moment. */
  readonly hour: HourNow;
  /** Sun, sky and lamps at any other hour, written into `target`. */
  hourAt(hour: number, target: HourNow): HourNow;
  /** Calls you right before every pass. Whoever draws many things lists here what each view sees. */
  readonly passes: Set<PassHook>;
  /** Whoever has highlighted something of their own puts themselves in here for as long. Solids do it alone. */
  readonly marks: Set<unknown>;
  /** Something that stops the sun has moved: at z, with this radius, or anywhere. Solids say so by themselves. */
  touch(z?: number, radius?: number): void;
  readonly look: Look;
  useLook(id: string): void;
  /** What the present level draws. */
  readonly quality: Quality;
  /** Frees everything on the graphics card. */
  dispose(): void;
}

declare module '../app' {
  interface Ctx {
    view: View;
  }
}

interface Parts {
  engine: Engine;
  building: Building;
  street: Street;
  doors: Doors;
  furniture: Furniture;
  signs: Signs;
  fittings: Fittings;
  lamps: Lamps;
  camera: CameraSocket;
  daylight: Daylight;
  light: Light;
}

let parts: Parts | null = null;
let level: Level = 'high';
/** Milliseconds of script in the last picture, and when it began. */
let script = 0;
let began = 0;

export const view: Module = {
  id: 'view',
  needsView: true,

  async init(ctx) {
    const wanted = new URLSearchParams(location.search);
    let look = findLook(wanted.get('look') ?? (looks[0] as Look).id);
    const engine = start(ctx, look);
    const { materials, world, casters, renderer, eye, sun, environment, passes, marks } = engine;
    const shapes = createShapes();
    const [packs] = await Promise.all([Promise.all(solidPacks.map((name) => loadPack<SolidsMeta>(`packs/${name}.wasm`))), engine.grain.load(look.grain)]);
    for (const pack of packs) shapes.add(pack);
    const solids = createSolids({ name: 'solids', shapes, materials, world, casters, passes, marks });
    const feet = createFeet(world);
    feet.setLook(look);
    const furniture = createFurniture(solids, feet, () => ctx.settings.get('lessMotion'));
    const doors = createDoors(solids);
    const alphabet = createAlphabet(packs.find(({ name }) => name === 'letters') as Pack<LettersMeta>);
    const building = createBuilding({ materials, world, casters, doors: doors.models, alphabet });
    const street = createStreet({ materials, world, casters, passes, solids, feet });
    const writing = { ...createLines(solids, alphabet), alphabet };
    const signs = createSigns(writing, furniture);
    const fittings = createFittings(solids, writing, doors);
    const lamps = createLamps();
    const camera = createCameraSocket(eye);
    const light = createLight({ renderer, uniforms: materials.uniforms, hourAt: (hour, target) => daylight.at(hour, target), onError: (error) => ctx.log.error('view.light', error) });
    const daylight = createDaylight(engine, light, look);
    parts = { engine, building, street, doors, furniture, signs, fittings, lamps, camera, daylight, light };

    ctx.view = {
      renderer, world, casters, eye, camera, materials, solids, furniture, doors, feet, street, writing, fittings, volume: light, lamps, passes, marks,
      hour: daylight.now, hourAt: daylight.at, moment: { hour: null, lamps: 1, sign: 1, out: new Set() },
      get isLit() {
        return light.isReady;
      },
      get house() {
        return building.house;
      },
      touch: sun.touch,
      get look() {
        return look;
      },
      useLook(id) {
        look = findLook(id);
        engine.setLook(look);
        daylight.setLook(look);
        light.changeSky();
        feet.setLook(look);
      },
      get quality() {
        return engine.quality;
      },
      dispose() {
        furniture.dispose();
        solids.dispose();
        shapes.dispose();
        feet.dispose();
        building.dispose();
        street.dispose();
        light.dispose();
        engine.dispose();
        parts = null;
      },
    };
    solids.onMove = (z, radius) => {
      sun.touch(z, radius);
      environment.touch();
    };
    const use = followQuality(ctx, engine, wanted.get('quality'));
    addTestFunctions(ctx, engine, { level: () => level, use: (next) => use(next, 1), script: () => script, draw: () => void engine.draw(light.luminanceAt), settle: light.settle });
  },

  reset() {
    parts?.furniture.reset();
    parts?.signs.reset();
    parts?.doors.reset();
    parts?.fittings.reset();
    parts?.lamps.reset();
    parts?.daylight.reset();
    parts?.light.reset();
  },

  frame(ctx, dt, alpha) {
    if (!parts) return;
    began = performance.now();
    const { engine, building, street, doors, furniture, signs, fittings, lamps, camera, daylight, light } = parts;
    const { state: { shop, clock }, derived } = ctx.sim;
    camera.place(ctx, dt, alpha);
    engine.materials.uniforms.uTime.value += dt;
    if (building.follow(shop)) {
      engine.sun.cover(waysIn(building.house));
      doors.hang(building.house);
      daylight.enter(building.house);
      ctx.view.touch();
    }
    doors.follow(clock.phase === 'open', dt);
    const { moment } = ctx.view;
    furniture.follow(ctx.sim.state, derived.layout, dt, moment.out);
    signs.follow(shop, derived.layout, dt);
    lamps.follow(shop, derived.layout, moment.out);
    const hour = moment.hour ?? clock.time / HOUR;
    const isOther = light.follow({ shop, house: building.house, layout: derived.layout, lamps: lamps.on, hour, dt });
    daylight.follow(hour, isOther, dt);
    ctx.view.look.follow?.(daylight.now, hour, lamps.on);
    building.setLamps(daylight.now.lamps * 0.8 * moment.sign, daylight.now.lamps * 0.8 * moment.lamps);
    fittings.follow(building.house, shop, derived.layout, clock, daylight.now.lamps * moment.sign, moment.out);
    street.follow({ hour, strength: daylight.now.lamps, time: ctx.settings.get('lessMotion') ? 0 : engine.materials.uniforms.uTime.value, eye: engine.eye, ...ourLights(building.house, lamps.on), ...(moment.sign < 0.5 && { signs: [] }) });
  },
};

let known: { house: House; on: Lamps['on']; windows: WideLight[]; signs: WideLight[] } | null = null;
/** Worked out again only after a room was bought or a lamp was switched. */
function ourLights(house: House, on: Lamps['on']): { windows: WideLight[]; signs: WideLight[] } {
  if (known?.house !== house || known.on !== on) known = { house, on, windows: litWindows(house, on), signs: signLamps(house) };
  return known;
}

/** A full hour has struck since the last picture. */
let isNewHour = false;

/** Draws what all the others have set up, and photographs it once an hour for the list of saved shops. */
export const picture: Module = {
  id: 'picture',
  needsView: true,
  event(_ctx, { type }) {
    if (type === 'hour.struck') isNewHour = true;
  },
  frame(ctx) {
    if (!parts) return;
    const { engine, light } = parts;
    // A moment longer the picture before, rather than one without light.
    if (!light.isReady) return;
    const isDrawn = engine.draw(light.luminanceAt);
    script = performance.now() - began;
    // Through the opera glasses the shop does not look as one wants to remember it.
    if (!isDrawn || !isNewHour || (ctx as Partial<Ctx>).glasses?.raised) return;
    isNewHour = false;
    void photograph(ctx, engine);
  },
};

async function photograph(ctx: Ctx, engine: Engine): Promise<void> {
  // Review pages save nothing.
  const { sim, save } = ctx as Partial<Ctx>;
  if (!save) return;
  const snapshot = await takeSnapshot(engine.renderer.domElement);
  // Meanwhile somebody may have opened another shop.
  if (snapshot && ctx.sim === sim) save.setPicture(snapshot);
}

/** Without a graphics card nothing can be shown. Then at least it is said why. */
function start(ctx: Ctx, look: Look): Engine {
  try {
    return createEngine({ root: ctx.root, look, quality: LEVELS.high, log: ctx.log, isTest: ctx.test !== null });
  } catch (error) {
    const note = document.createElement('p');
    note.className = 'no-picture';
    note.setAttribute('role', 'alert');
    note.textContent = 'The shop cannot be drawn here. The game needs WebGL 2, which every current browser has. Perhaps it is switched off in the settings, or the driver of the graphics card is too old.';
    ctx.root.append(note);
    throw error;
  }
}

/** The level the player has chosen, or the one the governor finds. Tests and pictures always get the best one unless they ask. */
function followQuality(ctx: Ctx, engine: Engine, forced: string | null): (level: Level, scale: number) => void {
  const governor = createGovernor();
  let last = 0;
  let isAuto = false;
  const use = (next: Level, scale: number) => {
    if (next !== level) engine.setQuality(LEVELS[next]);
    level = next;
    engine.scale = scale;
  };
  if (forced && forced in LEVELS) {
    use(forced as Level, 1);
    return use;
  }
  ctx.settings.watch('quality', (choice) => {
    isAuto = choice === 'auto' && ctx.test === null;
    if (choice !== 'auto') use(choice, 1);
    else if (isAuto) use(governor.step.level, governor.step.scale);
    else use('high', 1);
  });
  engine.onDraw = () => {
    const time = performance.now();
    if (isAuto && governor.add(time - last)) use(governor.step.level, governor.step.scale);
    last = time;
  };
  return use;
}

function findLook(id: string): Look {
  const found = looks.find((one) => one.id === id);
  if (!found) throw new Error(`There is no look "${id}". There are: ${looks.map((one) => one.id).join(', ')}`);
  return found;
}
