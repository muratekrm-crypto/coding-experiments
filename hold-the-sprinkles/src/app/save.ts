// A save as it is stored and as it is exported. The simulation turns its state
// into parts (sim/serialize.ts); this file compresses them, gives every part a
// CRC-32 and the record one sum over those, checks all of it on the way back,
// and writes save files. The slot writer keeps the compressed regions between
// saves so that only regions that changed are encoded again.

import { TOTAL_SPRINKLES, V_MAX } from '../sim/geom.ts';
import { REGIONS, SaveError, encodeRegion, encodeRegionCells, makeHeader, regionCells, restoreState, type SaveHeader } from '../sim/serialize.ts';
import { attachSim, type Sim } from '../sim/state.ts';
import type { World } from '../sim/worldgen.ts';
import { fromBase64, toBase64 } from '../platform/base64.ts';
import { crc32, crc32Text, crc32Words } from '../platform/crc32.ts';
import { deflateNow } from '../platform/deflatenow.ts';
import { canDeflate, deflate, inflate } from '../platform/storage.ts';

/** What the interface remembers between sessions (nothing here changes the rules). */
export interface UiMemory {
  /** The Supply Locker has been opened once (it stops blinking). */
  seenLocker: boolean;
  /** Catalog branches the player has looked at (their tabs stop blinking). */
  visited: string[];
  /** The waypoint set on the map, [u, v] in radians, if one is set. */
  waypoint?: [number, number];
  /** Employee Handbook pages opened (ids): a page read stays read, and its dot does not come back. */
  read?: string[];
}

/** Presentation state saved with the game: where the camera looked, what the interface remembers. */
export interface SaveExtras {
  yaw: number;
  pitch: number;
  ui?: UiMemory;
}

export interface Envelope {
  sim: SaveHeader;
  extras: SaveExtras;
}

/** One stored save: everything needed to rebuild the game on top of its seed's world. */
export interface SaveRecord {
  key: string;
  /**
   * Wall-clock milliseconds when written: shown on the time card, and the start
   * of the time away the next Continue measures. Never read by the rules, and
   * never used to order saves (the clock can go back; `order` does not).
   */
  savedAt: number;
  /**
   * Where the save stands among every save made in this browser (slots.ts,
   * SaveOrder): later saves have higher ones, whatever the wall clock did.
   * Missing in saves made before it existed; their `savedAt` stands in.
   */
  order?: number;
  /** The shift's tick when written: backups are spaced by time played. */
  tick: number;
  /** JSON of the Envelope. */
  header: string;
  /** REGIONS blobs of the swept mask. */
  regions: Uint8Array[];
  tileDone: Uint8Array;
  deflated: boolean;
  /** The run log, as JSON text. */
  log: string;
  /** CRC-32 of each part: the regions in order, then the tile flags, the header and the log. */
  sums: number[];
  /** CRC-32 over the compression flag and the part sums. */
  sum: number;
}

export const PART_SUMS = REGIONS + 3;

export function recordSum(deflated: boolean, sums: readonly number[]): number {
  return crc32Words([deflated ? 1 : 0, ...sums]);
}

/** Give a record its part sums and its sum (after its parts are final). */
export function seal(rec: Omit<SaveRecord, 'sums' | 'sum'> & { sums?: number[] }, regionSums?: readonly number[]): SaveRecord {
  const sums = regionSums ? regionSums.slice(0, REGIONS) : rec.regions.map((b) => crc32(b));
  sums.push(crc32(rec.tileDone), crc32Text(rec.header), crc32Text(rec.log));
  return { ...rec, sums, sum: recordSum(rec.deflated, sums) } as SaveRecord;
}

/**
 * Why a stored value is not a whole, intact save, or null when it is. Checks
 * the shape and every sum; it does not rebuild the game (restore() does).
 */
