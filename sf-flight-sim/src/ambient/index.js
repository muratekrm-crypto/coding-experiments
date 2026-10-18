// Ambient life system (owner: ambient). Makes the Bay feel alive, cheaply and deterministically:
//   • AI aircraft — SFO 28L/28R ILS arrivals, 01L/01R (+ some 28) departures, OAK 30 arrivals,
//     GA Cessnas and a tour helicopter (kinematic templates, flightpaths.js / airTraffic.js),
//     never spawned onto the player's runway (parallel swap, departure hold, go-around)
//   • boats — ferries on the real routes, tour boats, container ships to the Port of Oakland,
//     ships at anchor, tugs, sailboats (tracks planned offline on the real water mask:
//     src/ambient/tools/planRoutes.mjs → data/routes.json), foam wakes, nav lights
//   • road traffic — GPU-animated cars/trucks on freeways, trunk/primary roads and the landmark
//     bridges (2 draw calls), head/tail lights at night, density by time of day
//   • gull flocks along the shore
// Everything is a function of (seed, ambient clock) so captures/tests are reproducible.
// Honours settings.traffic (off → nothing drawn, empty lists). Budget ≤ 40 draw calls.
//
// ctx.ambient = { aircraft: [{x,y,z,heading,type,callsign,airline,phase,runway,speed,alt,vs,onGround}],
//                 boats: [{x,y,z,heading,type,model,name,speed,length}], stats(), clock, setClock(T), … }
// Per-frame work is allocation-free: inputs reach the subsystems through one shared `frame` object
// (floats passed as arguments to functions that are not inlined get boxed into heap numbers).
import * as THREE from 'three';
import { getAmbientRunways } from './airfield.js';
import { createAirTraffic, AIRLINES, LOOPS, TRAFFIC_RADIUS } from './airTraffic.js';
import { PHASES, createSample } from './flightpaths.js';
import { createBodyMaterial } from './materials.js';
import { LightBatch } from './lights.js';
import { createAircraftView } from './aircraftView.js';
import { createBoats } from './boats.js';
import { createRoadTraffic } from './roadTraffic.js';
import { createBirds } from './birds.js';

export const SEED = 20260927;
const T0 = 3600; // ambient clock at start: streams are mid-flow, the sky is already busy

/** Fallback night factor from the clock (late September, PDT) when env is missing. */
export function nightFromClock(h) {
  const d = Math.abs(((h - 13.1 + 36) % 24) - 12);
  return Math.min(1, Math.max(0, (d - 5.4) / 1.3));
}

/** Diurnal activity 0..1 (airport movements, road traffic). */
export function activityAt(h) {
  const x = ((h % 24) + 24) % 24;
  // night trough 1–5 h, morning peak 8 h, midday plateau, evening peak 17.5 h
  const g = (c, w) => Math.exp(-(((x - c) / w) ** 2));
  return Math.min(1, 0.12 + 0.55 * g(8, 1.6) + 0.5 * g(13, 3.5) + 0.62 * g(17.6, 1.8) + 0.25 * g(21, 2) + 0.25 * g(-3, 2) + 0.25 * g(27, 2));
}

