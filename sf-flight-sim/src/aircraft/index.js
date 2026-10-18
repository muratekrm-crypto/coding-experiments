// Aircraft visuals system (#7): the player's 3D aircraft (procedural models, one skinned draw call
// each + glass/prop-disc/flames extras), exterior lights, effects, cockpit interiors and the
// instant-replay recorder/player.
//
// ctx.aircraftVisual = {
//   holder    Object3D at the shown aircraft pose (CG, body frame; replay pose during replays)
//   model     current model { group, info, lights, anchors, wheelContacts, animate(vs, dt), … }
//   info      { cockpitEye [x,y,z] (body), cockpitFov, cockpitPitch, chase {distance, height}, radius, length, wingspan }
//   hidden    true when the airframe is destroyed (debris shown instead)
//   replay    ReplayController { active, start(), stop(), toggle(), elapsed, duration, … }
//   velocity  world m/s of the shown pose, vs = visual state being shown, effects, lights
//   setInterior(on) / interior   cockpit interior on/off (the camera system drives it)
//   rebuild()  stats()
// }  — rebuilt on 'aircraft:changed' (same id + quality: the model is reused, only state resets).
// The cockpit interior is built lazily ~1.5 s after a model change (or at the first cockpit
// view) so init stays fast and the first switch to the cockpit doesn't hitch.
// Models switched away from are parked in a small cache (with their cockpit) and come back
// instantly; a quality change or a few minutes unused disposes them (see MODEL_CACHE).
//
// Crashes ('aircraft:crash'): the flight model zeroes state.velocity BEFORE main.js emits the
// event, so the impact velocity is the last live velocity this system saw. Splash vs fireball is
// decided once (effects.isWaterImpact: "Ditched …" reasons only) and travels with the replay event.
// After an obstacle hit high above the ground (bridge tower, skyscraper) the holder follows the
// main piece of wreckage down, so the cameras watch it fall, burn or sink.
import * as THREE from 'three';
import { buildModel } from './models/index.js';
import { createLights } from './lights.js';
import { Effects, isWaterImpact } from './effects.js';
import { ReplayBuffer, ReplayController, createVisualState } from './replay.js';

/**
 * Parked models (switching aircraft back and forth must not repaint a 2048² livery atlas and
 * rebuild ~50k triangles every time: 0.3–1.8 s main-thread stalls). `max` = models kept besides
 * the one shown, per quality (each holds ~25 MB of textures); `idle` = seconds an unused model
 * stays before it is disposed.
 */
export const MODEL_CACHE = Object.freeze({ max: { low: 1, medium: 2, high: 2 }, idle: 180 });

/**
 * @param {object} ctx engine context
 */
