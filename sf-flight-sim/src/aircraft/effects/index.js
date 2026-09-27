// Aircraft effects controller: crash fireball + smoke column + debris, ditching splash, touchdown
// tyre smoke, scraping sparks, wingtip vortices / vapour at high AoA-G in humid air, contrails
// above ~8000 m. Everything is pooled: 2 particle draw calls + 1 ribbon call + 1 debris call.
import * as THREE from 'three';
import { ParticlePool } from './particles.js';
import { TrailSystem } from './trails.js';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _wind = new THREE.Vector3();
const _gnd = { height: 0, type: 'ground', friction: 0.8 };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// additive: keep the core below white so the flames stay orange in daylight
const FIRE0 = [1.0, 0.62, 0.22, 1];
const FIRE1 = [0.75, 0.16, 0.03, 0];
const SMOKE_DARK0 = [0.05, 0.045, 0.04, 0.85];
const SMOKE_DARK1 = [0.28, 0.27, 0.26, 0];

export function createEffects(ctx) {
  const scene = ctx.scene;
  const env = ctx.env;
  const smoke = new ParticlePool({ max: 1600, env, name: 'fxSmoke' });
  const glow = new ParticlePool({ max: 1000, additive: true, name: 'fxGlow' });
  const trails = new TrailSystem({ maxPoints: 2600, env });
  const debris = createDebris();
  scene.add(smoke.mesh, glow.mesh, trails.mesh, debris.mesh);

  let model = null;
  let vortex = [];
  let contrails = [];
  let now = 0;
  let prevCrashed = false;
  let prevScrapeT = 0;
  const crash = { active: false, t: 0, pos: new THREE.Vector3(), water: false, scale: 1, emitSmoke: 0, emitFire: 0 };

  function scaleOf() {
    return model ? clamp(model.info.radius / 6, 0.8, 4) : 1;
  }

  function toWorld(state, local, out) {
    return out.copy(local).applyQuaternion(state.quaternion).add(state.position);
  }

  function groundHeight(x, z) {
    const g = ctx.world?.groundAt ? ctx.world.groundAt(x, z, _gnd) : null;
    return g ? g.height : 0;
  }

  function windVec(state) {
    if (state?.wind?.isVector3) return _wind.copy(state.wind);
    const w = ctx.settings?.wind;
    if (!w) return _wind.set(0, 0, 0);
    const sp = (w.speedKt ?? 0) * 0.514444;
    const to = (((w.fromDeg ?? 0) + 180) * Math.PI) / 180;
    return _wind.set(Math.sin(to) * sp, 0, -Math.cos(to) * sp);
  }

  function humidity(state) {
    let h = 0.25 + 0.5 * (ctx.settings?.fog ?? 0.3);
    const p = state.position;
    const md = env?.marineDensityAt?.(p.x, p.y, p.z);
    if (Number.isFinite(md)) h += 0.5 * md;
    return clamp(h, 0, 1);
  }

  // ------------------------------------------------------------------ crash / ditching
  function startCrash(state, burst) {
    const s = scaleOf();
    crash.active = true;
    crash.t = 0;
    crash.scale = s;
    crash.pos.copy(state.position);
    const g = ctx.world?.groundAt ? ctx.world.groundAt(state.position.x, state.position.z, _gnd) : null;
    const reason = String(state.crashReason ?? '');
    crash.water = /ditch|water|bay|ocean|sea/i.test(reason) || (g?.type === 'water' && state.position.y - g.height < 6 * s);
    crash.ground = g ? g.height : 0;
    if (!burst) return;
    const p = crash.pos;
    const v = state.velocity ?? _w.set(0, 0, 0);
    if (crash.water) {
      for (let i = 0; i < 90; i++) {
        const a = Math.random() * Math.PI * 2;
        const out = rnd(2, 11) * s;
        smoke.spawn({
          p: [p.x + Math.cos(a) * rnd(0, 3) * s, Math.max(p.y, 0) + 0.3, p.z + Math.sin(a) * rnd(0, 3) * s],
          v: [Math.cos(a) * out + v.x * 0.15, rnd(6, 24) * Math.sqrt(s), Math.sin(a) * out + v.z * 0.15],
          life: rnd(1.4, 3.2),
          size0: rnd(0.8, 2) * s,
          size1: rnd(4, 9) * s,
          c0: [0.95, 0.97, 1.0, 0.9],
          c1: [1, 1, 1, 0],
          drag: 0.4,
          lift: -9.8,
          fadeIn: 0.02,
          ground: -0.5,
        });
      }
      for (let i = 0; i < 26; i++) {
        smoke.spawn({
          p: [p.x + rnd(-6, 6) * s, Math.max(p.y, 0) + rnd(0.5, 3) * s, p.z + rnd(-6, 6) * s],
          v: [rnd(-2, 2), rnd(0.5, 3), rnd(-2, 2)],
          life: rnd(4, 7),
          size0: rnd(4, 8) * s,
          size1: rnd(12, 22) * s,
          c0: [0.92, 0.94, 0.96, 0.45],
          c1: [0.95, 0.96, 0.98, 0],
          drag: 0.8,
          lift: 0.2,
          fadeIn: 0.3,
        });
      }
      return;
    }
    // flash
    glow.spawn({ p: [p.x, Math.max(p.y, crash.ground) + 6 * s, p.z], v: [0, 0, 0], life: 0.35, size0: 10 * s, size1: 22 * s, c0: [1.6, 1.3, 0.9, 1], c1: [1.2, 0.5, 0.15, 0], drag: 0, fadeIn: 0 });
    // fireball (kept off the ground: billboards cut by the terrain would show a hard edge)
    const baseY = Math.max(p.y, crash.ground) + 2.5 * s;
    for (let i = 0; i < 70; i++) {
      _v.set(rnd(-1, 1), rnd(0.1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(3, 16) * Math.sqrt(s));
      glow.spawn({
        p: [p.x + rnd(-1, 1) * s, baseY + rnd(0, 1.5) * s, p.z + rnd(-1, 1) * s],
        v: [_v.x + v.x * 0.25, _v.y + 4, _v.z + v.z * 0.25],
        life: rnd(1.0, 2.6),
        size0: rnd(2, 4) * s,
        size1: rnd(7, 13) * s,
        c0: FIRE0,
        c1: FIRE1,
        drag: 1.4,
        lift: 4,
        fadeIn: 0.03,
      });
    }
    // black smoke burst
    for (let i = 0; i < 36; i++) {
      _v.set(rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 9) * Math.sqrt(s));
      smoke.spawn({
        p: [p.x + rnd(-2, 2) * s, p.y + rnd(0, 2) * s, p.z + rnd(-2, 2) * s],
        v: [_v.x, _v.y + 2, _v.z],
        life: rnd(6, 11),
        size0: rnd(3, 6) * s,
        size1: rnd(14, 26) * s,
        c0: SMOKE_DARK0,
        c1: SMOKE_DARK1,
        drag: 0.9,
        lift: 2.5,
        fadeIn: 0.4,
      });
    }
    debris.burst(p, v, s, crash.ground);
  }

  function crashUpdate(dt, state) {
    if (!crash.active) return;
    crash.t += dt;
    const s = crash.scale;
    const p = state?.crashed ? state.position : crash.pos;
    if (crash.water) {
      // lingering spray / steam wisps
      if (crash.t < 12 && Math.random() < dt * 3) {
        smoke.spawn({ p: [p.x + rnd(-3, 3) * s, 0.5, p.z + rnd(-3, 3) * s], v: [0, rnd(0.5, 1.5), 0], life: rnd(3, 5), size0: 2 * s, size1: 8 * s, c0: [0.9, 0.92, 0.95, 0.25], c1: [1, 1, 1, 0], drag: 0.6, lift: 0.3, fadeIn: 0.5 });
      }
      return;
    }
    const fade = clamp(1 - (crash.t - 60) / 60, 0.15, 1); // burns down over ~2 min
    crash.emitSmoke += dt * 7 * fade;
    while (crash.emitSmoke > 1) {
      crash.emitSmoke -= 1;
      smoke.spawn({
        p: [p.x + rnd(-1.5, 1.5) * s, p.y + rnd(0, 1) * s, p.z + rnd(-1.5, 1.5) * s],
        v: [rnd(-1, 1), rnd(3, 6), rnd(-1, 1)],
        life: rnd(11, 18),
        size0: rnd(2.5, 4) * s,
        size1: rnd(18, 34) * s,
        c0: SMOKE_DARK0,
        c1: [0.33, 0.32, 0.31, 0],
        drag: 0.35,
        lift: 1.2,
        fadeIn: 0.8,
      });
    }
    crash.emitFire += dt * 18 * fade;
    while (crash.emitFire > 1) {
      crash.emitFire -= 1;
      glow.spawn({
        p: [p.x + rnd(-1.8, 1.8) * s, Math.max(p.y, crash.ground) + rnd(0.6, 1.4) * s, p.z + rnd(-1.8, 1.8) * s],
        v: [rnd(-0.6, 0.6), rnd(2, 4.5), rnd(-0.6, 0.6)],
        life: rnd(0.5, 1.1),
        size0: rnd(1.0, 2.2) * s,
        size1: rnd(0.3, 0.8) * s,
        c0: FIRE0,
        c1: FIRE1,
        drag: 0.8,
        lift: 3,
        fadeIn: 0.05,
      });
    }
  }

  // ------------------------------------------------------------------ trails setup
  function setModel(m) {
    model = m;
    trails.trails.length = 0;
    trails.clear();
    const s = scaleOf();
    vortex = (m.anchors.wingtips ?? []).map((a) => ({
      anchor: a,
      trail: trails.create({ life: 1.3, width0: 0.12 * s, width1: 1.0 * s, alpha: 0.3, maxPoints: 90, minStep: 1.5 }),
      on: false,
    }));
    contrails = (m.anchors.exhausts ?? []).map((a) => ({
      anchor: a,
      trail: trails.create({ life: 40, width0: 0.8 * s, width1: 24 * s, alpha: 0.55, maxPoints: 420, minStep: 14, fadeInAge: 0.5 }),
      on: false,
    }));
  }

  function reset(state) {
    smoke.clear();
    glow.clear();
    trails.clear();
    debris.clear();
    crash.active = false;
    crash.emitSmoke = 0;
    crash.emitFire = 0;
    prevCrashed = !!state?.crashed;
    if (state?.crashed) startCrash(state, false); // wreck keeps burning, no second fireball
    for (const v of vortex) v.on = false;
    for (const c of contrails) c.on = false;
  }

  function touchdown(e, state) {
    if (!model || !state) return;
    const gs = Math.abs(e.groundSpeed ?? state.groundSpeed ?? 0);
    const sink = Math.abs(Math.min(0, e.verticalSpeed ?? 0));
    const k = clamp(gs / 45, 0, 1) * clamp(0.35 + sink / 2.5, 0.35, 1.3);
    if (k < 0.05) return;
    const s = scaleOf();
    const paved = /runway|taxiway|apron/.test(state.groundType ?? 'runway');
    const c0 = paved ? [0.82, 0.82, 0.83, 0.75] : [0.55, 0.47, 0.36, 0.7];
    const c1 = paved ? [0.9, 0.9, 0.9, 0] : [0.6, 0.53, 0.42, 0];
    const v = state.velocity ?? _w.set(0, 0, 0);
    for (const w of model.gear) {
      if (w.kind !== 'main') continue;
      toWorld(state, w.contact, _v);
      const n = Math.round(10 + 10 * k);
      for (let i = 0; i < n; i++) {
        smoke.spawn({
          p: [_v.x + rnd(-0.3, 0.3), _v.y + 0.2, _v.z + rnd(-0.3, 0.3)],
          v: [v.x * rnd(0.05, 0.3) + rnd(-1, 1), rnd(0.2, 1.4), v.z * rnd(0.05, 0.3) + rnd(-1, 1)],
          life: rnd(1.6, 3.2) * (0.6 + 0.4 * k),
          size0: rnd(0.4, 0.8) * s * 0.7,
          size1: rnd(2.5, 4.5) * s * (0.5 + 0.5 * k),
          c0: [c0[0], c0[1], c0[2], c0[3] * k],
          c1,
          drag: 1.3,
          lift: 0.3,
          fadeIn: 0.02,
        });
      }
    }
  }

  // ------------------------------------------------------------------ per-frame
  const light = new THREE.Color(1, 1, 1);
  function sceneLight(night) {
    if (env?.hemi && env?.sun) {
      light.copy(env.hemi.color).multiplyScalar(env.hemi.intensity * 0.5);
      light.r += env.sun.color.r * env.sun.intensity * 0.22;
      light.g += env.sun.color.g * env.sun.intensity * 0.22;
      light.b += env.sun.color.b * env.sun.intensity * 0.22;
      light.r = clamp(light.r, 0.04, 1.4);
      light.g = clamp(light.g, 0.04, 1.4);
      light.b = clamp(light.b, 0.04, 1.4);
    } else {
      light.setScalar(1 - 0.9 * night);
    }
    return light;
  }

  function update(dt, state, vs, opts = {}) {
    if (!model || !state) return;
    now += dt;
    const camera = ctx.camera;
    const s = scaleOf();
    const wind = windVec(state);
    if (dt > 0) {
      if (vs.crashed && !prevCrashed) startCrash(state, true);
      prevCrashed = vs.crashed;
      crashUpdate(dt, state);

      // sparks when scraping (belly / wingtip / tail on the ground)
      if (state.scraping && !vs.crashed) {
        prevScrapeT += dt * 150 * Math.min(1, vs.groundSpeed / 12);
        let best = null;
        let bestY = Infinity;
        for (const a of [...model.anchors.belly, ...model.anchors.wingtips, model.anchors.tail, model.anchors.nose]) {
          toWorld(state, a, _w);
          if (_w.y < bestY) {
            bestY = _w.y;
            best = _v.copy(_w);
          }
        }
        const vel = state.velocity;
        const gy = groundHeight(best.x, best.z);
        while (prevScrapeT > 1) {
          prevScrapeT -= 1;
          glow.spawn({
            p: [best.x + rnd(-0.4, 0.4), gy + 0.12, best.z + rnd(-0.4, 0.4)],
            v: [vel.x * rnd(0.3, 0.85) + rnd(-4, 4), rnd(1.5, 7), vel.z * rnd(0.3, 0.85) + rnd(-4, 4)],
            life: rnd(0.3, 0.9),
            size0: rnd(0.1, 0.22) * Math.sqrt(s),
            size1: 0.05,
            c0: [1.5, 0.9, 0.35, 1],
            c1: [1.2, 0.3, 0.05, 0.3],
            drag: 0.35,
            lift: -9.8,
            stretch: 0.06,
            fadeIn: 0,
            ground: gy + 0.02,
          });
          // grinding dust / smoke
          if (Math.random() < 0.18) {
            smoke.spawn({
              p: [best.x + rnd(-0.5, 0.5), gy + 0.3, best.z + rnd(-0.5, 0.5)],
              v: [vel.x * 0.2 + rnd(-1, 1), rnd(0.3, 1.5), vel.z * 0.2 + rnd(-1, 1)],
              life: rnd(1.5, 3),
              size0: 0.5 * s,
              size1: 3.5 * s,
              c0: [0.55, 0.53, 0.5, 0.45],
              c1: [0.6, 0.58, 0.55, 0],
              drag: 1.2,
              lift: 0.3,
              fadeIn: 0.05,
            });
          }
        }
      }

      // vortices / vapour: high G or AoA at speed, stronger in humid air
      const g = Number.isFinite(state.gForce) ? state.gForce : 1;
      const aoa = Math.abs(vs.aoa);
      const speed = vs.airspeed;
      const hum = humidity(state);
      const pull = Math.max(clamp((g - 2.2) / 2.5, 0, 1), clamp((aoa - 11) / 10, 0, 1)) * clamp((speed - 45) / 30, 0, 1);
      const vort = pull * (0.35 + 0.65 * hum) + (vs.flapDeg > 5 && speed > 45 && !vs.onGround ? 0.35 * hum * hum : 0);
      for (const v of vortex) {
        const on = vort > 0.08 && !vs.crashed;
        if (on) {
          toWorld(state, v.anchor, _v);
          trails.push(v.trail, _v.x, _v.y, _v.z, now, clamp(vort, 0, 1));
        } else if (v.on) trails.cut(v.trail);
        v.on = on;
      }
      // LEX / wing vapour puffs
      const vapour = pull * hum;
      const vapourPts = model.anchors.lex.length ? model.anchors.lex : [];
      if (vapour > 0.08 && vapourPts.length >= 2 && !vs.crashed) {
        const rate = vapour * 160 * dt;
        const n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
        const vel = state.velocity;
        for (let i = 0; i < n; i++) {
          const pair = Math.random() < 0.5 ? 0 : 2;
          const a = vapourPts[pair % vapourPts.length];
          const b = vapourPts[(pair + 1) % vapourPts.length];
          _w.lerpVectors(a, b, Math.random());
          toWorld(state, _w, _v);
          // vapour rides just above the LEX / wing surface, flowing aft and swelling
          _w.set(0, 0.25 + Math.random() * 0.35, 0).applyQuaternion(state.quaternion);
          _v.add(_w);
          smoke.spawn({
            p: _v,
            v: [vel.x * 0.9, vel.y * 0.9, vel.z * 0.9],
            life: rnd(0.25, 0.5),
            size0: 0.7 * s,
            size1: 2.8 * s,
            c0: [1, 1, 1, 0.55 * clamp(vapour * 1.6, 0, 1)],
            c1: [1, 1, 1, 0],
            drag: 0,
            lift: 0,
            fadeIn: 0.05,
          });
        }
      }
      // contrails above ~8000 m
      const alt = Number.isFinite(state.altitudeMSL) ? state.altitudeMSL : state.position.y;
      const contrailK = clamp((alt - 7600) / 900, 0, 1) * clamp(vs.rpm * 1.4 - 0.2, 0, 1);
      for (const c of contrails) {
        const on = contrailK > 0.02 && !vs.crashed;
        if (on) {
          toWorld(state, c.anchor, _v);
          trails.push(c.trail, _v.x, _v.y, _v.z, now, contrailK);
        } else if (c.on) trails.cut(c.trail);
        c.on = on;
      }
    }
    const lt = sceneLight(opts.night ?? env?.nightFactor ?? 0);
    smoke.material.uniforms.uLight.value.copy(lt);
    trails.material.uniforms.uLight.value.copy(lt);
    smoke.update(dt, wind, camera);
    glow.update(dt, wind, camera);
    trails.update(now, dt, wind, camera);
    debris.update(dt, groundHeight);
  }

  return {
    smoke,
    glow,
    trails,
    debris,
    crash,
    setModel,
    reset,
    touchdown,
    update,
    /** Triggers an effect for testing: 'crash' | 'ditch' | 'touchdown' | 'sparks' */
    trigger(kind, state) {
      if (kind === 'crash' || kind === 'ditch') startCrash({ ...state, crashReason: kind === 'ditch' ? 'Ditched in the Bay' : 'test' }, true);
      else if (kind === 'touchdown') touchdown({ groundSpeed: 60, verticalSpeed: -2 }, state);
    },
    get drawCalls() {
      return (smoke.alive ? 1 : 0) + (glow.alive ? 1 : 0) + (trails.mesh.visible ? 1 : 0) + (debris.mesh.count ? 1 : 0);
    },
    dispose() {
      smoke.dispose();
      glow.dispose();
      trails.dispose();
      debris.dispose();
      for (const m of [smoke.mesh, glow.mesh, trails.mesh, debris.mesh]) m.removeFromParent();
    },
  };
  void _q;
}

