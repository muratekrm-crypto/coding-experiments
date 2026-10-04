// Runs the heavy terrain jobs (jobs.js) in Web Workers, with a main-thread fallback when workers
// are unavailable (or fail to start).
import { jobDecodeAsync, jobPrepare, jobLandcover, jobDetailTextures, transferables } from './jobs.js';

function spawn() {
  try {
    return new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  } catch (err) {
    console.warn('[terrain] Web Worker unavailable, decoding on the main thread', err);
    return null;
  }
}

/** A worker endpoint with promise-based jobs (falls back to running the job inline). */
export function createJobRunner() {
  let worker = typeof Worker !== 'undefined' ? spawn() : null;
  let seq = 0;
  const pending = new Map();
  let localGrids = null; // fallback state mirror of worker.js
  if (worker) {
    worker.onmessage = (e) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.error) p.reject(new Error(e.data.error));
      else p.resolve(e.data.result);
    };
    worker.onerror = (e) => {
      console.warn('[terrain] worker error, switching to the main thread', e.message);
      worker = null;
      for (const p of pending.values()) p.retry();
      pending.clear();
    };
  }

  async function runLocal(job, args) {
    if (job === 'decode') {
      localGrids = await jobDecodeAsync(args.buffer, args.meta, args.zones);
      return localGrids.map((g) => ({ ...g, data: g.data.slice() }));
    }
    if (job === 'prepare') {
      const grids = args.grids ?? localGrids;
      if (!grids) throw new Error('prepare: no decoded grids');
      return jobPrepare(grids);
    }
    if (job === 'landcover') return jobLandcover(args.pngs, args.zones);
    if (job === 'detail') return jobDetailTextures(args.size);
    throw new Error(`unknown job ${job}`);
  }

  return {
    /** @returns {Promise<any>} */
    run(job, args = {}) {
      if (!worker) return runLocal(job, args);
      // keep a copy of transferable inputs only for the decode job (needed if the worker dies)
      return new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject, retry: () => runLocal(job, args).then(resolve, reject) });
        worker.postMessage({ id, job, args }, job === 'decode' ? [] : transferables(args));
      });
    },
    terminate() {
      worker?.terminate();
      worker = null;
    },
    get threaded() {
      return !!worker;
    },
  };
}
