// Landmarks (agent E): hand-built San Francisco landmarks with real dimensions, LOD, night lighting,
// deck surfaces / colliders / building exclusions for the world registry, and lane paths for traffic.
// Contract: ARCHITECTURE.md §3, §6, §8. Notes: docs/agents/E.md.
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { fetchJSON, nextFrame } from '../../core/net.js';
import { Ctx } from './lib/ctx.js';
import { buildGoldenGate } from './goldenGate.js';
import { buildBayBridge } from './bayBridge.js';
import { buildSites } from './sites.js';
import { buildSanMateo } from './sanMateo.js';

const LOD_SCALE = { low: 0.55, medium: 0.8, high: 1.0, ultra: 1.4 };

export async function create(engine, { onProgress } = {}) {
  let refs = null;
  try { refs = await fetchJSON('models/landmarks/refs.json'); }
  catch (err) { console.warn('[landmarks] models/landmarks/refs.json unavailable, using built-in fallbacks:', err?.message || err); }
  const ctx = new Ctx(engine, refs);
  const jobs = [
    ['Golden Gate Bridge', buildGoldenGate],
    ['Bay Bridge', buildBayBridge],
    ['Sites', buildSites],
    ['San Mateo Bridge', buildSanMateo],
  ];
  const built = {};
  for (let i = 0; i < jobs.length; i++) {
    const [name, fn] = jobs[i];
    const t0 = performance.now();
    try { built[name] = fn(ctx) || true; }
    catch (err) { console.warn(`[landmarks] ${name} failed to build:`, err?.stack || err); }
    ctx.info.push({ name, ms: Math.round(performance.now() - t0) });
    onProgress?.((i + 1) / (jobs.length + 1), name);
    await nextFrame();
  }
  if (ctx.lights.count) ctx.root.add(ctx.lights.build());
  ctx.root.updateMatrixWorld(true);
  const applyQuality = () => ctx.lod.setScale(LOD_SCALE[engine.settings.get('quality')] ?? 1);
  applyQuality();
  const offSettings = engine.events.on?.('settings', ({ key }) => { if (key === 'quality') applyQuality(); });
  onProgress?.(1, 'landmarks');

  return {
    name: 'landmarks',
    order: ORDER.WORLD,
    root: ctx.root,
    ctx,
    built,
    update() { ctx.lod.update(engine.camera.position); },
    /** Lane centrelines for traffic (agent I): [{ name, dir, heading, speed (m/s), lanes: [[[x,y,z], ...], ...] }] */
    getLanePaths() { return ctx.lanes; },
    /** Debug: stats for docs/tests. */
    getStats() { return { ...ctx.stats, lights: ctx.lights.count, surfaces: ctx.surfaceCount, exclusions: ctx.exclusions.length, build: ctx.info }; },
    dispose() {
      if (typeof offSettings === 'function') offSettings();
      ctx.root.traverse((o) => { o.geometry?.dispose?.(); });
      engine.scene.remove(ctx.root);
    },
  };
}
void THREE;
