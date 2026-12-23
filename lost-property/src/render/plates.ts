/**
 * The store of drawn plates. get(id, switches) always answers with the same object, which fills itself when a worker has drawn it.
 * A plate that nothing shows any more stays until its memory is needed.
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, type WebGLRenderer } from 'three';
import { hooks } from '../core/hooks.ts';
import './content.ts';
import { drawPlate, type Drawn, type Job } from './draw.ts';
import { GLOSS, type RegionMap } from './kit.ts';
import { noiseTile, TILE } from './noise.ts';
import { plain } from './pack.ts';
import { plateDef, runPrepare, type Env } from './registry.ts';
import type { ReliefMesh } from './relief.ts';
import type { Flags, Plain } from './types.ts';
import type { FromWorker, ToWorker } from './worker.ts';

/** The three textures of a plate, its size in px and in texels. `clear`: nothing but glass. */
export interface Inked { ink: DataTexture; key: DataTexture; cut: DataTexture; w: number; h: number; tw: number; th: number; clear: boolean }

/** One drawing with its switches, at whatever density it was last needed. */
export interface Plate {
  readonly id: string; readonly v: Flags; readonly w: number; readonly h: number;
  /** Null until it is drawn. */
  tex: Inked | null; regions: RegionMap | null; mesh: ReliefMesh | null;
  /** Texels per px. */
  scale: number;
  /** How many faces show it now. While that is more than 0 it is not thrown away. */
  users: number;
  readonly onReady: Set<() => void>;
}
export interface PlatesOptions {
  /** Address of worker.js. Left out: everything is drawn in the page. */
  worker?: string;
  /** Scripts with more plates, for demos and tests. */
  modules?: string[];
  /** Addresses of files that prepare() needs, such as fonts. The page fetches them once and hands the bytes to the workers. */
  files?: string[];
  /** Anything else for prepare(), such as strings. */
  env?: Record<string, unknown>;
  /** Bytes for all plates together. */
  budget?: number;
}
interface Entry extends Plate { want: number; used: number; prio: number; meshed: boolean; busy: boolean; bytes: number }

/** Lower numbers are drawn first. */
export const PRIO = { hand: 0, seen: 2, ahead: 5, none: 9 };
/** Densities are rounded up to these, so that a slow zoom does not draw the same plate again and again. */
const STEPS = [.5, .75, 1, 1.25, 1.5, 2, 2.5, 3], stepUp = (s: number) => STEPS.find(q => q >= s - .02) ?? 3;
/** Three textures of four bytes, two of them with smaller copies. */
const BYTES = 14.67;

/** `copies`: smaller ones, each half the size of the one before. Left out: the graphics chip makes them. */
function texture(d: Uint8Array, w: number, h: number, smooth: boolean, copies?: Uint8Array[]) {
  const t = new DataTexture(d, w, h, RGBAFormat, UnsignedByteType); t.needsUpdate = true;
  t.magFilter = smooth ? LinearFilter : NearestFilter; t.minFilter = smooth ? LinearMipmapLinearFilter : NearestFilter; t.generateMipmaps = smooth && !copies; t.anisotropy = smooth ? 4 : 1;
  if (copies) t.mipmaps = [d, ...copies].map((data, i) => ({ data, width: Math.max(1, w >> i), height: Math.max(1, h >> i) })); return t;
}
const keyOf = (id: string, v: Flags) => { const k = Object.keys(v).sort(); return k.length ? `${id}|${k.map(n => `${n}=${v[n]}`).join(',')}` : id; };
const drop = (t: Inked) => { t.ink.dispose(); t.key.dispose(); t.cut.dispose(); };
/** Lets the page answer the player before the next piece of heavy work. */
const breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

export class Plates {
  readonly noise = texture(noiseTile(), TILE, TILE, true);
  readonly stats = { workers: 0, drawn: 0, ms: 0, bytes: 0, /** By id: ms for drawing, ms for packing, megapixels. To find out which plate is slow. */ took: {} as Record<string, [number, number, number]> };
  private readonly all = new Map<string, Entry>(); private readonly plains = new Map<string, Inked>();
  private readonly queue = new Set<Entry>(); private readonly jobs = new Map<number, { e: Entry; scale: number }>(); private readonly free: Worker[] = [];
  private count = 0; private uses = 0; private arrived: (() => void)[] = [];
  private env: Env | null = null; private readonly started: Promise<void>; private prepared: Promise<void> | null = null; private pageBusy = false;