export async function init(ctx) {
  const t0 = performance.now();
  const { settings } = ctx;
  const emit = (label, f) => ctx.bus.emit('loading:progress', { label, fraction: f });
  emit('Ambient traffic…', 0);

  const root = new THREE.Group();
  root.name = 'ambient';
  ctx.scene.add(root);

  const groundTmp = { height: 0, type: 'ground', friction: 0.8 };
  const runways = getAmbientRunways(ctx);
  const groundY = (x, z) => {
    const w = ctx.world;
    if (!w || (!w.terrain && !w.surfaces.length)) return 4;
    w.groundAt(x, z, groundTmp);
    return groundTmp.height;
  };
  const tAir = performance.now();
  const air = createAirTraffic({ runways, seed: SEED, groundY });

  const bodyMat = createBodyMaterial();
  // The night uniform, captured once: the per-frame code never reads through three.js objects
  // (bodyMat is a MeshStandardMaterial: when another system's material of that class generalizes a
  // field, its hidden class is deprecated, and V8's mid tier (Maglev) then found no usable feedback
  // for `bodyMat.userData` — it deoptimized the ambient update on every compile, which ran
  // unoptimized for good: ~75 B of boxed floats per frame in the real app).
  const uNightU = bodyMat.userData.uniforms.uNight;
  const lights = new LightBatch(ctx, 1100);
  const av = createAircraftView(ctx, bodyMat, lights);
  root.add(av.group);
  root.add(lights.points);
  const timings = { air: Math.round(performance.now() - tAir), init: 0 };
  emit('Ambient traffic…', 0.2);

  let boats = null;
  let roads = null;
  let birds = null;
  let tb = performance.now();
  try {
    boats = createBoats(ctx, { bodyMaterial: bodyMat, lights, seed: SEED });
    root.add(boats.group);
  } catch (err) {
    console.error('[ambient] boats failed', err);
  }
  timings.boats = Math.round(performance.now() - tb);
  tb = performance.now();
  emit('Ambient traffic…', 0.4);
  try {
    roads = await createRoadTraffic(ctx, { seed: SEED });
    if (roads) root.add(roads.group);
  } catch (err) {
    console.error('[ambient] road traffic failed', err);
  }
  timings.roads = Math.round(performance.now() - tb);
  emit('Ambient traffic…', 0.85);
  try {
    birds = createBirds(ctx, { seed: SEED });
    root.add(birds.group);
  } catch (err) {
    console.error('[ambient] birds failed', err);
  }

  // ------------------------------------------------------------------ exported state
  const airPool = [];
  const aircraftList = [];
  const boatList = [];
  /** Player state for the controller's protection logic (written every frame, handed over every 0.25 s). */
  // (unique leading "brand" keys on every object written per frame: private hidden classes, so no
  // other system's same-named fields can turn these float fields into boxed ones — boatTraffic.js)
  // (the controller estimates the player's acceleration and turn rate itself, from vx/vz every frame)
  const player = { ambPlayer: 1, x: 0.5, y: 0.5, z: 0.5, vx: 0.5, vy: 0.5, vz: 0.5, agl: 0.5, heading: 0.5, radius: 20.5 };
  /** Shared per-frame inputs of every subsystem (written here, read there: no boxed float args). */
  // (rdt: REAL seconds since the last frame — also while paused, when dt is 0: presentation fades)
  const frame = { ambFrame: 1, T: T0 + 0.5, dt: 0.5, rdt: 0.5, night: 0.5, activity: 0.5, windFrom: 280.5, hour: 12.5, clockNight: 0.5, uNight: -1.5 };
  frame.T = T0;
  const prot = { ambProt: 1, timer: 0.5 }; // protection refresh countdown (object field: no boxed float)
  let purgePending = true; // the player has just spawned
  let enabled = settings.traffic !== false;
  const perf = { ambPerf: 1, updateMs: 0.5 };
  let frameNo = 0;
  let lastHour = NaN;
  const pose = createSample(); // template sample + alpha/seed for the aircraft view (one shape: see createSample)

  function entry(i) {
    while (airPool.length <= i) {
      airPool.push({ ambAircraft: 1, x: 0.5, y: 0.5, z: 0.5, heading: 0.5, type: '', callsign: '', airline: '', phase: '', runway: '', speed: 0.5, alt: 0.5, vs: 0.5, onGround: false, alpha: 1.5, solid: true, label: '' });
    }
    return airPool[i];
  }

  /**
   * Copies the flight state into `player` — every frame, so this small function is hot and gets
   * optimized (a rarely called one stays in the baseline tier, where float math allocates). On
   * protection ticks (`tick`, every 0.25 s) it also hands it to the controller (runway flags and
   * the motion estimate of its conflict guard).
   */
  function updatePlayer(tick) {
    const st = ctx.aircraft?.state;
    if (!st?.position) {
      if (tick) air.setPlayer(null);
      return;
    }
    const v = st.velocity;
    const vx = v ? v.x : 0;
    const vz = v ? v.z : 0;
    player.x = st.position.x;
    player.y = st.position.y;
    player.z = st.position.z;
    player.vx = vx;
    player.vy = v ? v.y : 0;
    player.vz = vz;
    // (finite checks as `x - x === 0`: Number.isFinite(x) is a builtin call that boxes x in V8's mid tier)
    const hd = st.heading;
    player.heading = hd - hd === 0 ? hd : 0;
    // gear height above the ground (the controller treats < 3 m as "on the ground")
    const agl = st.altitudeAGL;
    player.agl = agl - agl === 0 ? agl : player.y - groundY(player.x, player.z) - (ctx.aircraft?.config?.gearHeight ?? 0);
    if (!tick) return;
    const cfg = ctx.aircraft?.config;
    const info = ctx.aircraftVisual ? ctx.aircraftVisual.info : null;
    const vr = info ? info.radius : 0;
    player.radius = vr > 0 ? vr : cfg && cfg.wingspan > 0 ? cfg.wingspan / 2 + 2 : 18;
    air.setPlayer(player);
  }

  function setEnabled(v) {
    if (v && !enabled) {
      // back on after a pause in which every movement froze while the player went on (e.g. taxied
      // onto a frozen departure's line-up point): the first update re-evaluates the protection and
      // purges what now conflicts BEFORE anything is published as solid again (physics runs first)
      prot.timer = 0;
      purgePending = true;
    }
    enabled = v;
    root.visible = v;
    if (!v) {
      aircraftList.length = 0;
      boatList.length = 0;
    }
  }
  setEnabled(enabled);
  /** Wind direction for the sailboats: read when the setting changes (a per-frame `?.`/`??` read of
   * a fractional value would box it into a fresh heap number every frame). */
  const readWind = () => {
    const fd = settings.wind?.fromDeg;
    frame.windFrom = Number.isFinite(fd) ? fd : 280;
  };
  readWind();
  const offSettings = ctx.bus.on('settings:changed', ({ key, value }) => {
    if (key === 'traffic') setEnabled(value !== false);
    if (key === 'wind') readWind();
  });
  // a new player aircraft/spawn: re-evaluate the protection now and clear the new runway / spawn point
  const offChanged = ctx.bus.on('aircraft:changed', () => {
    prot.timer = 0;
    purgePending = true;
  });

  // obstacles: AI aircraft (spheres) and large hulls (oriented boxes) are solid; aircraft being
  // retired (conflict guard / respawn purge) are not
  const hit = { name: 'traffic', label: '' };
  const offObstacle = ctx.world?.addObstacle?.({
    name: 'ambient-traffic',
    test(x, y, z, r) {
      if (!enabled) return null;
      for (let i = 0; i < aircraftList.length; i++) {
        const a = aircraftList[i];
        if (!a.solid) continue;
        const small = a.type === 'ga' || a.type === 'heli';
        const rr = (a.type === 'heavy' ? 26 : small ? 5 : 16) + r;
        const dx = x - a.x;
        const dy = y - (a.y + (small ? 1.5 : 3.5));
        const dz = z - a.z;
        if (dx * dx + dy * dy + dz * dz < rr * rr) {
          hit.label = a.label;
          return hit;
        }
      }
      return null;
    },
  });
  const offBoatObstacle = boats ? ctx.world?.addObstacle?.({ name: 'ambient-boats', test: (x, y, z, r) => (enabled ? boats.obstacle.test(x, y, z, r) : null) }) : null;

  function updateAir() {
    prot.timer -= frame.dt;
    const protect = prot.timer <= 0 || purgePending;
    if (protect) prot.timer = 0.25;
    updatePlayer(protect);
    air.clock.T = frame.T;
    air.step();
    if (protect) {
      if (purgePending) {
        purgePending = false;
        air.purge();
      }
      air.guard();
    }
    av.begin(frame);
    let n = 0;
    const slots = air.slots;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      air.sample(s, pose);
      pose.alpha = s.alpha;
      pose.seed = (s.k * 0.6180339) % 1;
      av.add(s.type, pose, s.livery);
      const e = entry(n++);
      e.x = pose.x;
      e.y = pose.y;
      e.z = pose.z;
      e.heading = pose.hdg;
      e.type = s.type;
      e.callsign = s.callsign;
      e.label = s.label;
      e.airline = s.airline.name;
      e.phase = s.holding ? 'hold' : PHASES[pose.phase] ?? '';
      e.runway = s.runway;
      e.speed = pose.speed;
      e.alt = pose.y;
      e.vs = pose.vs;
      e.onGround = (pose.flags & 2) !== 0;
      e.alpha = s.alpha;
      e.solid = s.solid && s.alpha > 0.5;
    }
    const hour = frame.hour;
    for (let i = 0; i < air.loops.length; i++) {
      const def = air.loops[i].def;
      if (hour < def.hours[0] || hour >= def.hours[1]) continue; // tours fly by day only
      air.sampleLoopNow(i, pose);
      pose.alpha = 1;
      pose.seed = i * 0.37;
      av.add(def.type, pose, i);
      const e = entry(n++);
      e.x = pose.x;
      e.y = pose.y;
      e.z = pose.z;
      e.heading = pose.hdg;
      e.type = def.type;
      e.callsign = def.call;
      e.label = def.label;
      e.airline = def.airline;
      e.phase = 'tour';
      e.runway = '';
      e.speed = pose.speed;
      e.alt = pose.y;
      e.vs = pose.vs;
      e.onGround = false;
      e.alpha = 1;
      e.solid = true;
    }
    for (let i = 0; i < n; i++) aircraftList[i] = airPool[i];
    aircraftList.length = n;
    av.end();
  }

  timings.init = Math.round(performance.now() - t0);
  emit('Ambient traffic…', 1);

  const api = {
    aircraft: aircraftList,
    boats: boatList,
    /** Ambient clock (s). */
    get clock() {
      return frame.T;
    },
    /** Jumps the ambient clock (tests/captures). All schedules are seekable. */
    setClock(t) {
      frame.T = t;
    },
    traffic: air,
    boatsSystem: boats,
    roads,
    birds,
    root,
    frame,
    AIRLINES,
    LOOPS,
    TRAFFIC_RADIUS,
    /** The per-frame functions (set below), for tools that check how V8 optimized them. */
    hot: null,
    stats() {
      let calls = 0;
      root.traverseVisible((o) => {
        if (!(o.isMesh || o.isPoints)) return;
        const n = o.isInstancedMesh ? o.count : o.geometry?.isInstancedBufferGeometry ? o.geometry.instanceCount : 1;
        if (n > 0) calls++;
      });
      return {
        enabled,
        clock: frame.T,
        aircraft: aircraftList.length,
        boats: boatList.length,
        cars: enabled && roads ? roads.count : 0,
        birds: enabled && birds ? birds.count : 0,
        lights: lights.n,
        drawCalls: calls,
        updateMs: Math.round(perf.updateMs * 1000) / 1000,
        initMs: timings.init,
        timings: { ...timings },
        roads: roads ? { ...roads.state, demand: roads.allocator?.state.demand ?? 0, scale: roads.allocator?.state.scale ?? 1 } : null,
        traffic: { ...air.stats, activity: air.activity },
        blocked: Object.keys(air.blocked).filter((k) => air.blocked[k]),
        holdDep: Object.keys(air.holdDep).filter((k) => air.holdDep[k]),
        playerLanding: air.final.key,
      };
    },
    dispose() {
      offSettings();
      offChanged();
      offObstacle?.();
      offBoatObstacle?.();
      ctx.scene.remove(root);
      av.dispose();
      lights.dispose();
      boats?.dispose?.();
      roads?.dispose?.();
      birds?.dispose?.();
      bodyMat.dispose();
    },
  };
  ctx.ambient = api;

  const sys = {
    // (a named function expression: "ambientUpdate" in V8 traces and heap profiles)
    update: function ambientUpdate(dt) {
      if (!enabled) return;
      // wall-clock timing on every 64th frame only (performance.now() returns a boxed float)
      const timed = (frameNo++ & 63) === 0;
      const ts = timed ? performance.now() : 0;
      frame.dt = dt;
      frame.T += dt;
      const time = ctx.time;
      const rdt = time ? time.dt : dt;
      frame.rdt = rdt > 0 ? rdt : 0;
      const h = settings.timeOfDay;
      if (h !== lastHour) {
        // clock-derived values change only with the hour setting (and a float returned from a
        // call is boxed: compute them here, not every frame)
        lastHour = h;
        frame.hour = Number.isFinite(h) ? h : 12;
        frame.activity = activityAt(frame.hour);
        frame.clockNight = nightFromClock(frame.hour);
        air.setActivity(frame.activity);
      }
      const env = ctx.env;
      frame.night = env && env.nightFactor >= 0 ? env.nightFactor : frame.clockNight;
      if (frame.uNight !== frame.night) {
        // on change only: `value` is a tagged field (a new double stored there is a heap number)
        frame.uNight = frame.night;
        uNightU.value = frame.night;
      }
      lights.begin();
      updateAir();
      if (boats) boats.update(frame, boatList);
      if (roads) roads.update(frame);
      if (birds) birds.update(frame);
      lights.end();
      if (timed) perf.updateMs = perf.updateMs * 0.8 + (performance.now() - ts) * 0.2;
    },
  };
  api.hot = { update: sys.update, updateAir, updatePlayer, aircraftAdd: av.add, aircraftEnd: av.end, lightsEnd: lights.end };
  return sys;
}
