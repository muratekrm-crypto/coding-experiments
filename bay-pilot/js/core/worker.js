// Promise wrapper around the data worker.
export class DataWorker {
  constructor() {
    this.n = 0; this.wait = new Map(); this.grids = [];
    try {
      const w = this.w = new Worker(new URL('../workers/data.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = e => { const p = this.wait.get(e.data.id); if (!p) return; this.wait.delete(e.data.id); if (e.data.err) p.rej(new Error(e.data.err)); else { if (p.job === 'dem') this.grids.push(p.args); p.res(e.data.r); } };
      w.onerror = e => { e.preventDefault?.(); this.stay(); };
    } catch { this.stay(); }
  }
  // The worker is blocked or did not start: do the same jobs on the page. Slower, but the game runs.
  stay() {
    if (this.here) return; this.w?.terminate(); this.w = null;
    this.here = import('../workers/jobs.js').then(async m => { for (const a of this.grids) await m.jobs.dem(a); return m.jobs; });
    const left = [...this.wait.values()]; this.wait.clear(); for (const p of left) this.run(p.job, p.args).then(p.res, p.rej);
  }
  run(job, args) {
    if (this.here) return this.here.then(j => j[job](args)).then(([r]) => { delete r.transfer; return r; });
    return new Promise((res, rej) => { const id = ++this.n; this.wait.set(id, { res, rej, job, args }); this.w.postMessage({ id, job, args }); });
  }
}
export const abs = p => new URL(p, document.baseURI).href;
