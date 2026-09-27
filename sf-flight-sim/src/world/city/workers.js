// Geometry build pool. The builders are factory functions that only use their parameters, so
// their source text (Function.prototype.toString, also valid after esbuild minification) is
// concatenated into a Blob-URL worker — no separate worker file is needed in dev or in the
// bundled build. If workers are unavailable (CSP, old browser), jobs run on the main thread.

import { makeEarcut } from './geom/earcut.js';
import { makeCore } from './geom/core.js';
import { makeBuildings } from './geom/buildings.js';
import { makeRoads } from './geom/roads.js';
import { CITY_CONST, ROAD_PRIORITY } from './config.js';

const CONST = { ...CITY_CONST, ROAD_PRIORITY };

function workerMain(mkEarcut, mkCore, mkBuildings, mkRoads, C) {
  const earcut = mkEarcut();
  const core = mkCore(C);
  mkBuildings(core, earcut, C);
  mkRoads(core, C);
  self.onmessage = (e) => {
    const m = e.data;
    try {
      if (m.type === 'init') { self.postMessage({ id: m.id, result: core.init(m.data) }); return; }
      const t0 = performance.now();
      const r = core.jobs[m.type](m.job);
      r.result.ms = performance.now() - t0;
      self.postMessage({ id: m.id, result: r.result }, r.transfer);
    } catch (err) {
      self.postMessage({ id: m.id, error: String((err && err.stack) || err) });
    }
  };
}

function localEnv() {
  const earcut = makeEarcut();
  const core = makeCore(CONST);
  makeBuildings(core, earcut, CONST);
  makeRoads(core, CONST);
  return core;
}

export class BuildPool {
  /** @param {number} n desired worker count */
  constructor(n) {
    this.workers = [];
    this.pending = new Map();
    this.nextId = 1;
    this.local = null;
    this.localQueue = [];
    this.inflight = 0;
    this.jobMs = 0;
    const src = `(${workerMain})(${makeEarcut}, ${makeCore}, ${makeBuildings}, ${makeRoads}, ${JSON.stringify(CONST)});`;
    try {
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      for (let i = 0; i < n; i++) {
        const w = new Worker(url);
        w.busy = 0;
        w.onmessage = (e) => this._done(w, e.data);
        w.onerror = (e) => { console.warn('[city] worker error', e.message); this._fail(w); };
        this.workers.push(w);
      }
    } catch (err) {
      console.warn('[city] Web Workers unavailable, building on the main thread', err?.message || err);
      this.workers = [];
    }
    if (!this.workers.length) this.local = localEnv();
  }

  get size() { return this.workers.length || 1; }

  /** Send the dataset to every worker (structured clone). Resolves with the first init result. */
  async init(data) {
    if (this.local) return this.local.init(data);
    const res = await Promise.all(this.workers.map((w) => this._post(w, { type: 'init', data })));
    return res[0];
  }

  /** Run a job ('bld' | 'road' | 'sky' | 'lights'); transfer = ArrayBuffers inside `job` to move. */
  run(type, job, transfer = []) {
    this.inflight++;
    if (this.local) {
      return new Promise((resolve, reject) => {
        this.localQueue.push({ type, job, resolve, reject });
        if (this.localQueue.length === 1) setTimeout(() => this._pumpLocal(), 0);
      });
    }
    let best = this.workers[0];
    for (const w of this.workers) if (w.busy < best.busy) best = w;
    return this._post(best, { type, job }, transfer);
  }

  _pumpLocal() {
    const it = this.localQueue.shift();
    if (!it) return;
    try {
      const t0 = performance.now();
      const r = this.local.jobs[it.type](it.job);
      r.result.ms = performance.now() - t0;
      this.jobMs += r.result.ms;
      this.inflight--;
      it.resolve(r.result);
    } catch (err) { this.inflight--; it.reject(err); }
    if (this.localQueue.length) setTimeout(() => this._pumpLocal(), 0);
  }

  _post(w, msg, transfer = []) {
    const id = this.nextId++;
    msg.id = id;
    w.busy++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, w, init: msg.type === 'init' });
      w.postMessage(msg, transfer);
    });
  }

  _done(w, msg) {
    const p = this.pending.get(msg.id);
    if (!p) return;
    this.pending.delete(msg.id);
    w.busy--;
    if (!p.init) this.inflight--;
    if (msg.error) p.reject(new Error(msg.error));
    else { if (msg.result?.ms) this.jobMs += msg.result.ms; p.resolve(msg.result); }
  }

  _fail(w) {
    for (const [id, p] of this.pending) {
      if (p.w !== w) continue;
      this.pending.delete(id);
      if (!p.init) this.inflight--;
      p.reject(new Error('worker failed'));
    }
    w.busy = 1e9;
  }

  dispose() {
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.pending.clear();
  }
}
