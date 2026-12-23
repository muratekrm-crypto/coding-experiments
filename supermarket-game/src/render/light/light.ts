/**
 * The light in the rooms, seen from the outside: watches house, furniture, stock, lamps and the hour, has the light worked
 * out by a worker for a few hours of the day in advance, and mixes what the world is lit with.
 *
 * Something bought, moved or switched is worked out in a hurry first and then with care. Goods and cartons change all the
 * time and change little: they wait.
 */
import type { Data3DTexture, WebGLRenderer } from 'three';
import type { ShopState } from '../../sim/state/shop';
import type { House } from '../building/house';
import type { Lamp } from '../lamps';
import { emptyHour, type HourNow } from '../look/hours';
import type { WorldUniforms } from '../material/materials';
import type { VolumeSocket } from '../volume';
import type { Answer, Desk, Job, Order } from './desk';
import { fromHalf, type Colours } from './harmonics';
import { createMixer, createTextures, GLOOM, type Textures } from './mixer';
import { createPlanner } from './plan';
import { BOTTOM, CELL, LAYERS, UP, type Plan } from './scene';
import { skyOf } from './sky';
import type { Care, Lit } from './solver';

export interface Moment {
  shop: ShopState;
  house: House;
  /** The simulation's number for how furniture stands. */
  layout: number;
  /** Only those that are on; another list after every change. */
  lamps: readonly Lamp[];
  hour: number;
  dt: number;
}

export interface Light extends VolumeSocket {
  /** Once per picture. True when the rooms look different enough for polished things to look around once more. */
  follow(moment: Moment): boolean;
  /** The first light of a world is there. Before that nothing should be drawn. */
  readonly isReady: boolean;
  /** The same as brightnessAt() in one number, as bright as it looks. For every picture, so it makes nothing new. */
  luminanceAt(x: number, y: number, z: number): number;
  /** Another world. */
  reset(): void;
  /** hourAt() answers differently from now on. */
  changeSky(): void;
  /** For tests and pictures: waits until the light is as good as it gets for the last moment. True if that changed anything. */
  settle(): Promise<boolean>;
  dispose(): void;
}

export interface LightOptions {
  renderer: WebGLRenderer;
  uniforms: WorldUniforms;
  hourAt(hour: number, target: HourNow): HourNow;
  onError(error: unknown): void;
}

/** Daylight is worked out for these hours. In between it is mixed, so they lie closer where it changes fast. */
const HOURS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 17.5, 18, 18.5, 19, 19.5, 20, 20.5, 21, 22, 23];
const LAMPS = 'lamps';
/** A white surface one metre from a lamp of strength 1 sends this back. */
const LAMP_LIGHT = 3.4;
/** Lamps shine a little further than they are of use, so that no edge is seen where their light ends. */
const LAMP_REACH = 1.3;
/** This much of what falls straight down also goes up through or over a shade. */
const ABOVE_SHADE = 0.12;
/** By day nobody notices most of it. */
const LAMPS_BY_DAY = 0.12;
/** Seconds from one light to the next. */
const FADE = 0.5;
/** Pictures in which all layers are mixed anew while only the clock runs. */
const ROUND = 6;
/** Seconds after which changes of the stock are looked for, and between two times that they are followed. */
const GLANCE = 0.5;
const PATIENCE = 6;

/** A solution, and where it is on the graphics card. */
interface Solution {
  stamp: string;
  care: Care;
  colours: Colours;
  textures: Textures;
  /** Colours that are on the graphics card. */
  uploaded: number;
}

type Trio = readonly [from: Solution, to: Solution, lamps: Solution];

