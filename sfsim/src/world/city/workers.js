// D — build scheduling: a small pool of Blob workers running cityBuilderFactory (stringified, self-contained),
// with a main-thread fallback (one node per frame slot, used when workers are unavailable, e.g. strict CSP).
import { earcutFactory } from './earcut.js';
import { cityBuilderFactory } from './builder.js';

export class BuildPool {
  constructor(size = 2) {
    this.workers = [];
    this.queue = [];           // { req, resolve, reject }
    this.fallback = null;
    this.busyMain = false;
    this.mainMs = 0;
    try {
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) throw new Error('no Worker');
      const src = `const earcut = (${earcutFactory.toString()})();\nconst B = (${cityBuilderFactory.toString()})(earcut);\n` +
        `self.onmessage = (e) => { try { const r = B.buildNode(e.data); self.postMessage(r.msg, r.transfer); } catch (err) { self.postMessage({ id: e.data.id, error: String(err && err.stack || err) }); } };`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      for (let k = 0; k < size; k++) {
        const w = new Worker(url);
        const slot = { w, job: null };
        w.onmessage = (e) => this._done(slot, e.data);
        w.onerror = (e) => { e.preventDefault?.(); this._fail(slot, e.message || 'worker error'); };
        this.workers.push(slot);
      }
    } catch (err) {
      console.warn('[city] workers unavailable, building on the main thread:', err?.message || err);
      this._useFallback();
    }
  }

  _useFallback() {
    for (const s of this.workers) { try { s.w.terminate(); } catch { /* ignore */ } if (s.job) this.queue.unshift(s.job); }
    this.workers = [];
    this.fallback = cityBuilderFactory(earcutFactory());
  }

  _fail(slot, msg) {
    console.warn('[city] worker failed, switching to main-thread builds:', msg);
    this._useFallback();
  }

  _done(slot, data) {
    const job = slot.job; slot.job = null;
    if (job) { if (data.error) job.reject(new Error(data.error)); else job.resolve(data); }
    this.pump();
  }

  /** Queue a build; priority: lower first. Returns a Promise of the builder message. */
  build(req, transfer, priority = 0) {
    return new Promise((resolve, reject) => {
      const job = { req, transfer, priority, resolve, reject };
      let k = this.queue.length;
      while (k > 0 && this.queue[k - 1].priority > priority) k--;
      this.queue.splice(k, 0, job);
      this.pump();
    });
  }

  get idle() { return !this.queue.length && this.workers.every((s) => !s.job) && !this.busyMain; }
  get pending() { return this.queue.length + this.workers.filter((s) => s.job).length + (this.busyMain ? 1 : 0); }

  pump() {
    for (const s of this.workers) {
      if (s.job || !this.queue.length) continue;
      const job = this.queue.shift();
      if (job.cancelled?.()) { job.reject(new Error('cancelled')); continue; }
      s.job = job;
      try { s.w.postMessage(job.req, job.transfer || []); } catch (err) { s.job = null; job.reject(err); }
    }
  }

  /** Main-thread fallback: run at most one queued build per call (called from update, time-boxed by the caller). */
  runMain() {
    if (!this.fallback || !this.queue.length) return;
    const job = this.queue.shift();
    if (job.cancelled?.()) { job.reject(new Error('cancelled')); return; }
    const t0 = performance.now();
    this.busyMain = true;
    try { const r = this.fallback.buildNode(job.req); job.resolve(r.msg); } catch (err) { job.reject(err); }
    this.busyMain = false;
    this.mainMs = performance.now() - t0;
  }

  dispose() { for (const s of this.workers) s.w.terminate(); this.workers = []; this.queue = []; }
}
