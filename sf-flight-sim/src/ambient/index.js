// Ambient life system (owner: ambient). Makes the Bay feel alive, cheaply and deterministically:
//   • AI aircraft — SFO 28L/28R ILS arrivals, 01L/01R (+ some 28) departures, OAK 30 arrivals,
//     GA tour Cessnas and a tour helicopter (kinematic templates, src/ambient/flightpaths.js)
//   • boats — ferries on the real routes, sailboats, container ships to Oakland, tugs (routes
//     planned offline on the real water mask: src/ambient/tools/planRoutes.mjs)
//   • road traffic — GPU-animated cars/trucks on the bridges and freeways (1–2 draw calls)
//   • gull flocks near the coast
// Everything is a function of (seed, ambient clock) so captures/tests are reproducible.
// Honours settings.traffic (off → nothing is drawn or exported). Budget: ≤ 40 draw calls.
//
// ctx.ambient = { aircraft: [{x,y,z,heading,type,callsign,airline,phase,runway,speed}],
//                 boats: [{x,y,z,heading,type,name,speed}], stats(), clock, setClock(T), … }
import * as THREE from 'three';
import { getAmbientRunways } from './airfield.js';
import { createAirTraffic, AIRLINES, LOOPS } from './airTraffic.js';
import { PHASES } from './flightpaths.js';
import { createBodyMaterial } from './materials.js';
import { LightBatch } from './lights.js';
import { createAircraftView } from './aircraftView.js';
import { createBoats } from './boats.js';
import { createRoadTraffic } from './roadTraffic.js';
import { createBirds } from './birds.js';

