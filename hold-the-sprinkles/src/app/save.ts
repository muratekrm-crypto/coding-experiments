// Autosave and continue. The simulation turns its state into parts
// (sim/serialize.ts); this keeps a cache of compressed regions so that only
// regions that changed are encoded again, writes the record, and keeps a backup.

import { REGIONS, SaveError, encodeRegion, makeHeader, restoreState, type SaveHeader } from '../sim/serialize.ts';
import { attachSim, type Sim } from '../sim/state.ts';
import type { World } from '../sim/worldgen.ts';
import { deflate, inflate, type SaveRecord, type SaveStore } from '../platform/storage.ts';

export const SLOT_KEY = 'slot1';
export const BACKUP_KEY = 'slot1.backup';

/** Presentation state saved with the game: where the camera looked. */
/** What the interface remembers between sessions (nothing here changes the rules). */
export interface UiMemory {
  /** The Supply Locker has been opened once (it stops blinking). */
  seenLocker: boolean;
  /** Catalog branches the player has looked at (their tabs stop blinking). */
  visited: string[];
}

export interface SaveExtras {
  yaw: number;
  pitch: number;
  ui?: UiMemory;
}

interface Envelope {
  sim: SaveHeader;
  extras: SaveExtras;
}

export interface Loaded {
  sim: Sim;
  extras: SaveExtras;
  savedAt: number;
  fromBackup: boolean;
}

export class SaveManager {
  private readonly store: SaveStore | null;
  private readonly cache: (Uint8Array | null)[] = new Array<Uint8Array | null>(REGIONS).fill(null);
  private deflated = true;
  private writing: Promise<boolean> | null = null;
  private saves = 0;
  /** Problems met while loading (shown to the player; never thrown at them). */
  readonly notices: string[] = [];
  lastSavedAt = 0;
  lastError = '';

  constructor(store: SaveStore | null) {
    this.store = store;
  }

  get available(): boolean {
    return this.store !== null;
  }

  /** Write the game. Returns false when storage is unavailable or the write failed. */
  save(sim: Sim, extras: SaveExtras): Promise<boolean> {
    if (!this.store) return Promise.resolve(false);
    if (this.writing) return this.writing;
    this.writing = this.write(sim, extras).finally(() => {
      this.writing = null;
    });
    return this.writing;
  }

  private async write(sim: Sim, extras: SaveExtras): Promise<boolean> {
    const store = this.store!;
    // Everything is captured synchronously first, so play can continue while the bytes are compressed.
    const fresh: number[] = [];
    const raw: (Uint8Array | null)[] = [];
    for (let r = 0; r < REGIONS; r++) {
      if (sim.saveDirty[r] || !this.cache[r]) {
        raw[r] = encodeRegion(sim.world, sim.s, r);
        sim.saveDirty[r] = 0;
        fresh.push(r);
      } else raw[r] = null;
    }
    const env: Envelope = { sim: makeHeader(sim.s), extras };
    const header = JSON.stringify(env);
    const done = sim.s.tileDone.slice();
    try {
      for (const r of fresh) {
        const c = await deflate(raw[r]!);
        this.cache[r] = c.data;
        this.deflated = c.deflated;
      }
      const d = await deflate(done);
      const rec: SaveRecord = { key: SLOT_KEY, savedAt: Date.now(), header, regions: this.cache.map((x) => x!), tileDone: d.data, deflated: this.deflated };
      await store.put(rec);
      this.saves++;
      // Every tenth save also refreshes the backup, so one bad write can never cost the whole shift.
      if (this.saves % 10 === 1) await store.put({ ...rec, key: BACKUP_KEY });
      this.lastSavedAt = rec.savedAt;
      this.lastError = '';
      return true;
    } catch (e) {
      for (const r of fresh) {
        sim.saveDirty[r] = 1;
        this.cache[r] = null;
      }
      this.lastError = e instanceof Error ? e.message : String(e);
      return false;
    }
  }

  /** Load the saved game for this world, falling back to the backup. Null when there is none. */
  async load(world: World): Promise<Loaded | null> {
    if (!this.store) return null;
    for (const key of [SLOT_KEY, BACKUP_KEY]) {
      let rec: SaveRecord | null = null;
      try {
        rec = await this.store.get(key);
      } catch (e) {
        this.notices.push(`read ${key}: ${e instanceof Error ? e.message : String(e)}`);
        continue;
      }
      if (!rec) continue;
      try {
        const env = JSON.parse(rec.header) as Envelope;
        if (env.sim.seed !== world.seed) throw new SaveError('seed');
        const regions: Uint8Array[] = [];
        for (const blob of rec.regions) regions.push(await inflate(blob, rec.deflated));
        const done = await inflate(rec.tileDone, rec.deflated);
        const state = restoreState(world, env.sim, regions, done);
        const sim = attachSim(world, state);
        // The stored blobs are exactly what the next save would write: reuse them.
        for (let r = 0; r < REGIONS; r++) this.cache[r] = rec.regions[r];
        this.deflated = rec.deflated;
        sim.saveDirty.fill(0);
        const yaw = Number(env.extras?.yaw);
        const pitch = Number(env.extras?.pitch);
        return {
          sim,
          extras: { yaw: Number.isFinite(yaw) ? yaw : state.p.yaw, pitch: Number.isFinite(pitch) ? pitch : -0.4, ui: readUi(env.extras?.ui) },
          savedAt: rec.savedAt,
          fromBackup: key === BACKUP_KEY,
        };
      } catch (e) {
        this.notices.push(`${key}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    return null;
  }

  /** Forget the cache (a new game starts). */
  reset(): void {
    this.cache.fill(null);
  }

  async erase(): Promise<void> {
    if (!this.store) return;
    await this.store.delete(SLOT_KEY);
    await this.store.delete(BACKUP_KEY);
    this.reset();
  }
}

/** Interface memory from a save, or nothing if it is missing or malformed. */
export function readUi(raw: unknown): UiMemory | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as { seenLocker?: unknown; visited?: unknown };
  const visited = Array.isArray(r.visited) ? r.visited.filter((x): x is string => typeof x === 'string').slice(0, 16) : [];
  return { seenLocker: r.seenLocker === true, visited };
}