// ------------------------------------------------------------------ debris
function createDebris() {
  const N = 30;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.85, metalness: 0.35 });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.name = 'fxDebris';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const P = new Float64Array(N * 3);
  const V = new Float32Array(N * 3);
  const S = new Float32Array(N * 3);
  const axis = [];
  const ang = new Float32Array(N);
  const spin = new Float32Array(N);
  const rest = new Uint8Array(N);
  for (let i = 0; i < N; i++) axis.push(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize());
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const origin = new THREE.Vector3();
  return {
    mesh,
    burst(p, v, s, groundY) {
      origin.copy(p);
      mesh.position.copy(p);
      mesh.updateMatrixWorld();
      mesh.count = N;
      for (let i = 0; i < N; i++) {
        P[i * 3] = rnd(-1, 1) * s;
        P[i * 3 + 1] = rnd(0, 1) * s;
        P[i * 3 + 2] = rnd(-1, 1) * s;
        const dir = new THREE.Vector3(rnd(-1, 1), rnd(0.3, 1.2), rnd(-1, 1)).normalize().multiplyScalar(rnd(6, 22) * Math.sqrt(s));
        V[i * 3] = dir.x + v.x * 0.3;
        V[i * 3 + 1] = dir.y;
        V[i * 3 + 2] = dir.z + v.z * 0.3;
        // torn skin panels and chunks: a few bigger pieces, mostly small, flat sheet metal
        const k = rnd(0.12, 0.55) * Math.sqrt(s) * (i < 3 ? 2.2 : 1);
        S[i * 3] = k * rnd(0.6, 1.8);
        S[i * 3 + 1] = k * rnd(0.05, 0.2);
        S[i * 3 + 2] = k * rnd(0.6, 1.5);
        spin[i] = rnd(2, 9);
        ang[i] = rnd(0, 6);
        rest[i] = 0;
      }
      void groundY;
    },
    clear() {
      mesh.count = 0;
    },
    update(dt, groundHeight) {
      if (!mesh.count || dt <= 0) return;
      for (let i = 0; i < mesh.count; i++) {
        if (!rest[i]) {
          V[i * 3 + 1] -= 9.81 * dt;
          const k = Math.exp(-0.15 * dt);
          V[i * 3] *= k;
          V[i * 3 + 2] *= k;
          P[i * 3] += V[i * 3] * dt;
          P[i * 3 + 1] += V[i * 3 + 1] * dt;
          P[i * 3 + 2] += V[i * 3 + 2] * dt;
          ang[i] += spin[i] * dt;
          const gy = groundHeight(origin.x + P[i * 3], origin.z + P[i * 3 + 2]) - origin.y + S[i * 3 + 1] * 0.5;
          if (P[i * 3 + 1] < gy) {
            P[i * 3 + 1] = gy;
            V[i * 3 + 1] = Math.abs(V[i * 3 + 1]) * 0.3;
            V[i * 3] *= 0.5;
            V[i * 3 + 2] *= 0.5;
            spin[i] *= 0.5;
            if (Math.abs(V[i * 3 + 1]) < 1 && Math.hypot(V[i * 3], V[i * 3 + 2]) < 0.8) rest[i] = 1;
          }
        }
        q.setFromAxisAngle(axis[i], ang[i]);
        pos.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        scl.set(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]);
        m4.compose(pos, q, scl);
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
