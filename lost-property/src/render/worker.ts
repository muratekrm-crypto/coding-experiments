/** Draws plates away from the page. Built as a plain script (docs/engine/tools.md); one plate at a time per worker. */
import './content.ts';
import { buffers, drawPlate, type Drawn, type Job } from './draw.ts';
import { plateDef, runPrepare, type Env } from './registry.ts';

export type ToWorker = { t: 'ping' } | { t: 'init'; env: Env; modules: string[] } | { t: 'draw'; job: Job };
export type FromWorker = { t: 'pong' } | { t: 'ready' } | { t: 'done'; n: number; drawn: Drawn } | { t: 'fail'; n: number; unknown: boolean; error: string };

const self = globalThis as unknown as { onmessage: ((e: MessageEvent<ToWorker>) => void) | null; postMessage(m: FromWorker, transfer?: Transferable[]): void };
const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
let set: Promise<void> = Promise.resolve();

async function init(env: Env, modules: string[]) {
  // A demo or a test keeps its plates in its own script: load that as well. In a closed frame this fails, and the page draws them.
  for (const url of modules) await import(url).catch(() => {});
  await runPrepare(env);
}
self.onmessage = async ({ data: m }) => {
  if (m.t === 'ping') { self.postMessage({ t: 'pong' }); return; }
  if (m.t === 'init') { set = init(m.env, m.modules); await set.catch(e => self.postMessage({ t: 'fail', n: -1, unknown: false, error: text(e) })); self.postMessage({ t: 'ready' }); return; }
  await set.catch(() => {}); const { job } = m, known = !!plateDef(job.id);
  try { const drawn = drawPlate(job); self.postMessage({ t: 'done', n: job.n, drawn }, buffers(drawn)); }
  catch (e) { self.postMessage({ t: 'fail', n: job.n, unknown: !known, error: `${job.id}: ${text(e)}` }); }
};