export function createLight({ renderer, uniforms, hourAt, onError }: LightOptions): Light {
  const mixer = createMixer(renderer, uniforms);
  const now = emptyHour();
  const solutions = new Map<string, Solution>();
  const planner = createPlanner();
  const desk = openDesk(receive, onError);

  /** What the light is made for. Each has a number that grows with every change. */
  let [house, layout, lamps]: [House | null, number, readonly Lamp[] | null] = [null, -1, null];
  let [placeNumber, skyNumber, lampNumber] = [0, 0, 0];
  let plan: Plan | null = null;
  let isPlanNew = false;
  let lit: Lit[] = [];
  let sinceGlance = 0;
  let sincePlan = 0;
  /** The hours between which we are, as places in HOURS. */
  let pair: readonly [number, number] = [-1, -1];
  let isOrdered = false;

  let shown: Trio | null = null;
  let shownHours: readonly [number, number] = [0, 0];
  /** The box of what is shown. */
  let box = { x: 0, z: 0, nx: 0, nz: 0 };
  let isReady = false;
  /** What is left of the light before, 1 to 0. */
  let before = 0;
  let mixedAt = NaN;
  /** Layers that were mixed for another moment than this one. */
  let behind = 0;
  const waiting: (() => void)[] = [];
  let last: Moment | null = null;

  const stop = new AbortController();
  renderer.domElement.addEventListener('webglcontextrestored', () => (mixedAt = NaN), { signal: stop.signal });

  const dayStamp = () => `${placeNumber} ${skyNumber}`;
  const lampStamp = () => `${placeNumber} ${lampNumber}`;
  const get = (name: string, stamp: string) => {
    const found = solutions.get(name);
    return found?.stamp === stamp ? found : undefined;
  };

  function receive({ name, stamp, care, colours }: Answer): void {
    // Meanwhile the world may be another one.
    if (stamp !== (name === LAMPS ? lampStamp() : dayStamp()) || !plan) return;
    const replaced = solutions.get(name);
    solutions.set(name, { stamp, care, colours, textures: createTextures(colours, [plan.nx, plan.nz, LAYERS]), uploaded: 0 });
    if (replaced) drop(replaced);
    for (const go of waiting.splice(0)) go();
  }

  /** Frees a solution that is neither shown nor kept for later. */
  function drop(solution: Solution): void {
    if (shown?.includes(solution)) return;
    for (const texture of solution.textures) texture.dispose();
  }

  /** Compares the world with what the light was made for, and gives an order if something is missing. */
  function watch({ shop, house: nextHouse, layout: nextLayout, lamps: nextLamps, hour }: Moment, isPatient: boolean): void {
    let isOther = nextHouse !== house || nextLayout !== layout;
    // Goods and cartons change all the time.
    if (!isOther && (!isPatient || (sinceGlance >= GLANCE && sincePlan >= PATIENCE))) {
      sinceGlance = 0;
      isOther = planner.hasOtherStock(shop);
    }
    if (isOther) {
      [house, layout] = [nextHouse, nextLayout];
      plan = planner.plan(house, shop);
      isPlanNew = true;
      sincePlan = 0;
      placeNumber++;
    }
    if (nextLamps !== lamps) {
      lamps = nextLamps;
      lit = lamps.map(({ x, y, z, half, colour, strength, reach, isOpen }) => ({
        from: [x - half.x, y, z - half.z], to: [x + half.x, y, z + half.z], reach: reach * LAMP_REACH, above: isOpen ? 1 : ABOVE_SHADE,
        colour: [colour[0] * strength * LAMP_LIGHT, colour[1] * strength * LAMP_LIGHT, colour[2] * strength * LAMP_LIGHT],
      }));
      lampNumber++;
      isOther = true;
    }
    const after = HOURS.findIndex((key) => key > hour);
    const i = after === -1 ? HOURS.length - 1 : Math.max(0, after - 1);
    const j = after === -1 || after === 0 ? i : after;
    if (pair[0] !== i || pair[1] !== j) {
      pair = [i, j];
      isOther = true;
    }
    if (isOther || !isOrdered) order();
  }

  function order(): void {
    isOrdered = true;
    const [day, evening] = [dayStamp(), lampStamp()];
    const jobs: Job[] = [];
    const needed = [...new Set(pair)];
    const want = (key: number, care: Care) => {
      const hour = HOURS[key] as number;
      const found = get(String(hour), day);
      if (found?.care !== 'fine' && !(care === 'quick' && found)) jobs.push({ name: String(hour), stamp: day, care, light: { sky: skyOf(hourAt(hour, emptyHour())) } });
    };
    const wantLamps = (care: Care) => {
      const found = get(LAMPS, evening);
      if (found?.care !== 'fine' && !(care === 'quick' && found)) jobs.push({ name: LAMPS, stamp: evening, care, light: { lamps: lit } });
    };
    // One alone is done with care at once.
    const missing = needed.filter((key) => !get(String(HOURS[key]), day)).length + (get(LAMPS, evening) ? 0 : 1);
    if (missing > 1) {
      for (const key of needed) want(key, 'quick');
      wantLamps('quick');
    }
    wantLamps('fine');
    for (const key of needed) want(key, 'fine');
    const next = pair[1] + 1;
    if (next < HOURS.length) want(next, 'fine');
    if (jobs.length === 0) return;
    desk.take(isPlanNew && plan ? { plan, jobs } : { jobs });
    isPlanNew = false;
    // What lies behind us is not needed again today.
    for (const [name, solution] of solutions) {
      const at = HOURS.indexOf(Number(name));
      if (name === LAMPS || (at >= pair[0] && at <= next)) continue;
      solutions.delete(name);
      drop(solution);
    }
  }

  /** The best there is for this moment, or null if something is missing. */
  function best(): Trio | null {
    const [from, to, own] = [get(String(HOURS[pair[0]]), dayStamp()), get(String(HOURS[pair[1]]), dayStamp()), get(LAMPS, lampStamp())];
    return from && to && own ? [from, to, own] : null;
  }

  /** Shows something better as soon as all of it is there, one list per picture on its way to the graphics card. */
  function renew(isPatient: boolean): boolean {
    const next = best();
    if (!next || !plan || next.every((solution, i) => solution === shown?.[i])) return false;
    // The same in better: wait for all of it, so that it changes only once.
    const isBetter = next.some(({ stamp }, i) => stamp !== shown?.[i]?.stamp) || pair.some((key, i) => HOURS[key] !== shownHours[i]);
    if (!isBetter && next.some(({ care }) => care !== 'fine')) return false;
    for (const solution of next) {
      for (; solution.uploaded < solution.textures.length; solution.uploaded++) {
        renderer.initTexture(solution.textures[solution.uploaded] as Data3DTexture);
        if (!isPatient || !isReady) continue;
        solution.uploaded++;
        return false;
      }
    }
    const { x, z, nx, nz } = plan;
    const isSameBox = isReady && x === box.x && z === box.z && nx === box.nx && nz === box.nz;
    if (isSameBox) mixer.turn();
    else {
      box = { x, z, nx, nz };
      mixer.setCells([nx, nz, LAYERS]);
      uniforms.uVolumeMin.value.set(x, BOTTOM, z);
      uniforms.uVolumeScale.value.set(1 / (nx * CELL), 1 / (LAYERS * UP), 1 / (nz * CELL));
    }
    before = isSameBox && isPatient ? 1 : 0;
    const old = shown ?? [];
    shown = next;
    shownHours = [HOURS[pair[0]] as number, HOURS[pair[1]] as number];
    for (const solution of old) if (![...solutions.values()].includes(solution)) drop(solution);
    isReady = true;
    mixedAt = NaN;
    return true;
  }

  const shares: [number, number, number] = [1, 0, 0];

  function mix(hour: number, dt: number): boolean {
    if (!shown) return false;
    const [from, to] = shownHours;
    const share = to > from ? Math.min(1, Math.max(0, (hour - from) / (to - from))) : 0;
    shares[0] = 1 - share;
    shares[1] = share;
    shares[2] = LAMPS_BY_DAY + (1 - LAMPS_BY_DAY) * now.lamps;
    const isFading = before > 0;
    before = Math.max(0, before - dt / FADE);
    if (isFading || hour !== mixedAt) behind = mixer.layers;
    if (behind === 0) return false;
    // While only the clock runs, a few layers per picture are enough. Nobody can see that they are not of the same moment.
    const layers = isFading || dt === 0 || Number.isNaN(mixedAt) ? mixer.layers : Math.min(behind, Math.ceil(mixer.layers / ROUND));
    // Slowly in, slowly out.
    mixer.mix({ parts: [shown[0].textures, shown[1].textures, shown[2].textures], shares }, before * before * (3 - 2 * before), layers);
    behind -= layers;
    mixedAt = hour;
    return isFading && before === 0;
  }

  /** Where the mean of all directions stands in the lists. */
  function meanAt(x: number, y: number, z: number): number {
    const { nx, nz, x: left, z: rear } = box;
    const [i, j, k] = [Math.floor((x - left) / CELL), Math.floor((y - BOTTOM) / UP), Math.floor((z - rear) / CELL)];
    const inside = (cell: number, cells: number) => Math.min(cells - 1, Math.max(0, cell));
    return ((inside(j, LAYERS) * nz + inside(k, nz)) * nx + inside(i, nx)) * 4 + 3;
  }

  const partOf = (part: 0 | 1 | 2, colour: 0 | 1 | 2, at: number): number => fromHalf(shown?.[part]?.colours[colour][at] ?? 0);
  const dayOf = (colour: 0 | 1 | 2, at: number): number => shares[0] * partOf(0, colour, at) + shares[1] * partOf(1, colour, at);

  /** The share of the lamps in a cell, the same as in the mixer. */
  function lampsAt(at: number): number {
    const light = 0.2126 * dayOf(0, at) + 0.7152 * dayOf(1, at) + 0.0722 * dayOf(2, at);
    const t = Math.min(1, Math.max(0, (light - GLOOM[0]) / (GLOOM[1] - GLOOM[0])));
    return Math.max(shares[2], 1 - t * t * (3 - 2 * t));
  }

  function read(colour: 0 | 1 | 2, at: number): number {
    return dayOf(colour, at) + lampsAt(at) * partOf(2, colour, at);
  }

  return {
    get isReady() {
      return isReady;
    },
    follow(moment) {
      last = moment;
      const { hour, dt } = moment;
      hourAt(hour, now);
      sinceGlance += dt;
      sincePlan += dt;
      if (moment.house.rooms.length === 0) return false;
      watch(moment, true);
      const isOther = renew(true);
      return mix(hour, dt) || (isOther && before === 0);
    },
    brightnessAt(x, y, z) {
      if (!shown) return [0, 0, 0];
      const at = meanAt(x, y, z);
      return [read(0, at), read(1, at), read(2, at)];
    },
    luminanceAt(x, y, z) {
      if (!shown) return 0;
      const at = meanAt(x, y, z);
      return 0.2126 * read(0, at) + 0.7152 * read(1, at) + 0.0722 * read(2, at);
    },
    reset() {
      layout = -1;
      isReady = false;
      before = 0;
    },
    changeSky() {
      skyNumber++;
      isOrdered = false;
    },
    async settle() {
      if (!last || last.house.rooms.length === 0) return false;
      watch(last, false);
      let isOther = before > 0;
      for (;;) {
        const next = best();
        if (next?.every(({ care }) => care === 'fine')) break;
        await new Promise<void>((resolve) => waiting.push(resolve));
      }
      isOther = renew(false) || isOther;
      before = 0;
      if (isOther) mixedAt = NaN;
      return isOther;
    },
    dispose() {
      stop.abort();
      desk.close();
      for (const solution of new Set([...solutions.values(), ...(shown ?? [])])) for (const texture of solution.textures) texture.dispose();
      mixer.dispose();
    },
  };
}

/** The worker. Where none can be started, the same work is done between two pictures. */
function openDesk(answer: (answer: Answer) => void, onError: (error: unknown) => void): Desk & { close(): void } {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'light' });
  let plan: Plan | undefined;
  let last: Order | null = null;
  let here: Desk | null = null;
  worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => answer(data));
  worker.addEventListener('error', ({ message }) => {
    onError(new Error(message || 'The worker for the light did not start'));
    void import('./desk').then(({ createDesk }) => {
      here = createDesk(answer);
      if (last) here.take(plan ? { ...last, plan } : last);
    }, onError);
  }, { once: true });
  return {
    take(order) {
      last = order;
      plan = order.plan ?? plan;
      if (here) here.take(order);
      else worker.postMessage(order, {});
    },
    close: () => worker.terminate(),
  };
}