  constructor(private readonly renderer: WebGLRenderer, private readonly changed: () => void, private readonly o: PlatesOptions = {}) {
    this.noise.wrapS = this.noise.wrapT = RepeatWrapping; this.started = this.start(); this.started.catch(e => hooks.error(e));
  }

  // ───────────────────────────────────────────────────────────── asking

  /** The plate with this id and these switches. It is drawn after want(), which whatever shows it calls by itself. */
  get(id: string, v: Flags = {}): Plate {
    const key = keyOf(id, v), old = this.all.get(key); if (old) return old;
    const d = plateDef(id); if (!d) throw new Error(`no plate ${id}`);
    const e: Entry = { id, v, w: d.w, h: d.h, tex: null, regions: null, mesh: null, scale: 0, want: 0, users: 0, onReady: new Set(), used: 0, prio: PRIO.none, meshed: false, busy: false, bytes: 0 }; this.all.set(key, e); return e;
  }
  /** Have it with at least so many texels per px. Until then the plate shows what it has. */
  want(p: Plate, scale: number, prio = PRIO.seen, mesh = false) {
    const e = p as Entry, s = stepUp(Math.min(scale, plateDef(e.id)?.density ?? 3)); e.used = ++this.uses;
    if (mesh && !e.meshed) { e.meshed = true; if (!e.mesh) e.scale = e.want = 0; }
    if (s <= e.scale) return;
    e.prio = Math.min(e.prio, prio); if (s <= e.want) return;
    e.want = s; this.queue.add(e); this.pump();
  }
  /** Draw ahead, in this order: ids or [id, switches]. */
  warm(list: (string | [string, Flags])[], scale: number, prio = PRIO.ahead) { for (const l of list) this.want(typeof l === 'string' ? this.get(l) : this.get(...l), scale, prio); }
  /** One ink all over: a plate of a single texel. */
  plain(p: Plain): Inked {
    const cut = p.cut ?? 'plain', gloss = p.gloss ?? GLOSS[cut], ang = p.ang ?? 38, key = `${p.ink}|${cut}|${ang}|${gloss}`, old = this.plains.get(key); if (old) return old;
    const d = plain(p.ink, cut, gloss, ang), one = (a: Uint8Array) => texture(a, 1, 1, false), t = { ink: one(d.ink), key: one(d.key), cut: one(d.cut), w: 1, h: 1, tw: 1, th: 1, clear: cut === 'glass' }; this.plains.set(key, t); return t;
  }
  /** A finished picture, w × h px large when it is shown: bytes from the top left. */
  print(d: Uint8Array, tw: number, th: number, w: number, h: number): Inked & { drop(): void } { const ink = texture(d, tw, th, true); return { ...this.plain({ ink: '#ffffff', cut: 'paper' }), ink, w, h, drop: () => ink.dispose() }; }
  /** Fonts are there and workers have started, or will not. */
  get open() { return !!this.env; }
  /** Everything that is shown has been drawn. Plates that were only asked for ahead of time do not count. */
  get settled() { const waits = (e: Entry) => e.prio < PRIO.ahead; return ![...this.queue].some(waits) && ![...this.jobs.values()].some(j => waits(j.e)); }
  async ready(): Promise<void> { await this.started; while (!this.settled) await new Promise<void>(r => this.arrived.push(r)); }

  // ───────────────────────────────────────────────────────────── drawing