export async function init(ctx) {
  const holder = new THREE.Group();
  holder.name = 'player-aircraft';
  ctx.scene.add(holder);
  const lights = createLights(ctx);
  const effects = new Effects(ctx);
  ctx.scene.add(effects.group);
  const replay = new ReplayController(ctx, new ReplayBuffer({ duration: 30, rate: 30 }));
  const vsReplay = createVisualState(6);
  const pose = { position: holder.position, quaternion: holder.quaternion, velocity: new THREE.Vector3() };
  // The flight model zeroes state.velocity at the impact, before main.js emits aircraft:crash, so
  // the impact velocity is the last live velocity seen before the crash (one frame earlier).
  const lastLiveVel = new THREE.Vector3();
  const impactVel = new THREE.Vector3();

  let model = null;
  let modelKey = '';
  let aircraftRef = null;
  let simTime = 0;
  let crashAt = -1;
  let liveHidden = false;
  let hidden = false;
  let cockpit = null;
  let cockpitOn = false;
  let lastCrash = null;
  let framesSinceBuild = 0;
  /** parked models, oldest first: key -> { model, cockpit, idle (s unused) } */
  const cache = new Map();
  let cacheClock = 0;
  let lastAttach = { id: null, ms: 0, reused: false };

  const visual = {
    holder,
    model: null,
    info: null,
    hidden: false,
    replay,
    effects,
    lights,
    velocity: pose.velocity,
    vs: null,
    /** Force a rebuild of the current model (e.g. after a quality change). */
    rebuild: () => attach(ctx.aircraft, true),
    /** Show / hide the cockpit interior (the camera system calls this; replay cockpit shots too). */
    setInterior: (on) => {
      if (!!on !== cockpitOn) setCockpit(!!on);
    },
    get interior() {
      return cockpitOn;
    },
    stats: () => stats(),
  };
  ctx.aircraftVisual = visual;

  function disposeModel() {
    if (cockpit) {
      cockpit.dispose?.();
      cockpit = null;
    }
    if (model) {
      model.group.removeFromParent();
      model.dispose?.();
      model = null;
    }
  }

  function disposeEntry(e) {
    e.cockpit?.dispose?.();
    e.model.group.removeFromParent();
    e.model.dispose?.();
  }

  function flushCache() {
    for (const e of cache.values()) disposeEntry(e);
    cache.clear();
  }

  /** The shown model goes to the cache (with its cockpit interior); the oldest ones beyond the cap are disposed. */
  function park() {
    if (!model) return;
    if (cockpit?.group) cockpit.group.visible = false;
    model.group.removeFromParent();
    cache.delete(modelKey);
    cache.set(modelKey, { model, cockpit, idle: 0 });
    model = null;
    cockpit = null;
    const max = MODEL_CACHE.max[ctx.settings?.quality] ?? 1;
    for (const [k, e] of cache) {
      if (cache.size <= max) break;
      cache.delete(k);
      disposeEntry(e);
    }
  }

  function setHidden(h) {
    hidden = h;
    visual.hidden = h;
    if (model) model.group.visible = !h;
  }

  function attach(aircraft, force = false) {
    aircraftRef = aircraft;
    if (replay.active) replay.stop();
    replay.buffer.clear();
    effects.clear();
    crashAt = -1;
    liveHidden = false;
    lastCrash = null;
    framesSinceBuild = 0;
    const id = aircraft?.id ?? 'c172';
    const key = `${id}|${ctx.settings?.quality ?? 'high'}`;
    if (force || key !== modelKey || !model) {
      const t0 = performance.now();
      // the wanted model leaves the cache first: parking the shown one may evict the oldest
      const parked = force ? null : cache.get(key);
      if (parked) cache.delete(key);
      if (force) {
        // (a quality change: every parked model was built for the old quality)
        disposeModel();
        flushCache();
      } else park();
      if (parked) {
        model = parked.model;
        cockpit = parked.cockpit;
      } else {
        model = buildModel(id, { config: aircraft?.config, quality: ctx.settings?.quality ?? 'high', renderer: ctx.renderer, fogUniforms: ctx.env?.fogUniforms ?? null });
        model.buildMs = Math.round(performance.now() - t0);
      }
      lastAttach = { id, ms: Math.round(performance.now() - t0), reused: !!parked };
      modelKey = key;
      holder.add(model.group);
      lights.setModel(model, holder);
      cockpitOn = false;
      setCockpit(ctx.cameraMode === 'cockpit');
    }
    effects.setModel(model, aircraft?.config);
    effects.stashed = null;
    setHidden(false);
    visual.model = model;
    visual.info = model.info;
    if (aircraft?.state) syncLive(aircraft.state);
    lastLiveVel.copy(pose.velocity);
  }

  function setCockpit(on, prebuild = false) {
    cockpitOn = on;
    if ((on || prebuild) && !cockpit && model?.buildCockpit) {
      try {
        cockpit = model.buildCockpit({ renderer: ctx.renderer, quality: ctx.settings?.quality });
        if (cockpit?.group) model.group.add(cockpit.group);
      } catch (err) {
        console.error('[aircraft] cockpit build failed', err);
        cockpit = null;
      }
    }
    if (cockpit?.group) cockpit.group.visible = on;
    model?.setView?.(on ? 'cockpit' : 'exterior');
  }

  function syncLive(s) {
    pose.position.copy(s.position);
    pose.quaternion.copy(s.quaternion);
    if (s.velocity) pose.velocity.copy(s.velocity);
    else pose.velocity.set(0, 0, 0);
  }

  const offs = [];
  offs.push(ctx.bus.on('aircraft:changed', (a) => attach(a)));
  // the replay director's short cockpit shots also need the interior
  offs.push(ctx.bus.on('camera:mode', (e) => setCockpit(e?.mode === 'cockpit')));
  offs.push(
    ctx.bus.on('aircraft:touchdown', (e) => {
      if (replay.active) return;
      replay.buffer.event(simTime, 'touchdown', e);
      effects.touchdown(e, pose, pose.velocity);
    }),
  );
  offs.push(
    ctx.bus.on('aircraft:crash', (e) => {
      if (replay.active) return;
      const s = e?.state ?? ctx.aircraft?.state;
      if (s) syncLive(s);
      // a velocity still on the event's state (emitters that don't zero it) wins; the real flight
      // model has already zeroed it, so fall back to the last live velocity
      if (pose.velocity.lengthSq() > 0.25) impactVel.copy(pose.velocity);
      else impactVel.copy(lastLiveVel);
      crashAt = simTime;
      const reason = e?.reason ?? s?.crashReason ?? '';
      // splash or fireball is decided once here; the impact velocity and the decision travel with
      // the replay event so a replay re-creates the same explosion
      lastCrash = {
        reason,
        groundType: s?.groundType,
        water: isWaterImpact(reason, s?.groundType, pose.position, ctx.world, 3 * effects.scale),
        velocity: impactVel.toArray(),
      };
      replay.buffer.event(simTime, 'crash', lastCrash);
      const hide = effects.crashed(lastCrash, pose, impactVel);
      liveHidden = hide;
      setHidden(hide);
    }),
  );
  offs.push(
    ctx.bus.on('sim:resume', () => {
      if (replay.active) {
        replay.prevPaused = false;
        replay.stop();
      }
    }),
  );
  // a pause menu opened during a replay must still be paused when the replay ends
  offs.push(
    ctx.bus.on('sim:pause', () => {
      if (replay.active) replay.prevPaused = true;
    }),
  );
  offs.push(
    ctx.bus.on('replay:state', (e) => {
      if (e?.active) {
        // the replay re-creates the crash from its event: keep the live wreck aside meanwhile
        effects.stash();
        effects.clear();
        setHidden(false);
      } else {
        effects.clear();
        // back to live: the destroyed state, the wreckage where it lay and the fire come back
        setHidden(liveHidden);
        if (lastCrash && ctx.aircraft?.state?.crashed && !effects.unstash()) effects.restoreCrash(lastCrash, ctx.aircraft.state, liveHidden);
        effects.stashed = null;
      }
    }),
  );
  offs.push(
    ctx.bus.on('settings:changed', (e) => {
      if (e?.key === 'quality' && ctx.aircraft) attach(ctx.aircraft, true);
    }),
  );

  if (ctx.aircraft) attach(ctx.aircraft);

  const _ev = [];
  const _vImpact = new THREE.Vector3();
  function stats() {
    const geo = model?.body?.geometry;
    return {
      id: model?.id,
      buildMs: model?.buildMs,
      // the last model change: its main-thread cost and whether a parked model came back
      attach: { ...lastAttach },
      cached: [...cache.keys()],
      timings: model?.timings,
      triangles: geo ? geo.index.count / 3 : 0,
      cockpitTriangles: cockpit?.triangles ?? 0,
      effects: effects.stats(),
      replay: { frames: replay.buffer.count, seconds: +replay.buffer.length.toFixed(2), active: replay.active },
    };
  }

  return {
    update(dt) {
      const a = ctx.aircraft;
      if (!a?.state) return;
      if (a !== aircraftRef) attach(a);
      const s = a.state;
      const rdt = ctx.time?.dt ?? dt;
      simTime += dt;
      let vs = s;
      let vdt = dt;
      if (replay.active) {
        const ev = replay.advance(rdt, vsReplay);
        if (replay.active) {
          vs = vsReplay;
          vdt = rdt;
          // replay pose: ReplayController keeps its own pose object
          pose.position.copy(replay.pose.position);
          pose.quaternion.copy(replay.pose.quaternion);
          pose.velocity.copy(replay.pose.velocity);
          if (hidden && vsReplay.crashed) effects.wreckFocus(pose.position, pose.velocity);
          for (const e of ev ?? _ev) {
            if (e.type === 'touchdown') effects.touchdown(e.data, pose, pose.velocity);
            else if (e.type === 'crash') {
              if (e.data?.velocity) _vImpact.fromArray(e.data.velocity);
              else _vImpact.copy(pose.velocity);
              setHidden(effects.crashed(e.data ?? { reason: '' }, pose, _vImpact));
            }
          }
        }
      }
      if (!replay.active) {
        if (lastCrash && !s.crashed) {
          // the flight model was reset in place (no aircraft:changed): the intact aircraft is back
          lastCrash = null;
          crashAt = -1;
          liveHidden = false;
          replay.buffer.clear();
          effects.clear();
          setHidden(false);
        }
        syncLive(s);
        if (!s.crashed) lastLiveVel.copy(pose.velocity);
        // a wreck falling from a bridge tower (or off a ship into the Bay): the holder — and so
        // the cameras — follow it down
        else if (hidden) effects.wreckFocus(pose.position, pose.velocity);
        // keep recording a few seconds past a crash, then freeze the buffer on the flight itself
        if (dt > 0 && (crashAt < 0 || simTime - crashAt < 4)) replay.buffer.record(simTime, s);
      }
      visual.vs = vs;
      // build the cockpit interior in the background ~1.5 s after a model change, so the first
      // switch to the cockpit view doesn't hitch (the start menu usually hides this frame)
      if (model && !cockpit && ++framesSinceBuild === 90) setCockpit(cockpitOn, true);
      // parked models unused for a few minutes are disposed (checked every 2 s, real time)
      if (cache.size && (cacheClock += rdt) >= 2) {
        for (const [k, e] of cache) {
          e.idle += cacheClock;
          if (e.idle > MODEL_CACHE.idle) {
            cache.delete(k);
            disposeEntry(e);
          }
        }
        cacheClock = 0;
      }
      if (model) {
        model.setNight?.(ctx.env?.nightFactor ?? 0);
        model.animate(vs, vdt);
        lights.update(vdt, vs, holder, !hidden);
        if (cockpit && cockpitOn) cockpit.update?.(vs, rdt, ctx);
      }
      effects.update(vdt, vs, pose, pose.velocity);
    },
    dispose() {
      offs.forEach((off) => off());
      disposeModel();
      flushCache();
      lights.dispose();
      effects.dispose();
      holder.removeFromParent();
    },
  };
}