export function damage(v: unknown): string | null {
  if (!v || typeof v !== 'object') return 'missing';
  const r = v as Partial<SaveRecord>;
  if (typeof r.header !== 'string' || typeof r.log !== 'string' || typeof r.deflated !== 'boolean') return 'fields';
  if (typeof r.tick !== 'number' || !Number.isFinite(r.tick) || typeof r.savedAt !== 'number') return 'fields';
  if (!Array.isArray(r.regions) || r.regions.length !== REGIONS || !(r.tileDone instanceof Uint8Array)) return 'parts';
  if (r.regions.some((b) => !(b instanceof Uint8Array))) return 'parts';
  if (!Array.isArray(r.sums) || r.sums.length !== PART_SUMS || typeof r.sum !== 'number') return 'checksum';
  if (recordSum(r.deflated, r.sums) !== r.sum) return 'checksum';
  for (let i = 0; i < REGIONS; i++) if (crc32(r.regions[i]) !== r.sums[i]) return 'checksum';
  if (crc32(r.tileDone) !== r.sums[REGIONS]) return 'checksum';
  if (crc32Text(r.header) !== r.sums[REGIONS + 1]) return 'checksum';
  if (crc32Text(r.log) !== r.sums[REGIONS + 2]) return 'checksum';
  return null;
}

/** The header of an intact record. Throws SaveError when it is not JSON of the expected shape. */
export function envelopeOf(rec: SaveRecord): Envelope {
  let env: unknown;
  try {
    env = JSON.parse(rec.header);
  } catch {
    throw new SaveError('header');
  }
  if (!env || typeof env !== 'object') throw new SaveError('header');
  const e = env as Partial<Envelope>;
  if (!e.sim || typeof e.sim !== 'object' || typeof e.sim.seed !== 'number') throw new SaveError('header');
  return { sim: e.sim, extras: e.extras && typeof e.extras === 'object' ? e.extras : { yaw: NaN, pitch: NaN } };
}

export interface Restored {
  sim: Sim;
  extras: SaveExtras;
  /** The run log's JSON text. */
  log: string;
  record: SaveRecord;
}

/**
 * Rebuild the game from an intact record. Throws SaveError when anything does
 * not add up (restoreState checks every count against the mask).
 */
export async function restore(rec: SaveRecord, worldFor: (seed: number) => World | Promise<World>): Promise<Restored> {
  const why = damage(rec);
  if (why) throw new SaveError('damaged', why);
  const env = envelopeOf(rec);
  const world = await worldFor(env.sim.seed >>> 0);
  // All parts are inflated at once: each stream waits on the page's other work
  // (a busy frame) at every step, so one after another would add those waits up.
  let regions: Uint8Array[];
  let done: Uint8Array;
  try {
    [done, ...regions] = await Promise.all([inflate(rec.tileDone, rec.deflated), ...rec.regions.map((blob) => inflate(blob, rec.deflated))]);
  } catch {
    throw new SaveError('damaged', 'inflate');
  }
  const state = restoreState(world, env.sim, regions, done);
  const sim = attachSim(world, state);
  sim.saveDirty.fill(0);
  const yaw = Number(env.extras.yaw);
  const pitch = Number(env.extras.pitch);
  return {
    sim,
    extras: { yaw: Number.isFinite(yaw) ? yaw : state.p.yaw, pitch: Number.isFinite(pitch) ? pitch : -0.4, ui: readUi(env.extras.ui) },
    log: rec.log,
    record: rec,
  };
}

/** Interface memory from a save, or nothing if it is missing or malformed. */
export function readUi(raw: unknown): UiMemory | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as { seenLocker?: unknown; visited?: unknown; waypoint?: unknown; read?: unknown };
  const visited = Array.isArray(r.visited) ? r.visited.filter((x): x is string => typeof x === 'string').slice(0, 16) : [];
  const out: UiMemory = { seenLocker: r.seenLocker === true, visited };
  const w = r.waypoint;
  if (Array.isArray(w) && w.length === 2 && typeof w[0] === 'number' && typeof w[1] === 'number' && Number.isFinite(w[0]) && Math.abs(w[1]) <= V_MAX) {
    out.waypoint = [w[0], w[1]];
  }
  if (Array.isArray(r.read)) out.read = r.read.filter((x): x is string => typeof x === 'string' && x.length <= 32).slice(0, 64);
  return out;
}

