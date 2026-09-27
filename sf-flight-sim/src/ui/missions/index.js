// Mission runner: starts a mission (picks the spawn, builds + validates the course, places the
// aircraft), detects ring passes / touchdowns, times the run, scores it and keeps best results in
// localStorage. UI side effects go through `deps` so the runner stays testable.
//
// Bus events: mission:start {id} · mission:ring {id, index, total, missed} · mission:complete {id, result}
//             mission:fail {id, reason} · mission:end {id}
import { MISSIONS, getMission } from './defs.js';
import { createRingMeshes } from './rings.js';
import { ringCrossing, scoreRings, scoreLanding, isBetter } from './scoring.js';
import { runwayPosition, runwayGeometry } from '../hud/ils.js';
import { MS_TO_KT, MS_TO_FPM } from '../units.js';

const STORE_KEY = 'sf-flight-sim:missions:v1';

function loadBest() {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(best));
  } catch {
    /* storage unavailable: records just won't persist */
  }
}

/**
 * @param {object} ctx
 * @param {{ info():object, runways():object[], spawns():object[], toast(o:object):void,
 *   results(o:object):void }} deps
 */
export function createMissionRunner(ctx, deps) {
  const rings3d = createRingMeshes(ctx);
  let best = loadBest();
  let pendingId = null;
  let active = null;
  let teleporting = false;
  const prev = { x: 0, y: 0, z: 0 };
  let hasPrev = false;

  const emit = (type, payload) => ctx.bus.emit(type, payload);

  function spawnFor(def) {
    const spawns = deps.spawns() ?? [];
    for (const id of def.spawnIds ?? []) if (spawns.some((s) => s.id === id)) return id;
    return null;
  }

  /** Requests a mission: respawns the aircraft; the course is built on 'aircraft:changed'. */
  function start(id) {
    const def = getMission(id);
    if (!def) return false;
    pendingId = id;
    const spawnId = spawnFor(def) ?? ctx.settings.spawnId;
    if (ctx.settings.spawnId !== spawnId) ctx.settings.set('spawnId', spawnId);
    else emit('sim:reset');
    // no main.js listening (sandbox) -> begin directly
    if (pendingId) begin();
    return true;
  }

  /** Builds the course for the pending/active mission and places the aircraft. */
  function begin() {
    const id = pendingId ?? active?.id;
    pendingId = null;
    const def = getMission(id);
    if (!def || !ctx.aircraft) return;
    let built;
    try {
      built = def.build({ ctx, info: deps.info(), runways: deps.runways(), world: ctx.world });
    } catch (err) {
      console.error('[ui] mission build failed', err);
      return;
    }
    const usedSpawn = def.kind === 'landing' && spawnFor(def) === ctx.settings.spawnId;
    active = {
      id,
      def,
      kind: def.kind,
      rings: built.rings,
      parS: built.parS ?? 60,
      runway: built.runway ?? null,
      index: 0,
      missed: 0,
      time: 0,
      done: false,
      touchdown: null,
      tdTime: 0,
    };
    hasPrev = false;
    rings3d.set(active.rings);
    if (built.start && !usedSpawn) teleport(built.start);
    emit('mission:start', { id });
    deps.toast?.({ kind: 'missionStart', def });
  }

  function teleport(spawn) {
    const a = ctx.aircraft;
    if (!a?.sim?.reset) return;
    a.sim.reset(spawn);
    ctx.input?.reset?.(a.state);
    teleporting = true;
    try {
      // same event main.js emits on every respawn: camera, visuals and audio re-sync to the new spot
      emit('aircraft:changed', a);
    } finally {
      teleporting = false;
    }
  }

  function stop() {
    if (!active && !pendingId) return;
    const id = active?.id ?? pendingId;
    active = null;
    pendingId = null;
    rings3d.clear();
    emit('mission:end', { id });
  }

  function finish(success, result, reason) {
    if (!active || active.done) return;
    active.done = true;
    const id = active.id;
    const prevBest = best[id] ?? null;
    let newBest = false;
    if (success && isBetter(result, prevBest)) {
      best = { ...best, [id]: { ...result, date: Date.now() } };
      saveBest(best);
      newBest = !!prevBest || true;
    }
    if (success) emit('mission:complete', { id, result });
    else emit('mission:fail', { id, reason });
    deps.results?.({ def: active.def, success, result, reason, prevBest, newBest: success && newBest });
  }

  function onAircraftChanged() {
    if (teleporting) return;
    if (pendingId || active) begin();
  }

  function onTouchdown(ev) {
    if (!active || active.kind !== 'landing' || active.done || active.touchdown) return;
    const s = ctx.aircraft?.state;
    if (!s) return;
    const rwy = active.runway;
    const pos = runwayPosition(rwy, s.position.x, s.position.z);
    const info = deps.info();
    const td = {
      sinkFpm: Math.abs((ev?.verticalSpeed ?? s.verticalSpeed ?? 0) * MS_TO_FPM),
      lateralM: pos.lateralM,
      fromAimM: pos.fromAimM,
      speedKt: (s.ias ?? s.airspeed ?? 0) * MS_TO_KT,
      vrefKt: info?.vSpeeds?.vref ?? 65,
      widthM: rwy.widthM ?? 45,
    };
    active.touchdown = td;
    active.tdTime = active.time;
    if (!pos.onRunway) {
      const other = (deps.runways() ?? []).find((r) => r !== rwy && r.threshold && runwayPosition(r, s.position.x, s.position.z).onRunway);
      finish(false, null, other ? { key: 'fail.wrongRunway', params: { rwy: other.id } } : { key: 'fail.offRunway' });
    }
  }

  function onCrash() {
    if (!active || active.done) return;
    active.done = true;
    emit('mission:fail', { id: active.id, reason: { key: 'fail.crash' } });
  }

  function update(dt) {
    rings3d.update(dt);
    if (!active || active.done || !(dt > 0)) return;
    const s = ctx.aircraft?.state;
    if (!s || s.crashed) return;
    active.time += dt;
    const p = s.position;
    if (active.kind === 'rings') {
      if (hasPrev) checkRings(p);
      if (active.index >= active.rings.length) {
        const sc = scoreRings({ timeS: active.time, parS: active.parS, missed: active.missed });
        finish(true, { ...sc, timeS: active.time, missed: active.missed, rings: active.rings.length, parS: active.parS });
      }
    } else if (active.kind === 'landing' && active.touchdown) {
      const slow = (s.groundSpeed ?? 0) * MS_TO_KT < 30;
      if (slow || active.time - active.tdTime > 7) {
        const sc = scoreLanding(active.touchdown);
        finish(true, { ...sc, ...active.touchdown, timeS: active.tdTime });
      }
    }
    prev.x = p.x;
    prev.y = p.y;
    prev.z = p.z;
    hasPrev = true;
  }

  function checkRings(p) {
    const a = active;
    for (let k = 0; k < 2; k++) {
      const i = a.index + k;
      const r = a.rings[i];
      if (!r) break;
      const c = ringCrossing(prev, p, r);
      if (!c) continue;
      if (c.dist <= r.radius * 1.08) {
        // flying through the ring after the current one counts the skipped one as missed
        if (k === 1) a.missed++;
        a.index = i + 1;
        rings3d.setCurrent(a.index);
        emit('mission:ring', { id: a.id, index: a.index, total: a.rings.length, missed: a.missed });
        if (a.index < a.rings.length) deps.toast?.({ kind: k === 1 ? 'ringMissed' : 'ring', index: a.index, total: a.rings.length });
        return;
      }
      if (k === 0 && c.dist <= r.radius * 4) {
        a.missed++;
        a.index = i + 1;
        rings3d.setCurrent(a.index);
        emit('mission:ring', { id: a.id, index: a.index, total: a.rings.length, missed: a.missed });
        deps.toast?.({ kind: 'ringMissed', index: a.index, total: a.rings.length });
        return;
      }
    }
  }

  /** World position the HUD should point at (next ring / aiming point), or null. */
  function target(out = {}) {
    if (!active || active.done) return null;
    if (active.kind === 'rings') {
      const r = active.rings[active.index];
      if (!r) return null;
      out.x = r.x;
      out.y = r.y;
      out.z = r.z;
      out.kind = 'ring';
      return out;
    }
    if (active.kind === 'landing' && !active.touchdown) {
      const g = runwayGeometry(active.runway);
      out.x = g.gsX;
      out.y = g.elevation;
      out.z = g.gsZ;
      out.kind = 'runway';
      return out;
    }
    return null;
  }

  return {
    list: MISSIONS,
    start,
    stop,
    restart: begin,
    update,
    target,
    onAircraftChanged,
    onTouchdown,
    onCrash,
    get active() {
      return active;
    },
    get pending() {
      return pendingId;
    },
    best: (id) => best[id] ?? null,
    rings: rings3d,
  };
}