  private async start() {
    const files: Env['files'] = {}, base = document.baseURI; await Promise.all((this.o.files ?? []).map(async f => { files[f] = await (await fetch(new URL(f, base))).arrayBuffer(); }));
    const env: Env = { ...this.o.env, base, files };
    if (this.o.worker) try { for (const w of await startWorkers(this.o.worker, Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)))) this.hire(w, env); } catch { /* no way to start one here: the page draws */ }
    this.env = env; this.pump();
  }
  private hire(w: Worker, env: Env) {
    this.stats.workers++; w.onerror = e => hooks.error(e.message || 'a worker failed');
    w.onmessage = ({ data: m }: MessageEvent<FromWorker>) => {
      if (m.t === 'ready') this.free.push(w);
      else if (m.t !== 'pong') {
        const j = this.jobs.get(m.n); if (j) { this.jobs.delete(m.n); this.free.push(w); }
        if (m.t === 'done') { if (j) this.take(j.e, m.drawn, j.scale); }
        else if (j && m.unknown) void this.inThePage(j.e, j.scale); else { hooks.error(m.error); if (j) this.give(j.e, j.scale); }
      }
      this.pump();
    };
    w.postMessage({ t: 'init', env, modules: this.o.modules ?? [] } satisfies ToWorker);
  }
  private pump() {
    if (!this.env) return;
    for (const e of [...this.queue].filter(q => !q.busy).sort((a, b) => a.prio - b.prio)) {
      if (this.stats.workers) { const w = this.free.pop(); if (!w) return; this.queue.delete(e); w.postMessage({ t: 'draw', job: this.job(e, e.want) } satisfies ToWorker); }
      else { if (this.pageBusy) return; this.queue.delete(e); void this.inThePage(e, e.want); }
    }
  }
  private job(e: Entry, scale: number): Job { const n = ++this.count; e.busy = true; this.jobs.set(n, { e, scale }); return { n, id: e.id, v: e.v, scale, mesh: e.meshed && !e.mesh }; }
  private async inThePage(e: Entry, scale: number) {
    const j = this.job(e, scale); this.pageBusy = true; await (this.prepared ??= runPrepare(this.env!)); await breathe();
    this.jobs.delete(j.n); this.pageBusy = false;
    try { this.take(e, drawPlate(j), scale); } catch (x) { hooks.error(x); this.give(e, scale); } this.pump();
  }
  /** Done with it, drawn or not. A plate that cannot be drawn is not tried again. */
  private give(e: Entry, scale: number) { e.busy = false; e.scale = scale; if (e.want <= scale) e.prio = PRIO.none; for (const f of this.arrived.splice(0)) f(); }
  private take(e: Entry, { plate: p, mesh, took: [a, b] }: Drawn, scale: number) {
    this.stats.drawn++; this.stats.ms += a + b; this.stats.took[e.id] = [Math.round(a), Math.round(b), Math.round(p.tw * p.th / 1e4) / 100];
    if (e.tex) { drop(e.tex); this.stats.bytes -= e.bytes; } if (mesh) e.mesh = mesh;
    e.tex = { ink: texture(p.ink, p.tw, p.th, true), key: texture(p.key, p.tw, p.th, true, p.soft), cut: texture(p.cut, p.tw, p.th, false), w: p.w, h: p.h, tw: p.tw, th: p.th, clear: p.clear }; e.regions = p.regions; e.bytes = p.tw * p.th * BYTES; this.stats.bytes += e.bytes;
    // Straight to the graphics memory, and nothing kept here.
    for (const t of [e.tex.ink, e.tex.key, e.tex.cut]) { this.renderer.initTexture(t); (t.image as { data: Uint8Array | null }).data = null; t.mipmaps = []; }
    for (const f of [...e.onReady]) f(); this.makeRoom(); this.changed(); this.give(e, scale);
  }
  /** Lets go of what has not been shown for the longest time. */
  private makeRoom() {
    const most = this.o.budget ?? 250e6; if (this.stats.bytes <= most) return;
    for (const e of [...this.all.values()].filter(o => o.tex && !o.users && !o.busy).sort((a, b) => a.used - b.used)) { this.forget(e); if (this.stats.bytes <= most * .9) return; }
  }
  private forget(e: Entry) { if (e.tex) drop(e.tex); e.tex = null; e.scale = e.want = 0; this.stats.bytes -= e.bytes; e.bytes = 0; }
  /** The graphics memory is lost: nothing that was in it can be used any more. */
  lose() { for (const e of this.all.values()) if (e.tex) { const s = e.scale; this.forget(e); if (e.users) this.lost.push([e, s]); } }
  /** It is back, but empty: draw again what is shown, first of all. */
  redraw() {
    for (const [e, s] of this.lost.splice(0)) this.want(e, s, PRIO.hand);
    this.noise.needsUpdate = true; for (const p of this.plains.values()) for (const t of [p.ink, p.key, p.cut]) t.needsUpdate = true;
  }
  private readonly lost: [Entry, number][] = [];
}

/** A plain script starts from its address or, in a closed frame, only from a blob: address. */
async function startWorkers(url: string, n: number): Promise<Worker[]> {
  const from = async (u: string) => { const w = new Worker(u); await new Promise<void>((ok, no) => { w.onerror = no; w.onmessage = () => ok(); w.postMessage({ t: 'ping' } satisfies ToWorker); }).catch(e => { w.terminate(); throw e; }); return [w, ...Array.from({ length: n - 1 }, () => new Worker(u))]; };
  try { return await from(url); } catch { return from(URL.createObjectURL(await (await fetch(url)).blob())); }
}
