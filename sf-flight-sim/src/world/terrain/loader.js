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
      // (no RGTC compression on the main thread: seconds of CPU; the RGBA8 atlas works everywhere)
      return jobPrepare(grids, args.masks, { maxSize: args.maxSize });
    }
    if (job === 'landcover') return jobLandcover(args.pngs, args.zones);
    if (job === 'detail') return jobDetailTextures(args.size);
    // seconds of CPU: never on the main thread (the caller keeps the uncompressed texture)
    if (job === 'bc1') throw new Error('bc1: no worker');
    throw new Error(`unknown job ${job}`);
  }

  return {
    /** @returns {Promise<any>} */
    /**
     * @param {string} job
     * @param {object} [args]
     * @param {{transfer?:boolean}} [opts] transfer: hand the args' buffers to the worker (default for
     *   every job but 'decode', whose input is kept in case the worker dies); false = copy them
     */
    run(job, args = {}, { transfer = job !== 'decode' } = {}) {
      if (!worker) return runLocal(job, args);
      return new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject, retry: () => runLocal(job, args).then(resolve, reject) });
        worker.postMessage({ id, job, args }, transfer ? transferables(args) : []);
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
