// Tiny promise-based worker pool for the city geometry worker. Falls back to running jobs on the
// main thread when workers are unavailable (tests, old browsers) or when a worker fails to load or
// crashes (e.g. a host that blocks module workers): its in-flight jobs reject with `retry = true`
// and every later job runs on the main thread.
import { buildTile } from './buildingGeometry.js';

export class WorkerPool {
  constructor(size = 2) {
    this.workers = [];
    this.pending = new Map();
    this.busy = [];
    this.nextId = 1;
    this.failed = false;
    try {
      for (let i = 0; i < size; i++) {
        const w = new Worker(new URL('./cityWorker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => this._done(i, e.data);
        w.onerror = (e) => {
          e.preventDefault?.();
          console.warn('[city] geometry worker failed — building on the main thread from now on', e.message ?? e);
          this._fail();
        };
        this.workers.push(w);
        this.busy.push(0);
      }
    } catch {
      this.workers.length = 0;
    }
  }

  /** Jobs currently in flight. */
  get inFlight() {
    return this.pending.size;
  }

  get capacity() {
    return Math.max(1, this.workers.length) * 2;
  }

  run(job, transfer = []) {
    if (!this.workers.length) {
      return Promise.resolve().then(() => buildTile(job));
    }
    const id = this.nextId++;
    let wi = 0;
    for (let i = 1; i < this.workers.length; i++) if (this.busy[i] < this.busy[wi]) wi = i;
    this.busy[wi]++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, wi });
      this.workers[wi].postMessage({ id, job }, transfer);
    });
  }

  _done(wi, msg) {
    const p = this.pending.get(msg.id);
    if (!p) return;
    this.pending.delete(msg.id);
    this.busy[p.wi]--;
    if (msg.error) p.reject(new Error(msg.error));
    else p.resolve(msg.result);
  }

  _fail() {
    if (this.failed) return;
    this.failed = true;
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
    for (const p of this.pending.values()) p.reject(Object.assign(new Error('worker failed'), { retry: true }));
    this.pending.clear();
  }

  dispose() {
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
    for (const p of this.pending.values()) p.reject(new Error('disposed'));
    this.pending.clear();
  }
}
