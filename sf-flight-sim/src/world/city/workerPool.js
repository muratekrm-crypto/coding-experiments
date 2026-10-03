// Tiny promise-based worker pool for the city geometry worker. Falls back to running the job on
// the main thread (synchronously, inside a microtask) when workers are unavailable (tests, old browsers).
import { buildBuildingGeometry } from './buildingGeometry.js';

export class WorkerPool {
  constructor(size = 2) {
    this.workers = [];
    this.pending = new Map();
    this.busy = [];
    this.nextId = 1;
    try {
      for (let i = 0; i < size; i++) {
        const w = new Worker(new URL('./cityWorker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => this._done(i, e.data);
        w.onerror = (e) => {
          console.warn('[city] worker error', e.message);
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
      return Promise.resolve().then(() => buildBuildingGeometry(job));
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

  dispose() {
    for (const w of this.workers) w.terminate();
    this.workers.length = 0;
    for (const p of this.pending.values()) p.reject(new Error('disposed'));
    this.pending.clear();
  }
}
