// Runs the decoding jobs off the main thread.
import { jobs } from './jobs.js';

self.onmessage = async e => {
  const { id, job, args } = e.data;
  try { const [r, t] = await jobs[job](args); delete r.transfer; self.postMessage({ id, r }, t); }
  catch (err) { self.postMessage({ id, err: String(err?.message || err) }); }
};