// ---------------------------------------------------------------------------
// Save files

export const FILE_GAME = 'hold-the-sprinkles';
export const FILE_VERSION = 1;

interface SaveFileJson {
  game: string;
  kind: string;
  file: number;
  savedAt: number;
  tick: number;
  deflated: boolean;
  header: string;
  log: string;
  regions: string[];
  tileDone: string;
  sums: number[];
  sum: number;
}

/** A save as a text file: the record with its binary parts in base64, sums included. */
export function toFile(rec: SaveRecord): string {
  const f: SaveFileJson = {
    game: FILE_GAME,
    kind: 'shift',
    file: FILE_VERSION,
    savedAt: rec.savedAt,
    tick: rec.tick,
    deflated: rec.deflated,
    header: rec.header,
    log: rec.log,
    regions: rec.regions.map(toBase64),
    tileDone: toBase64(rec.tileDone),
    sums: rec.sums,
    sum: rec.sum,
  };
  return JSON.stringify(f);
}

/**
 * Read a save file back into a record (key left empty). Throws SaveError with
 * reason 'file' when it is not a save file at all, and 'damaged' when it is one
 * whose sums do not match.
 */
export function fromFile(text: string): SaveRecord {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SaveError('file', 'not JSON');
  }
  if (!raw || typeof raw !== 'object') throw new SaveError('file');
  const f = raw as Partial<SaveFileJson>;
  if (f.game !== FILE_GAME || f.kind !== 'shift') throw new SaveError('file', 'not a save of this game');
  if (f.file !== FILE_VERSION) throw new SaveError('file', `file version ${String(f.file)}`);
  if (!Array.isArray(f.regions) || typeof f.tileDone !== 'string') throw new SaveError('damaged', 'parts');
  let regions: Uint8Array[];
  let tileDone: Uint8Array;
  try {
    regions = f.regions.map((s) => fromBase64(String(s)));
    tileDone = fromBase64(f.tileDone);
  } catch {
    throw new SaveError('damaged', 'base64');
  }
  const rec = {
    key: '',
    savedAt: Number(f.savedAt),
    tick: Number(f.tick),
    header: f.header,
    log: f.log,
    regions,
    tileDone,
    deflated: f.deflated,
    sums: f.sums,
    sum: f.sum,
  } as SaveRecord;
  const why = damage(rec);
  if (why) throw new SaveError('damaged', why);
  return rec;
}

// ---------------------------------------------------------------------------
// Encoding a running game

/** What a save captures, read at the moment the save starts. */
export interface SaveInput {
  sim: Sim;
  extras: SaveExtras;
  log: string;
}

/**
 * Turns a running game into records. Keeps every region's compressed bytes and
 * their sum, so a save re-encodes only the regions that changed since the last
 * one (the simulation marks them in saveDirty).
 */
/**
 * The longest a save keeps the main thread at one stretch before it lets the
 * page draw a frame (the budget for a whole stretch is 8 ms).
 */
export const SAVE_SLICE_MS = 4;
/** Up to this many changed regions are encoded straight away; more are encoded from a copy, a slice at a time. */
const DIRECT_REGIONS = 4;

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * A hidden page draws no frames, and the browser runs its timers as little as
 * once a second, so a save made then (the last reliable moment before the page
 * may close) runs straight through instead of waiting between slices.
 */
const pageHidden = (): boolean => typeof document !== 'undefined' && document.visibilityState === 'hidden';

/** Measures the stretches of main-thread work in a save and lets a frame through when one grows long. */
class Stretches {
  private start = performance.now();
  longest = 0;

  /** A stretch ends here if it has run for SAVE_SLICE_MS or more (unless the page is hidden). */
  async check(): Promise<void> {
    if (performance.now() - this.start >= SAVE_SLICE_MS && !pageHidden()) await this.pause(nextTask());
  }

