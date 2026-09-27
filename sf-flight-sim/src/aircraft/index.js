// Aircraft visuals system (#7): the player aircraft's 3D model, lights, effects and the instant-
// replay recorder/player.
//
// ctx.aircraftVisual = {
//   holder   Object3D placed at the displayed aircraft pose every frame (CG, body frame)
//   model    AircraftModel (root, bones, materials, info …)
//   info     { cockpitEye (Vector3, body), cockpitFov, chase {distance, height}, radius, wingspan, … }
//   hidden   set true to hide the aircraft (the landing light goes dark too)
//   state    the state being displayed (live flight state, or the replay frame)
//   replay   { buffer, player, get active(), start(), stop(), toggle() }  (driven by the camera system)
//   effects  effect pool (crash/splash/smoke/sparks/vortices/contrails)
//   setCockpitView(on)  cockpit interior visible (camera system calls it)
// }
import * as THREE from 'three';
import { AircraftVisual } from './visual.js';
import { ReplayBuffer, ReplayPlayer } from './replay.js';
import { createEffects } from './effects/index.js';

// Calibrated against env: sun = 3.0 at noon, moonlight ≤ 0.55 — ~2.5 kcd lights the runway
// ahead at night (E ≈ 1 at 50 m) and all but vanishes in daylight.
const LANDING_CANDELA = 2500;

export async function init(ctx) {
  const { scene, bus } = ctx;
  const holder = new THREE.Group();
  holder.name = 'aircraft';
  scene.add(holder);

  // ONE landing light for the life of the app: never removed / hidden (light count changes would
  // recompile every shader in the scene) — it just goes to intensity 0.
  const spot = new THREE.SpotLight(0xfff2de, 0, 1400, THREE.MathUtils.degToRad(14), 0.55, 2);
  spot.name = 'landingLight';
  spot.castShadow = false;
  holder.add(spot);
  holder.add(spot.target);

  const buffer = new ReplayBuffer({ seconds: 30, rate: 120 });
  const player = new ReplayPlayer(buffer);
  const effects = createEffects(ctx);

  let visual = null;
  let hidden = false;
  let cockpitView = false;
  let lastAircraft = null;
  const dbSize = new THREE.Vector2();

  const api = {
    holder,
    model: null,
    info: null,
    state: null,
    visual: null,
    effects,
    get hidden() {
      return hidden;
    },
    set hidden(v) {
      hidden = !!v;
      if (visual) visual.root.visible = !hidden;
    },
    replay: {
      buffer,
      player,
      get active() {
        return player.active;
      },
      start() {
        if (player.active) return true;
        if (!player.start()) return false;
        effects.reset(null);
        return true;
      },
      stop() {
        if (!player.active) return;
        player.stop();
        effects.reset(ctx.aircraft?.state ?? null);
      },
      toggle() {
        return player.active ? (api.replay.stop(), false) : api.replay.start();
      },
    },
    setCockpitView(on) {
      cockpitView = !!on;
      visual?.setCockpitView?.(cockpitView);
    },
    /** Exposed for tools/tests: rebuild the visual for the current aircraft. */
    rebuild() {
      build(ctx.aircraft);
    },
  };
  ctx.aircraftVisual = api;
  player.onLoop = () => effects.reset(null);

  function build(aircraft) {
    if (!aircraft) return;
    visual?.dispose();
    visual = null;
    lastAircraft = aircraft;
    try {
      visual = new AircraftVisual(ctx, aircraft.id, aircraft.config);
    } catch (err) {
      console.error('[aircraft] failed to build model', aircraft.id, err);
      return;
    }
    holder.add(visual.root);
    visual.root.visible = !hidden;
    visual.setCockpitView?.(cockpitView);
    api.model = visual.model;
    api.info = visual.info;
    api.visual = visual;
    const L = visual.model.landingLight;
    if (L) {
      spot.position.copy(L.pos);
      spot.target.position.copy(L.pos).addScaledVector(L.dir, 60);
    }
    if (player.active) player.stop();
    buffer.clear();
    effects.setModel(visual.model);
    effects.reset(aircraft.state);
    api.state = aircraft.state;
    holder.position.copy(aircraft.state.position);
    holder.quaternion.copy(aircraft.state.quaternion);
    holder.updateMatrixWorld(true);
  }

  if (ctx.aircraft) build(ctx.aircraft);
  bus.on('aircraft:changed', (a) => build(a));
  bus.on('aircraft:touchdown', (e) => {
    if (player.active) return;
    buffer.event('touchdown', { verticalSpeed: e?.verticalSpeed ?? 0, groundSpeed: e?.groundSpeed ?? 0 });
    effects.touchdown(e ?? {}, ctx.aircraft?.state);
  });

  return {
    update(dt, ctx) {
      const a = ctx.aircraft;
      if (!a) return;
      if (a !== lastAircraft) build(a);
      if (!visual) return;
      const realDt = ctx.time?.dt ?? dt;
      let state = a.state;
      let vdt = dt;
      if (player.active) {
        const r = player.step(realDt);
        state = r.state;
        vdt = realDt;
        for (const e of r.events) if (e.type === 'touchdown') effects.touchdown(e.payload ?? {}, state);
      } else if (dt > 0) {
        buffer.record(state, dt);
      }
      api.state = state;
      holder.position.copy(state.position);
      holder.quaternion.copy(state.quaternion);
      holder.updateMatrixWorld(true);

      const night = ctx.env?.nightFactor ?? 0;
      ctx.renderer.getDrawingBufferSize(dbSize);
      const vs = visual.update(state, vdt, { night, viewportHeight: dbSize.y, cockpitView });
      const landingOn = !hidden && vs.lightsOn && !vs.crashed;
      const power = visual.model.landingLight?.power ?? 1;
      spot.intensity = landingOn ? LANDING_CANDELA * power * (0.02 + 0.98 * night * Math.sqrt(night)) : 0;
      effects.update(vdt, state, vs, { night, cockpitView, replay: player.active });
    },
  };
}
