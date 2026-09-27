// Living world: road vehicle traffic, SF Bay boats and AI air traffic at SFO.
// Agent I. See docs/agents/I.md for the full write-up.
//
// This module only orchestrates the three independent subsystems (each robust on its own:
// they warn once and no-op if their baked data is missing) and forwards engine events.

import { ORDER } from '../../core/engine.js';
import { createRoadTraffic } from './roadTraffic.js';
import { createBoats } from './boats.js';
import { createAirTraffic } from './airTraffic.js';

export async function create(engine, { onProgress } = {}) {
  const subs = [];
  const errCounts = new Map();
  function safe(label, fn) {
    try { return fn(); } catch (err) {
      const n = (errCounts.get(label) || 0) + 1;
      errCounts.set(label, n);
      if (n <= 3) console.error(`[traffic] ${label} failed`, err);
      return undefined;
    }
  }

  const builders = [['roads', createRoadTraffic], ['boats', createBoats], ['air', createAirTraffic]];
  for (const [label, factory] of builders) {
    const sub = safe(`${label}.create`, () => factory(engine));
    if (sub) subs.push({ label, sub });
  }
  onProgress?.(1);

  if (!subs.length) {
    console.warn('[traffic] no subsystem could initialise (missing baked data?)');
    return { name: 'traffic', order: ORDER.TRAFFIC };
  }

  const offSpawn = engine.events.on('spawn', (e) => {
    for (const { label, sub } of subs) if (sub.onSpawn) safe(`${label}.onSpawn`, () => sub.onSpawn(e));
  });
  const offSettings = engine.events.on('settings', (e) => {
    for (const { label, sub } of subs) if (sub.onSettings) safe(`${label}.onSettings`, () => sub.onSettings(e));
  });

  return {
    name: 'traffic',
    order: ORDER.TRAFFIC,
    subs, // debug: [{label:'roads'|'boats'|'air', sub}], each sub may expose debugBoats/debugActive
    update(dt) {
      const camPos = engine.camera.position;
      for (const { label, sub } of subs) safe(`${label}.update`, () => sub.update(dt, camPos));
    },
    dispose() {
      offSpawn(); offSettings();
      for (const { label, sub } of subs) if (sub.dispose) safe(`${label}.dispose`, () => sub.dispose());
    },
  };
}
