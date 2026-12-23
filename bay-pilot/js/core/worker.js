// Promise wrapper around the data worker.
export class DataWorker {
  constructor() {
    this.w = new Worker(new URL('../workers/data.worker.js', import.meta.url), { type: 'module' }); this.n = 0; this.wait = new Map();
    this.w.onmessage = e => { const p = this.wait.get(e.data.id); this.wait.delete(e.data.id); if (e.data.err) p.rej(new Error(e.data.err)); else p.res(e.data.r); };
    this.w.onerror = e => { const err = new Error(e.message || 'worker failed'); for (const p of this.wait.values()) p.rej(err); this.wait.clear(); };
  }
  run(job, args) { return new Promise((res, rej) => { const id = ++this.n; this.wait.set(id, { res, rej }); this.w.postMessage({ id, job, args }); }); }
}
export const abs = p => new URL(p, document.baseURI).href;
