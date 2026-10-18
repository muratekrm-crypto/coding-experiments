// Mission runtime: builds a course for the current aircraft, respawns the player at the mission
// start, renders the rings, detects ring passes / touchdown, runs the timer and produces results.
// Best scores are kept per mission + aircraft in localStorage (best effort).
import { MISSIONS, getMission, ringCrossing, parTime, scoreRings, scoreLanding, landingMetrics, missionSpeed, FALLBACK_28L } from './missions.js';
import { createRings3D } from './rings3d.js';
import { loadJSON, saveJSON } from './storage.js';
import { KT, FPM, NM } from '../core/geo.js';
import { runwayFrame } from './approach.js';

const BEST_KEY = 'sf-flight-sim:missions:v1';
const RING_TOLERANCE = 3; // m beyond the ring radius still counts (CG inside the tube)
const FAR_PLANE = 1200; // plane crossings farther than this from the ring centre are ignored

/** Best scores { "<mission>:<aircraft>": {score, stars, time} }. */
export function loadBest() {
  const v = loadJSON(BEST_KEY, {});
  return v && typeof v === 'object' ? v : {};
}

export function createMissionRunner(ui) {
  const { ctx } = ui;
  let rings3d = null;
  let def = null;
  let course = null;
  let phase = 'idle'; // idle | running | rollout | done
  let time = 0;
  let idx = 0;
  let states = [];
  let hits = 0;
  const prev = { x: 0, y: 0, z: 0 };
  // mission HUD record (reused every frame) + what its label was built for
  // label: 'Halka 3/5' / '28L pistine in'; short: '3/5' / '28L' (phones, when the label does not fit)
  const hudOut = { name: null, icon: null, label: '', short: '', time: 0, par: 0, timeLimit: 0, target: null, dist: null };
  const hudTarget = { x: 0, y: 0, z: 0, radius: 30, heading: 0, kind: 'ring' };
  const hudLbl = { idx: -1, total: -1, lang: '', def: null };
  let havePrev = false;
  let touchdown = null;
  let tdTime = 0;
  let airborneAfterTd = 0;
  let pendingRestart = false;
  let best = loadBest();

  const cfg = () => ctx.aircraft?.config ?? null;

  function ensureRings() {
    if (!rings3d && ctx.scene) rings3d = createRings3D(ctx.scene);
    return rings3d;
  }

  function buildEnv() {
    return {
      world: ctx.world,
      landmarks: ctx.landmarks,
      refData: ui.refData,
      config: cfg(),
      runway: (id, ap) => ui.findRunway(id, ap),
    };
  }

  function bestKey(id, ac) {
    return `${id}:${ac ?? ctx.aircraft?.id ?? ctx.settings.aircraftId}`;
  }

  function start(id) {
    const d = getMission(id);
    if (!d || !ctx.aircraft?.sim) return false;
    let built;
    try {
      built = d.build(buildEnv());
    } catch (err) {
      console.error('[ui] mission build failed', err);
      return false;
    }
    def = d;
    course = built;
    const speed = missionSpeed(cfg());
    course.par = course.rings.length ? parTime(course.spawn, course.rings, speed) : null;
    course.timeLimit = course.rings.length ? Math.max(course.par * 3, course.par + 120) : 600;
    phase = 'running';
    time = 0;
    idx = 0;
    hits = 0;
    havePrev = false;
    touchdown = null;
    tdTime = 0;
    airborneAfterTd = 0;
    pendingRestart = false;
    api.lastFailed = null;
    states = course.rings.map((_, i) => (i === 0 ? 'next' : 'todo'));
    ui.respawnAt(course.spawn);
    const r3 = ensureRings();
    if (course.rings.length) r3?.set(course.rings, states);
    else r3?.clear();
    ctx.bus.emit('mission:start', { id, name: d.name, rings: course.rings.length });
    // keyed: a restart replaces the previous mission's toast instead of stacking another one
    ui.dismissToast?.('ring');
    ui.toast(course.landing ? ui.t('mission.land') : ui.t('mission.go', { name: ui.loc(d.name) }), { kind: 'accent', duration: 4, key: 'mission' });
    return true;
  }

  function abort() {
    if (def) {
      ctx.bus.emit('mission:abort', { id: def.id });
      // the aborted mission's start / touchdown / ring toasts go with it
      ui.dismissToast?.('mission');
      ui.dismissToast?.('ring');
    }
    phase = 'idle';
    def = null;
    course = null;
    rings3d?.clear();
  }

  function nextMissionId(id) {
    const i = MISSIONS.findIndex((m) => m.id === id);
    return i >= 0 && i + 1 < MISSIONS.length ? MISSIONS[i + 1].id : null;
  }

  function finish(res) {
    phase = 'done';
    const key = bestKey(def.id);
    const prevBest = best[key] ?? null;
    let newBest = false;
    if (res.success && (!prevBest || res.score > prevBest.score)) {
      best = { ...best, [key]: { score: res.score, stars: res.stars, time: Math.round(time * 10) / 10 } };
      saveJSON(BEST_KEY, best);
      newBest = true;
    }
    const out = { id: def.id, name: def.name, nextId: nextMissionId(def.id), best: prevBest, newBest, ...res };
    ctx.audio?.play?.(res.success ? 'missionComplete' : 'missionFail');
    // every failed mission (timeout, too far, no rings, off the runway, crash) is a 'mission:fail'
    // {id, reason, …}; only a success is a 'mission:complete'
    if (res.success) ctx.bus.emit('mission:complete', out);
    else ctx.bus.emit('mission:fail', { ...out, reason: res.failReason ?? 'failed' });
    api.lastResult = out;
    ui.showResults(out);
  }

  function finishRings() {
    const total = course.rings.length;
    const { score, stars } = scoreRings({ hit: hits, total, time, par: course.par });
    finish({ kind: 'rings', success: stars > 0, stars, score, hit: hits, total, time, par: course.par, failReason: stars > 0 ? null : 'results.noRings' });
  }

  function finishLanding() {
    const rwy = course.landing.runway;
    const c = cfg();
    const m = touchdown;
    const r = scoreLanding({ fpm: m.fpm, centrelineM: m.centrelineM, aimErrorM: m.aimErrorM, iasKt: m.iasKt, vrefKt: m.vrefKt, onRunway: m.onRunway });
    finish({
      kind: 'landing',
      success: r.stars > 0,
      stars: r.stars,
      score: r.score,
      parts: r.parts,
      metrics: m,
      runway: rwy.id,
      time,
      failReason: m.onRunway ? null : 'results.offRunway',
      vref: c?.vSpeeds?.vref,
    });
  }

  function fail(reasonKey) {
    if (!def) return;
    const kind = course?.landing ? 'landing' : 'rings';
    finish({ kind, success: false, stars: 0, score: 0, hit: hits, total: course?.rings.length ?? 0, time, par: course?.par, failReason: reasonKey });
  }

  function updateRings(p) {
    const list = course.rings;
    if (!havePrev || idx >= list.length) return;
    // a teleport (respawn, replay hand-back) is not a flight through anything
    if (Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) > 150) return;
    const r = list[idx];
    const c = ringCrossing(r, prev, p, RING_TOLERANCE);
    if (!c) return;
    if (c.hit) {
      hits++;
      states[idx] = 'hit';
      ctx.audio?.play?.('ring');
      ui.toast(ui.t('mission.ringHit', { n: idx + 1 }), { kind: 'good', duration: 1.3, key: 'ring' });
      ctx.bus.emit('mission:ring', { index: idx, hit: true });
    } else if (c.radial <= FAR_PLANE) {
      states[idx] = 'miss';
      ui.toast(ui.t('mission.ringMiss', { n: idx + 1 }), { kind: 'bad', duration: 2, key: 'ring' });
      ctx.bus.emit('mission:ring', { index: idx, hit: false });
    } else {
      return; // crossed the plane far away from the ring: not an attempt
    }
    idx++;
    if (idx < list.length) states[idx] = 'next';
    rings3d?.setStates(states);
    if (idx >= list.length) finishRings();
  }

  function updateLanding(dt, s) {
    if (phase === 'rollout') {
      tdTime += dt;
      if (!s.onGround) {
        airborneAfterTd += dt;
        // a go-around: forget the touchdown and keep flying the approach
        if (airborneAfterTd > 4 && (s.altitudeAGL ?? 0) > 15) {
          touchdown = null;
          phase = 'running';
          ui.toast(ui.t('mission.goAround'), { kind: 'warn', key: 'mission' });
        }
      } else airborneAfterTd = 0;
      if (phase === 'rollout' && ((s.onGround && (s.groundSpeed ?? 0) < 3) || tdTime > 35)) finishLanding();
    }
  }

  /** aircraft:touchdown handler */
  function onTouchdown(e) {
    if (phase !== 'running' || !course?.landing) return;
    const s = ctx.aircraft?.state;
    if (!s) return;
    const rwy = course.landing.runway;
    const lm = landingMetrics(rwy, s.position.x, s.position.z);
    const vs = e?.verticalSpeed ?? s.verticalSpeed ?? 0;
    touchdown = {
      fpm: Math.max(0, -vs / FPM),
      centrelineM: lm.centrelineM,
      aimErrorM: lm.aimErrorM,
      past: lm.past,
      onRunway: lm.onRunway,
      iasKt: (s.ias ?? 0) / KT,
      vrefKt: cfg()?.vSpeeds?.vref ?? 65,
    };
    phase = 'rollout';
    tdTime = 0;
    airborneAfterTd = 0;
    ui.toast(ui.t('mission.touchdown'), { kind: 'accent', duration: 3, key: 'mission' });
  }

  const api = {
    lastResult: null,
    lastFailed: null,
    get active() {
      return phase === 'running' || phase === 'rollout';
    },
    get phase() {
      return phase;
    },
    get def() {
      return def;
    },
    get course() {
      return course;
    },
    list() {
      return MISSIONS;
    },
    best(id, ac) {
      return best[bestKey(id, ac)] ?? null;
    },
    start,
    abort,
    restart(id) {
      const mid = id ?? def?.id ?? api.lastFailed;
      if (mid) return start(mid);
      return false;
    },
    /** Backspace (sim:reset) during a mission: main.js respawns first, we re-apply the mission spawn next frame. */
    requestRestart() {
      if (def) pendingRestart = true;
    },
    onTouchdown,
    /** aircraft:changed (respawn / aircraft swap): the next frame starts a fresh path segment. */
    onAircraftChanged() {
      havePrev = false;
    },
    onCrash() {
      if (!api.active) return;
      api.lastFailed = def.id;
      phase = 'done';
      ctx.bus.emit('mission:fail', { id: def.id, reason: 'crash' });
      ctx.audio?.play?.('missionFail');
    },
    /** For the map: rings + states. */
    mapCourse() {
      if (!course || !course.rings.length || phase === 'idle') return null;
      return { rings: course.rings, states };
    },
    /** Mission HUD data, or null. */
    /** Mission HUD info (one reused object; the label string only changes with the progress). */
    hud() {
      if (!api.active || !def) return null;
      const s = ctx.aircraft?.state;
      const p = s?.position;
      const out = hudOut;
      let target = null;
      if (course.landing) {
        const rwy = course.landing.runway;
        const f = runwayFrame(rwy);
        // aiming point (1000 ft past the threshold)
        target = hudTarget;
        target.x = rwy.threshold.x + f.ux * 305;
        target.y = (rwy.elevation ?? 4) + 1;
        target.z = rwy.threshold.z + f.uz * 305;
        target.radius = 30;
        target.kind = 'land';
        if (hudLbl.def !== def || hudLbl.lang !== ui.lang() || hudLbl.idx !== -2) {
          hudLbl.def = def;
          hudLbl.lang = ui.lang();
          hudLbl.idx = -2;
          out.label = ui.t('mhud.land', { rwy: rwy.id });
          out.short = rwy.id;
        }
      } else {
        const r = course.rings[idx];
        if (r) {
          target = hudTarget;
          target.x = r.x;
          target.y = r.y;
          target.z = r.z;
          target.radius = r.radius;
          target.heading = r.heading;
          target.kind = idx === course.rings.length - 1 ? 'finish' : 'ring';
        }
        if (hudLbl.def !== def || hudLbl.lang !== ui.lang() || hudLbl.idx !== idx || hudLbl.total !== course.rings.length) {
          hudLbl.def = def;
          hudLbl.lang = ui.lang();
          hudLbl.idx = idx;
          hudLbl.total = course.rings.length;
          out.label = ui.t('mhud.ring', { n: Math.min(idx + 1, course.rings.length), total: course.rings.length });
          out.short = `${Math.min(idx + 1, course.rings.length)}/${course.rings.length}`;
        }
      }
      out.name = def.name;
      out.icon = def.icon;
      out.time = time;
      out.par = course.par;
      out.timeLimit = course.timeLimit;
      out.target = target;
      out.dist = target && p ? Math.hypot(target.x - p.x, target.y - p.y, target.z - p.z) : null;
      return out;
    },
    update(dt) {
      rings3d?.update(dt);
      if (pendingRestart && def) {
        pendingRestart = false;
        start(def.id);
        return;
      }
      if (!api.active || !(dt > 0)) return;
      const s = ctx.aircraft?.state;
      if (!s?.position || s.crashed) return;
      time += dt;
      const p = s.position;
      if (course.rings.length) updateRings(p);
      else updateLanding(dt, s);
      prev.x = p.x;
      prev.y = p.y;
      prev.z = p.z;
      havePrev = true;
      if (api.active && time > course.timeLimit) fail('results.timeout');
      // landing missions: flew away from the airport
      if (api.active && course.landing && phase === 'running') {
        const t = course.landing.runway.threshold;
        if (Math.hypot(p.x - t.x, p.z - t.z) > 22 * NM) fail('results.tooFar');
      }
    },
    dispose() {
      rings3d?.dispose();
      rings3d = null;
    },
    stats: () => rings3d?.stats() ?? { rings: 0, drawCalls: 0 },
  };
  return api;
}

export { FALLBACK_28L };