const SEED = 20260927;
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
  return Math.min(1, 0.12 + 0.55 * g(8, 1.6) + 0.5 * g(13, 3.5) + 0.62 * g(17.6, 1.8) + 0.25 * g(21, 2));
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
  const air = createAirTraffic({
    runways,
    seed: SEED,
    groundY,
    density: (k, stream) => activityAt(settings.timeOfDay ?? 12) > 0.3 || (k % 3 === 0 && stream !== 'oakArr'),
  });

  const bodyMat = createBodyMaterial();
  const lights = new LightBatch(ctx, 900);
  const av = createAircraftView(ctx, bodyMat, lights);
  av.setWorld(ctx.world);
  root.add(av.group);
  root.add(lights.points);
  emit('Ambient traffic…', 0.2);

  let boats = null;
  let roads = null;
  let birds = null;
  try {
    boats = createBoats(ctx, { bodyMaterial: bodyMat, lights, seed: SEED });
    root.add(boats.group);
  } catch (err) {
    console.error('[ambient] boats failed', err);
  }
  emit('Ambient traffic…', 0.4);
  try {
    roads = await createRoadTraffic(ctx, { seed: SEED });
    if (roads) root.add(roads.group);
  } catch (err) {
    console.error('[ambient] road traffic failed', err);
  }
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
  const player = { x: 0, y: 0, z: 0, vx: 0, vz: 0, agl: 0 };
  let T = T0;
  let blockTimer = 0;
  let enabled = settings.traffic !== false;
  let updateMs = 0;
  const pose = {};
  const timings = { init: 0 };

  function entry(i) {
    while (airPool.length <= i) {
      airPool.push({ x: 0, y: 0, z: 0, heading: 0, type: '', callsign: '', airline: '', phase: '', runway: '', speed: 0, alt: 0, vs: 0, onGround: false });
    }
    return airPool[i];
  }

  function updatePlayer() {
    const st = ctx.aircraft?.state;
    if (!st?.position) {
      air.setPlayer(null);
      return;
    }
    player.x = st.position.x;
    player.y = st.position.y;
    player.z = st.position.z;
    player.vx = st.velocity?.x ?? 0;
    player.vz = st.velocity?.z ?? 0;
    player.agl = Number.isFinite(st.altitudeAGL) ? st.altitudeAGL : player.y - groundY(player.x, player.z);
    air.setPlayer(player);
  }

  function setVisible(v) {
    root.visible = v;
    if (!v) {
      aircraftList.length = 0;
      boatList.length = 0;
    }
  }
  setVisible(enabled);
  const offSettings = ctx.bus.on('settings:changed', ({ key, value }) => {
    if (key === 'traffic') {
      enabled = value !== false;
      setVisible(enabled);
    }
  });
  // a new player aircraft/spawn: re-evaluate runway protection immediately
  const offChanged = ctx.bus.on('aircraft:changed', () => {
    blockTimer = 0;
  });

  // obstacle: AI aircraft are solid (cheap: ≤ 30 sphere tests)
  const offObstacle = ctx.world?.addObstacle?.({
    name: 'ambient-traffic',
    test(x, y, z, r) {
      if (!enabled) return null;
      for (let i = 0; i < aircraftList.length; i++) {
        const a = aircraftList[i];
        const rr = (a.type === 'heavy' ? 26 : a.type === 'ga' || a.type === 'heli' ? 5 : 16) + r;
        const dx = x - a.x;
        const dy = y - (a.y + (a.type === 'ga' || a.type === 'heli' ? 1.5 : 3.5));
        const dz = z - a.z;
        if (dx * dx + dy * dy + dz * dz < rr * rr) return { name: 'traffic', label: a.callsign };
      }
      return null;
    },
  });

  function updateAir(night) {
    blockTimer -= ctx.time?.dt ?? 0.016;
    if (blockTimer <= 0) {
      blockTimer = 0.25;
      updatePlayer();
    }
    air.update(T);
    av.begin();
    let n = 0;
    for (const s of air.slots) {
      if (!s.active) continue;
      air.sample(s, pose);
      av.add(s.type, pose, s.livery, s.alpha, T, (s.k * 0.6180339) % 1, night);
      const e = entry(n++);
      e.x = pose.x;
      e.y = pose.y;
      e.z = pose.z;
      e.heading = pose.hdg;
      e.type = s.type;
      e.callsign = s.callsign;
      e.airline = s.airline.name;
      e.phase = PHASES[pose.phase] ?? '';
      e.runway = s.runway;
      e.speed = pose.speed;
      e.alt = pose.y;
      e.vs = pose.vs;
      e.onGround = (pose.flags & 2) !== 0;
      e.alpha = s.alpha;
    }
    for (let i = 0; i < air.loops.length; i++) {
      air.sampleLoop(i, T, pose);
      const def = air.loops[i].def;
      av.add(def.type, pose, i, 1, T, i * 0.37, night);
      const e = entry(n++);
      e.x = pose.x;
      e.y = pose.y;
      e.z = pose.z;
      e.heading = pose.hdg;
      e.type = def.type;
      e.callsign = def.call;
      e.airline = def.airline;
      e.phase = 'tour';
      e.runway = '';
      e.speed = pose.speed;
      e.alt = pose.y;
      e.vs = pose.vs;
      e.onGround = false;
      e.alpha = 1;
    }
    aircraftList.length = 0;
    for (let i = 0; i < n; i++) aircraftList.push(airPool[i]);
    av.end(night);
  }

  timings.init = Math.round(performance.now() - t0);
  emit('Ambient traffic…', 1);

  const api = {
    aircraft: aircraftList,
    boats: boatList,
    /** Ambient clock (s). */
    get clock() {
      return T;
    },
    /** Jumps the ambient clock (tests/captures). Schedules are seekable. */
    setClock(t) {
      T = t;
    },
    traffic: air,
    boatsSystem: boats,
    roads,
    birds,
    root,
    AIRLINES,
    LOOPS,
    stats() {
      let calls = 0;
      root.traverseVisible((o) => {
        if ((o.isMesh || o.isPoints) && (o.count ?? 1) > 0) calls++;
      });
      return {
        enabled,
        clock: T,
        aircraft: aircraftList.length,
        boats: boatList.length,
        cars: roads?.count ?? 0,
        birds: birds?.count ?? 0,
        lights: lights.n,
        drawCalls: calls,
        updateMs: Math.round(updateMs * 1000) / 1000,
        initMs: timings.init,
        traffic: { ...air.stats },
        blocked: Object.keys(air.blocked).filter((k) => air.blocked[k]),
      };
    },
    dispose() {
      offSettings();
      offChanged();
      offObstacle?.();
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

  return {
    update(dt) {
      if (!enabled) return;
      const ts = performance.now();
      T += dt;
      const night = ctx.env?.nightFactor ?? nightFromClock(settings.timeOfDay ?? 12);
      bodyMat.userData.uniforms.uNight.value = night;
      lights.begin();
      updateAir(night);
      if (boats) boats.update(T, dt, night, boatList);
      if (roads) roads.update(T, dt, night, activityAt(settings.timeOfDay ?? 12));
      if (birds) birds.update(T, dt);
      lights.end();
      updateMs = updateMs * 0.9 + (performance.now() - ts) * 0.1;
    },
  };
}