  /** End the stretch and wait for `p` (the next stretch starts when it settles). */
  async pause<T>(p: Promise<T>): Promise<T> {
    this.end();
    try {
      return await p;
    } finally {
      this.start = performance.now();
    }
  }

  end(): void {
    this.longest = Math.max(this.longest, performance.now() - this.start);
  }
}

/**
 * Every region of a world nobody has touched yet, encoded and compressed: the
 * parts every new shift on that world starts with. Kept by seed, not by world,
 * so that holding them never keeps an old world's masks alive.
 */
export interface PristineParts {
  seed: number;
  regions: Uint8Array[];
  sums: number[];
  deflated: boolean;
}

/**
 * Make a world's pristine parts a slice at a time. Done while the title screen
 * is up, so that the first save of a new shift has nothing left to encode.
 */
export async function pristineParts(world: World): Promise<PristineParts> {
  const time = new Stretches();
  const parts: Promise<{ data: Uint8Array; deflated: boolean }>[] = [];
  for (let r = 0; r < REGIONS; r++) {
    await time.check();
    const p = deflate(encodeRegionCells(world, regionCells(world.orig, r), r));
    p.catch(() => undefined); // handled below, all together
    parts.push(p);
  }
  const made = await time.pause(Promise.all(parts));
  const sums: number[] = [];
  for (const m of made) {
    await time.check();
    sums.push(crc32(m.data));
  }
  return { seed: world.seed, regions: made.map((m) => m.data), sums, deflated: made.every((m) => m.deflated) };
}

export class RecordMaker {
  /** Every region as the last save encoded it; null where it has changed since, or is being encoded. */
  private readonly cache: (Uint8Array | null)[] = new Array<Uint8Array | null>(REGIONS).fill(null);
  private readonly sums = new Array<number>(REGIONS).fill(0);
  /** Which make() read a region last, by number: only that one may put it in the cache. */
  private readonly readBy = new Array<number>(REGIONS).fill(0);
  private makes = 0;
  private deflated = canDeflate;
  /** Regions encoded by the last make() (the rest were reused as they were). */
  lastEncoded = 0;
  /** The longest stretch the last make() kept the main thread, in ms (capture, encoding, sums). */
  lastBlockMs = 0;
  /** The untouched world's parts, when they have been made (used while nothing has been removed). */
  pristine: PristineParts | null = null;

  /** Start from a loaded record: its blobs are exactly what the next save would write. */
  adopt(rec: SaveRecord): void {
    // a record written by a browser that could not compress is encoded afresh here, all one way
    if (rec.deflated !== canDeflate) {
      this.reset();
      return;
    }
    for (let r = 0; r < REGIONS; r++) {
      this.cache[r] = rec.regions[r];
      this.sums[r] = rec.sums[r];
    }
    this.deflated = rec.deflated;
  }

  /** Forget everything (a different game is being saved from now on). */
  reset(): void {
    this.cache.fill(null);
  }

