// Terrain decode worker: keeps the heavy decode / bake / shading-map / land-cover work off the main
// thread. Messages: { id, job, args } -> { id, result } | { id, error }.
import { jobDecodeAsync, jobPrepare, jobLandcover, jobDetailTextures, jobCompressImage, transferables } from './jobs.js';

let grids = null; // stage-1 result kept here so stage 2 needs no copy back

self.onmessage = async (e) => {
  const { id, job, args } = e.data;
  try {
    let result;
    if (job === 'decode') {
      grids = await jobDecodeAsync(args.buffer, args.meta, args.zones);
      // send copies: the worker keeps its own grids for stage 2 (copying ~36 MB is ~10 ms)
      result = grids.map((g) => ({ ...g, data: g.data.slice() }));
    } else if (job === 'prepare') {
      if (!grids) throw new Error('prepare before decode');
      result = jobPrepare(grids, args.masks, { maxSize: args.maxSize, rgtc: args.rgtc });
      grids = null;
    } else if (job === 'landcover') {
      result = await jobLandcover(args.pngs, args.zones);
    } else if (job === 'detail') {
      result = jobDetailTextures(args.size);
    } else if (job === 'bc1') {
      result = await jobCompressImage(args.bytes, args.type);
    } else throw new Error(`unknown job ${job}`);
    self.postMessage({ id, result }, transferables(result));
  } catch (err) {
    self.postMessage({ id, error: String(err?.stack || err) });
  }
};