  /**
   * A sealed record of the game as it is now (key left empty). The game is
   * captured in one go and play can continue while the record is finished. A
   * few changed regions are encoded straight away; when more have changed, they
   * are copied (much quicker than encoding) and encoded a slice at a time, and a
   * game with nothing removed yet (the first save of a new shift) is read from
   * the world's own masks, which never change, so nothing needs copying. No
   * stretch of the work holds a frame up for long. `now` is the wall-clock
   * stamp; `order` the save's place among all saves (the stamp when not given).
   */
  async make(input: SaveInput | (() => SaveInput), now: number, order: number = now): Promise<SaveRecord> {
    const time = new Stretches();
    const { sim, extras, log } = typeof input === 'function' ? input() : input;
    const fresh: number[] = [];
    for (let r = 0; r < REGIONS; r++) if (sim.saveDirty[r] || !this.cache[r]) fresh.push(r);
    // What the cache has of them is out of date from here on: a record asked for before this one is done (an export and a
    // save at once, or the page closed) finds nothing there, and encodes them for itself.
    const mine = ++this.makes;
    for (const r of fresh) {
      sim.saveDirty[r] = 0;
      this.cache[r] = null;
      this.readBy[r] = mine;
    }
    // nothing is ever added back, so a full count means every mask is still the world's own
    const untouched = sim.s.remaining === TOTAL_SPRINKLES;
    const ready = this.pristine;
    if (untouched && ready && ready.seed === sim.world.seed && ready.deflated === canDeflate) {
      for (const r of fresh) {
        this.cache[r] = ready.regions[r];
        this.sums[r] = ready.sums[r];
      }
      this.deflated = ready.deflated;
      fresh.length = 0;
    }
    const regions = this.cache.slice();
    const regionSums = this.sums.slice();
    const parts: (Promise<{ data: Uint8Array; deflated: boolean }> | undefined)[] = new Array(fresh.length);
    const copies: (Uint16Array | null)[] = [];
    const start = (i: number, cells: Uint16Array): void => {
      const p = deflate(encodeRegionCells(sim.world, cells, fresh[i]));
      p.catch(() => undefined); // handled below, all together; this only keeps an early failure from being reported as unhandled
      parts[i] = p;
    };
    if (fresh.length <= DIRECT_REGIONS) fresh.forEach((r, i) => start(i, regionCells(sim.s.rem, r)));
    else if (!untouched) fresh.forEach((r, i) => (copies[i] = regionCells(sim.s.rem, r)));
    const env: Envelope = { sim: makeHeader(sim.s), extras };
    const header = JSON.stringify(env);
    const tick = sim.s.tick;
    const tiles = deflate(sim.s.tileDone.slice());
    tiles.catch(() => undefined);
    this.lastEncoded = fresh.length;
    try {
      for (let i = 0; i < fresh.length; i++) {
        if (parts[i]) continue;
        await time.check();
        start(i, copies[i] ?? regionCells(sim.world.orig, fresh[i]));
        copies[i] = null;
      }
      // compressed side by side, not one after another (see restore)
      const [d, ...made] = await time.pause(Promise.all([tiles, ...parts.map((p) => p!)]));
      for (let i = 0; i < fresh.length; i++) {
        await time.check();
        const r = fresh[i];
        regions[r] = made[i].data;
        regionSums[r] = crc32(made[i].data);
        this.deflated = made[i].deflated;
        if (this.readBy[r] !== mine) continue;
        this.cache[r] = regions[r];
        this.sums[r] = regionSums[r];
      }
      const rec = seal({ key: '', savedAt: now, order, tick, header, regions: regions.map((x) => x!), tileDone: d.data, deflated: this.deflated, log }, regionSums);
      time.end();
      this.lastBlockMs = time.longest;
      return rec;
    } catch (e) {
      for (const r of fresh) {
        sim.saveDirty[r] = 1;
        this.cache[r] = null;
      }
      time.end();
      this.lastBlockMs = time.longest;
      throw e;
    }
  }

  /**
   * The same record, finished when this returns: for a page that is being closed. The regions that are not in the cache
   * as they are now are packed by plain code, less tightly. It only looks: what the next save has to encode stays marked.
   */
  makeNow({ sim, extras, log }: SaveInput, now: number, order: number): SaveRecord {
    const pack = (b: Uint8Array): Uint8Array => (canDeflate ? deflateNow(b) : b);
    const sums = this.sums.slice();
    const regions = this.cache.map((made, r) => {
      if (made && !sim.saveDirty[r]) return made;
      const blob = pack(encodeRegion(sim.world, sim.s, r));
      sums[r] = crc32(blob);
      return blob;
    });
    const env: Envelope = { sim: makeHeader(sim.s), extras };
    return seal({ key: '', savedAt: now, order, tick: sim.s.tick, header: JSON.stringify(env), regions, tileDone: pack(sim.s.tileDone.slice()), deflated: canDeflate, log }, sums);
  }
}
