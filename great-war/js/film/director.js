// Turns a shot spec into a living scene: actors with action timelines,
// props, effects, lighting, a virtual cinematographer and the grade.
import * as THREE from "../vendor/three.module.min.js";
import { Figure, POSES, BONES } from "./figures.js";
import { defaultGrade } from "./post.js";
import { GRADES } from "./grades.js";
import { inkUniforms } from "./ink.js";
import { clamp, lerp, ease, smoothstep, shake3, noise1, DEG, catmull, hashStr } from "./util.js";
import { SETS } from "./sets.js";
import "./exteriors.js";
import "./nature.js";
import "./rooms.js";
import "./animals.js";
import "./maps.js";
import { PROPS } from "./props.js";
import { FX } from "./fx.js";

// small right-arm gestures while a character speaks, per base pose: [shoulder flex, elbow flex, shoulder out]
// (poses whose forearm is already raised get only a little, so the hand never rises to the face;
// crossed arms, hands behind the back or on the hips get none)
const TALK_ARM = { stand: [-14, -30, -5], attention: [-10, -22, -4], speak: [-6, -12, -4], speak2: [-5, -10, -3], orate: [-8, -8, -10] };
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion();

function blendPose(a, b, w) {
  const out = {};
  for (const n of BONES) {
    const va = a[n] || [0, 0, 0], vb = b[n] || [0, 0, 0];
    out[n] = [lerp(va[0], vb[0], w), lerp(va[1], vb[1], w), lerp(va[2], vb[2], w)];
  }
  out.hipsY = lerp(a.hipsY || 0, b.hipsY || 0, w);
  const ra = a.rootRot || [0, 0, 0], rb = b.rootRot || [0, 0, 0];
  out.rootRot = [lerp(ra[0], rb[0], w), lerp(ra[1], rb[1], w), lerp(ra[2], rb[2], w)];
  return out;
}
const poseOf = (p) => (typeof p === "string" ? POSES[p] || POSES.stand : p || POSES.stand);
const bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u));
const heading = (dx, dz) => Math.atan2(dx, dz);
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

// ------------------------------------------------------------------ Actor
export class Actor {
  constructor(id, look, spec) {
    this.id = id;
    this.fig = new Figure({ id, ...look, ...(spec.look || {}) });
    this.root = this.fig.root;
    this.spec = spec;
    this.seed = (hashStr(id) % 1000) / 100;
    const at = spec.at || [0, 0];
    this.x0 = at[0]; this.z0 = at[1];
    this.y0 = spec.y ?? 0;
    this.face0 = (spec.face ?? 0) * DEG;
    this.scale = spec.scale ?? 1;
    this.visible0 = spec.hidden ? false : true;
    const acts = (spec.acts || []).slice().sort((a, b) => a.t - b.t);
    this.poseKeys = [{ t: -1, pose: spec.pose || "stand", dur: 0 }];
    this.lookKeys = [{ t: -1, target: spec.lookAt ?? null, dur: 0 }];
    this.faceKeys = [];
    this.walks = [];
    this.gestures = [];
    this.vis = [];
    this.attach = spec.attach || null; // { to: propId, seat: [x,y,z] }
    let x = this.x0, z = this.z0, face = this.face0;
    for (const a of acts) {
      if (a.pose) this.poseKeys.push({ t: a.t, pose: a.pose, dur: a.dur ?? 0.7 });
      if (a.walk || a.run) {
        const raw = a.walk || a.run;
        const pts = Array.isArray(raw[0]) ? raw : [raw];
        const all = [[x, z], ...pts];
        let len = 0;
        const cum = [0];
        for (let i = 1; i < all.length; i++) { len += Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]); cum.push(len); }
        const speed = a.speed ?? (a.run ? 3.4 : 1.3);
        const w = { t0: a.t, t1: a.t + len / speed, pts: all, cum, len, speed, run: !!a.run, face0: face };
        this.walks.push(w);
        const n = all.length;
        x = all[n - 1][0]; z = all[n - 1][1];
        face = heading(all[n - 1][0] - all[n - 2][0], all[n - 1][1] - all[n - 2][1]);
        w.faceEnd = face;
      }
      if (a.turn != null) { this.faceKeys.push({ t: a.t, v: a.turn * DEG, dur: a.dur ?? 0.8 }); face = a.turn * DEG; }
      if (a.look !== undefined) this.lookKeys.push({ t: a.t, target: a.look, dur: a.dur ?? 0.6 });
      if (a.gesture) this.gestures.push({ t: a.t, kind: a.gesture, dur: a.dur ?? 1.0 });
      if (a.hide) this.vis.push({ t: a.t, v: false });
      if (a.show) this.vis.push({ t: a.t, v: true });
    }
    this.lastPose = null;
  }

  // Position and facing at time t (walk paths, turns).
  placeAt(t) {
    let x = this.x0, z = this.z0, face = this.face0, walking = 0, dist = 0, run = false;
    // turns and walks applied in chronological order
    const events = [...this.walks.map((w) => ({ t: w.t0, w })), ...this.faceKeys.map((f) => ({ t: f.t, f }))].sort((a, b) => a.t - b.t);
    for (const e of events) {
      if (e.t > t) break;
      if (e.w) {
        const w = e.w;
        const u = Math.min(t, w.t1) - w.t0;
        const d = Math.min(w.len, u * w.speed);
        let i = 1;
        while (i < w.cum.length - 1 && w.cum[i] < d) i++;
        const a = w.pts[i - 1], b = w.pts[i];
        const seg = Math.max(1e-6, w.cum[i] - w.cum[i - 1]);
        const k = clamp((d - w.cum[i - 1]) / seg);
        x = lerp(a[0], b[0], k); z = lerp(a[1], b[1], k);
        const h = heading(b[0] - a[0], b[1] - a[1]);
        const turnIn = smoothstep(0, 0.45, u);
        face = face + angDiff(face, h) * turnIn;
        if (t < w.t1) { walking = smoothstep(0, 0.35, u) * smoothstep(0, 0.35, w.t1 - t); dist = d; run = w.run; }
      } else {
        const f = e.f;
        const k = ease.inOut(clamp((t - f.t) / f.dur));
        face = face + angDiff(face, f.v) * k;
      }
    }
    return { x, z, face, walking, dist, run };
  }

  update(t, ctx) {
    const fig = this.fig;
    let visible = this.visible0;
    for (const v of this.vis) if (v.t <= t) visible = v.v;
    this.root.visible = visible;
    const p = this.placeAt(t);
    if (!this.attach) {
      this.root.position.set(p.x, this.y0 + (ctx.groundY ? ctx.groundY(p.x, p.z) : 0), p.z);
      this.root.rotation.set(0, p.face, 0);
    }
    this.root.scale.setScalar(this.scale);
    // pose blend
    let i = 0;
    while (i < this.poseKeys.length - 1 && this.poseKeys[i + 1].t <= t) i++;
    const cur = this.poseKeys[i], prev = this.poseKeys[Math.max(0, i - 1)];
    const w = cur.dur > 0 ? ease.inOut(clamp((t - cur.t) / cur.dur)) : 1;
    const pose = blendPose(poseOf(prev.pose), poseOf(cur.pose), i === 0 ? 1 : w);
    const poseName = typeof cur.pose === "string" ? cur.pose : "";
    // walk / run cycle
    if (p.walking > 0) {
      // Gait: phase 0 = left foot passing under the body, +90° = left heel strike,
      // 90°…270° = left stance (the leg sweeps back), 270° = left toe-off.
      const run = p.run;
      const stride = run ? 2.3 : 1.45;
      const ph = (p.dist / stride) * Math.PI * 2;
      const W = p.walking;
      const amp = run ? 40 : 24;
      const s = Math.sin(ph), c = Math.cos(ph);
      const leg = (sgn, knee, hip, ank) => {
        const sv = s * sgn, cv = c * sgn;
        pose[hip][0] += -sv * amp * W;
        // swing: knee folds most just after toe-off; stance: a small give after heel strike
        const swing = Math.pow(Math.max(0, cv), 1.25) * (run ? 88 : 52) * smoothstep(-0.2, 0.6, -sv + 0.9);
        const x = (((ph - (sgn > 0 ? Math.PI / 2 : Math.PI * 1.5)) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const give = x < Math.PI / 2 ? Math.sin(2 * x) * (run ? 18 : 12) : 0;
        pose[knee][0] += (swing + give + 3) * W;
        // ankle: toes up at heel strike, push off at toe-off, clear the ground in swing
        pose[ank][0] += (-9 * sv + 10 * Math.max(0, -cv) * Math.max(0, -sv) - 6 * Math.max(0, cv)) * W;
      };
      leg(1, "knL", "hipL", "anL");
      leg(-1, "knR", "hipR", "anR");
      if (!["rifle_port", "shoulder_arms", "rifle_charge", "carry", "read", "binoculars", "sit_car"].includes(poseName)) {
        const armA = run ? 36 : 16;
        pose.shL[0] += s * armA * W; pose.shR[0] += -s * armA * W;
        pose.elL[0] += -((run ? 70 : 10) + (run ? 10 : 12) * Math.max(0, -s)) * W;
        pose.elR[0] += -((run ? 70 : 10) + (run ? 10 : 12) * Math.max(0, s)) * W;
        pose.shL[2] += 3 * W; pose.shR[2] -= 3 * W;
      }
      // pelvis turns with the forward leg and drops on the swing side; the chest counter-turns
      pose.hips[1] += s * (run ? 7 : 5) * W; pose.chest[1] += -s * (run ? 6 : 4) * W;
      pose.hips[2] += c * 3.2 * W; pose.chest[2] += -c * 1.8 * W;
      pose.spine[0] += (run ? 13 : 2.5) * W;
      pose.head[0] += (run ? -8 : -1.5) * W;
      // double bounce per stride: lowest just after each heel strike
      pose.hipsY += (0.016 * Math.cos(2 * ph + 0.5) - 0.012) * W - (run ? 0.045 : 0) * W;
    }
    // breathing and idle sway
    const br = Math.sin(t * 1.5 + this.seed);
    pose.chest[0] += br * 0.9;
    pose.shL[2] += br * 0.6; pose.shR[2] -= br * 0.6;
    pose.hips[2] += Math.sin(t * 0.45 + this.seed) * 1.1 * (1 - p.walking);
    pose.spine[2] -= Math.sin(t * 0.45 + this.seed) * 0.7 * (1 - p.walking);
    // talking
    const talk = ctx.speaking ? ctx.speaking(this.id, t) : 0;
    if (talk > 0) {
      pose.head[0] += (Math.sin(t * 4.3 + this.seed) * 2.2 + Math.sin(t * 7.1) * 1.1) * talk;
      pose.head[1] += Math.sin(t * 1.3 + this.seed) * 3 * talk;
      const arm = TALK_ARM[poseName];
      if (arm && p.walking < 0.5) {
        const gsw = 0.5 + 0.5 * Math.sin(t * 1.1 + this.seed * 2);
        pose.shR[0] += arm[0] * gsw * talk; pose.elR[0] += arm[1] * gsw * talk; pose.shR[2] += arm[2] * gsw * talk;
      }
    }
    // gestures
    for (const g of this.gestures) {
      const u = (t - g.t) / g.dur;
      if (u < 0 || u > 1) continue;
      if (g.kind === "nod") pose.head[0] += 14 * bump(u) + 6 * bump(Math.min(1, u * 2));
      if (g.kind === "shake") pose.head[1] += 16 * Math.sin(u * Math.PI * 6) * (1 - u);
      if (g.kind === "flinch") { pose.chest[0] -= 10 * bump(u); pose.head[0] -= 12 * bump(u); }
      if (g.kind === "sigh") { pose.chest[0] += 6 * bump(u); pose.head[0] += 10 * bump(u); }
    }
    // look-at
    let li = 0;
    while (li < this.lookKeys.length - 1 && this.lookKeys[li + 1].t <= t) li++;
    const lk = this.lookKeys[li];
    const lw = lk.dur > 0 ? ease.inOut(clamp((t - lk.t) / lk.dur)) : 1;
    const lookNow = this.lookAngles(lk.target, ctx);
    const lookPrev = li > 0 ? this.lookAngles(this.lookKeys[li - 1].target, ctx) : null;
    // weight of "looking" (blend in/out when targets appear/disappear)
    const wNow = lookNow ? 1 : 0, wPrev = lookPrev ? 1 : 0;
    const lwt = lerp(wPrev, wNow, lw);
    if (lwt > 0) {
      const yaw = lerp(lookPrev ? lookPrev[0] : (lookNow ? lookNow[0] : 0), lookNow ? lookNow[0] : (lookPrev ? lookPrev[0] : 0), lw);
      const pitch = lerp(lookPrev ? lookPrev[1] : (lookNow ? lookNow[1] : 0), lookNow ? lookNow[1] : (lookPrev ? lookPrev[1] : 0), lw);
      const lean = pose.spine[0] + pose.chest[0];
      const want = pitch - lean;
      pose.neck[0] = lerp(pose.neck[0], want * 0.4, lwt); pose.head[0] = lerp(pose.head[0], want * 0.6, lwt);
      pose.neck[1] = lerp(pose.neck[1], yaw * 0.4, lwt); pose.head[1] = lerp(pose.head[1], yaw * 0.6, lwt);
    }
    fig.writePose(pose);
  }

  lookAngles(target, ctx) {
    if (target == null) return null;
    let tp = null;
    if (Array.isArray(target)) tp = V2.set(target[0], target[1], target[2]);
    else if (target === "camera") tp = ctx.camera.getWorldPosition(V2);
    else tp = ctx.pointOf(target, V2);
    if (!tp) return null;
    const hx = this.root.position.x, hz = this.root.position.z, hy = this.root.position.y + 1.62 * this.fig.k * this.scale;
    const dx = tp.x - hx, dy = tp.y - hy, dz = tp.z - hz;
    const f = this.root.rotation.y;
    const lx = dx * Math.cos(-f) + dz * Math.sin(-f);
    const lz = -dx * Math.sin(-f) + dz * Math.cos(-f);
    const yaw = clamp(Math.atan2(lx, lz) / DEG, -75, 75);
    const pitch = clamp(-Math.atan2(dy, Math.hypot(lx, lz)) / DEG, -30, 35);
    return [yaw, pitch];
  }

  // eye level, following the head's tilt (a bowed head moves the point forward and down, so close-ups
  // and eyelines find the face rather than the crown)
  headPos(out) {
    const b = this.fig.bones.head, s = this.fig.k * this.scale;
    b.getWorldPosition(out);
    b.getWorldQuaternion(Q);
    return out.add(V.set(0, 0.07 * s, 0.02 * s).applyQuaternion(Q));
  }
  chestPos(out) { return this.fig.bones.chest.getWorldPosition(out).add(V.set(0, 0.12 * this.fig.k * this.scale, 0)); }
}

// ------------------------------------------------------------------ camera
const FRAME = { ecu: 0.2, closeup: 0.36, medium: 1.05, cowboy: 1.5, full: 2.3, wide: 6.5, vista: 22 };

function makeCamera(spec, ctx) {
  const cam = spec || {};
  const fovDefault = cam.fov ?? ({ ecu: 22, closeup: 26, medium: 30, cowboy: 32, full: 34, wide: 36, vista: 38 }[cam.type] ?? 34);
  const target = new THREE.Vector3(), pos = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  return {
    fov: fovDefault,
    focusTarget: cam.focus ?? cam.on ?? null,
    aperture: cam.aperture ?? ({ ecu: 1.3, closeup: 1.0, medium: 0.6, cowboy: 0.45, full: 0.3 }[cam.type] ?? 0),
    update(t, dur, camera) {
      const u = clamp(t / Math.max(0.01, dur));
      const e = (ease[cam.ease || "inOut"] || ease.inOut)(u);
      let fov = fovDefault;
      if (cam.keys) {
        // explicit keyframes: [{t, pos, look, fov}]
        const ks = cam.keys;
        const times = ks.map((k) => k.t);
        let i = 0;
        while (i < ks.length - 1 && times[i + 1] <= t) i++;
        const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
        const k = b === a ? 0 : (ease[cam.ease || "inOut"] || ease.inOut)(clamp((t - a.t) / Math.max(1e-3, b.t - a.t)));
        if (cam.spline && ks.length > 2) {
          const pts = ks.map((kk) => kk.pos), looks = ks.map((kk) => kk.look);
          const gu = clamp((t - ks[0].t) / Math.max(1e-3, ks[ks.length - 1].t - ks[0].t));
          const gue = (ease[cam.ease || "inOut"] || ease.inOut)(gu);
          pos.set(...catmull(pts, gue)); target.set(...catmull(looks, gue));
        } else {
          pos.set(lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k));
          const la = a.look, lb = b.look;
          const ra = typeof la === "string" ? ctx.pointOf(la, tmp).toArray() : la;
          const rb = typeof lb === "string" ? ctx.pointOf(lb, tmp).toArray() : lb;
          target.set(lerp(ra[0], rb[0], k), lerp(ra[1], rb[1], k), lerp(ra[2], rb[2], k));
        }
        fov = lerp(a.fov ?? fovDefault, b.fov ?? a.fov ?? fovDefault, k);
      } else {
        // framed shot on a subject
        const on = cam.on;
        const part = cam.part || (cam.type === "closeup" || cam.type === "ecu" ? "head" : cam.type === "medium" ? "chest" : "body");
        const sp = ctx.pointOf(on, tmp, part) || tmp.set(0, 1.4, 0);
        const subjFace = ctx.facingOf(on) ?? 0;
        const frameH = cam.frame ?? FRAME[cam.type] ?? 2.3;
        let dist = cam.dist ?? (frameH / 2) / Math.tan((fov * DEG) / 2);
        let ang = (cam.angle ?? 20) * DEG;
        let elev = (cam.elev ?? (cam.type === "wide" || cam.type === "vista" ? 12 : 2)) * DEG;
        let lookOff = cam.lookOff ? tmp2.set(...cam.lookOff) : tmp2.set(0, 0, 0);
        const mv = cam.move || "static";
        const amt = cam.amount ?? 1;
        if (mv === "push") dist *= lerp(1.28, 0.88, e * amt + (1 - amt) * 0.5);
        if (mv === "pull") dist *= lerp(0.88, 1.3, e * amt + (1 - amt) * 0.5);
        if (mv === "orbit") ang += lerp(-0.5, 0.5, e) * (cam.arc ?? 60) * DEG;
        if (mv === "drift") ang += lerp(-0.5, 0.5, e) * 10 * DEG * amt;
        if (mv === "rise") elev += lerp(-8, 14, e) * DEG * amt;
        if (mv === "descend") elev += lerp(14, -6, e) * DEG * amt;
        let wx = sp.x, wy = sp.y, wz = sp.z;
        if (cam.type === "ots" && cam.from) {
          // over the shoulder of `from`, looking at `on`
          const fp = ctx.pointOf(cam.from, new THREE.Vector3(), "head");
          const dx = sp.x - fp.x, dz = sp.z - fp.z, dl = Math.hypot(dx, dz) || 1;
          const side = cam.side === "left" ? 1 : -1;
          pos.set(fp.x - (dx / dl) * 0.75 + (dz / dl) * 0.38 * side, fp.y + 0.1, fp.z - (dz / dl) * 0.75 - (dx / dl) * 0.38 * side);
          target.set(sp.x, sp.y - 0.02, sp.z);
          if (mv === "push") pos.lerp(target, 0.12 * e);
        } else if (cam.type === "two" && cam.with) {
          const bp = ctx.pointOf(cam.with, new THREE.Vector3(), part);
          const mx = (sp.x + bp.x) / 2, my = (sp.y + bp.y) / 2, mz = (sp.z + bp.z) / 2;
          const span = Math.hypot(sp.x - bp.x, sp.z - bp.z);
          const d2 = Math.max(dist, (span * 0.8 + 0.8) / Math.tan((fov * DEG) / 2) * 0.62);
          const base = Math.atan2(bp.x - sp.x, bp.z - sp.z) + Math.PI / 2 + ang;
          pos.set(mx + Math.sin(base) * d2 * Math.cos(elev), my + Math.sin(elev) * d2 + (cam.lift ?? 0), mz + Math.cos(base) * d2 * Math.cos(elev));
          target.set(mx, my, mz);
        } else {
          const base = subjFace + ang;
          pos.set(wx + Math.sin(base) * dist * Math.cos(elev), wy + Math.sin(elev) * dist + (cam.lift ?? 0), wz + Math.cos(base) * dist * Math.cos(elev));
          target.set(wx, wy, wz);
          if (mv === "truck") { const s = lerp(-0.5, 0.5, e) * (cam.span ?? 1.2); pos.x += Math.cos(base) * s; pos.z -= Math.sin(base) * s; target.x += Math.cos(base) * s * 0.6; target.z -= Math.sin(base) * s * 0.6; }
          if (mv === "pan" && cam.panFrom) { const pf = ctx.pointOf(cam.panFrom, new THREE.Vector3(), part); target.lerpVectors(pf, target, e); }
        }
        target.add(lookOff);
        if (cam.minY != null) pos.y = Math.max(pos.y, cam.minY);
        if (mv === "zoom") fov = lerp(fov * 1.25, fov * 0.85, e);
      }
      if (ctx.set && ctx.set.camBounds) {
        const [b0, b1] = ctx.set.camBounds;
        pos.set(clamp(pos.x, b0[0], b1[0]), clamp(pos.y, b0[1], b1[1]), clamp(pos.z, b0[2], b1[2]));
      }
      camera.position.copy(pos);
      camera.lookAt(target);
      // handheld shake + impulses
      const sk = (cam.shake ?? 0.12) + (ctx.shakeAt ? ctx.shakeAt(t) : 0);
      if (sk > 0) {
        const s = shake3(t * 1.6, 3.7);
        camera.rotateX(s[0] * 0.006 * sk * 4);
        camera.rotateY(s[1] * 0.006 * sk * 4);
        camera.rotateZ(s[2] * 0.004 * sk * 4);
      }
      if (cam.roll) camera.rotateZ(cam.roll * DEG);
      camera.fov = fov;
      camera.updateProjectionMatrix();
    },
  };
}

// props that follow the ground themselves (or float, sail or fly)
const SELF_GROUNDED = new Set(("crowd wirebelt wire tree tent cross headstone grave a7v aircraft albatros ambulance armouredcar " +
  "armouredtrain be2c biplane bleriot camel car caravan carriage cart cavalry fieldkitchen fokker gotha hearse herd horse landau " +
  "limber limousine locomotive lorry mule ox oxcart railcar railway renault sopwith staffcar tank taxi train triplane wagon " +
  "whippet zeppelin boat mine ship tow searchlight bridge mapsheet wallmap").split(" "));

// ------------------------------------------------------------------ shot
export function buildShot(film, spec, opts = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, opts.aspect || 2.39, 0.05, 900);
  camera.layers.enable(1);
  const ctx = { camera, film, spec, actors: new Map(), props: new Map(), impulses: [], flashes: [], lang: opts.lang || "en" };
  const setSpec = { ...(spec.set || { type: "void" }) };
  const set = (SETS[setSpec.type] || SETS.void)(setSpec, ctx);
  scene.add(set.group);
  if (set.background) scene.background = set.background;
  if (set.fog) scene.fog = set.fog;
  ctx.set = set;
  ctx.groundY = set.groundY || null;
  // sets with long vistas (sea, mountains) can extend the camera's clip range
  if (set.far || set.near) { camera.far = set.far || camera.far; camera.near = set.near || camera.near; camera.updateProjectionMatrix(); }
  // actors
  for (const a of spec.actors || []) {
    const look = { ...(film.cast?.[a.id] || {}), ...(a.as ? film.cast?.[a.as] : {}) };
    const actor = new Actor(a.id, look, a);
    ctx.actors.set(a.id, actor);
    scene.add(actor.root);
  }
  // props
  for (const p of spec.props || []) {
    const make = PROPS[p.type];
    if (!make) { console.warn("unknown prop", p.type); continue; }
    const prop = make(p, ctx);
    // on open terrain (sets that ask for it), stand props on the ground under them unless they
    // place themselves (vehicles, animals, crowds, wire, trees, graves) or give their own y
    if (set.groundProps && ctx.groundY && p.y == null && Array.isArray(p.at) && p.at.length === 2 && !SELF_GROUNDED.has(p.type) && prop.object) {
      prop.object.position.y += ctx.groundY(p.at[0], p.at[1]);
    }
    // on: "<propId>" — rest on another prop's top surface (a document on a desk, a lamp on a table)
    if (p.on && p.y == null && prop.object) {
      const base = ctx.props.get(p.on);
      // (1 cm clear of the top's surface: desk tops carry leather or cloth a few millimetres thick)
      if (base && base.top != null) prop.object.position.y = base.object.position.y + base.top + (p.lift ?? 0.01);
    }
    prop.id = p.id || p.type + ctx.props.size;
    prop.spec = p;
    ctx.props.set(prop.id, prop);
    scene.add(prop.object);
  }
  // actors riding props (seats in cars, carriages, boats)
  for (const a of spec.actors || []) {
    if (!a.attach) continue;
    const actor = ctx.actors.get(a.id), prop = ctx.props.get(a.attach.to);
    if (actor && prop) {
      scene.remove(actor.root);
      (prop.seatParent || prop.object).add(actor.root);
      const s = a.attach.seat || [0, 0, 0];
      actor.root.position.set(s[0], s[1], s[2]);
      actor.root.rotation.set(0, (a.attach.face ?? 0) * DEG, 0);
    }
  }
  // cinematographer's lights: a shadowed key on the subject and an optional back light
  const keys = [];
  const camSpec = spec.cam || {};
  const keySpec = spec.key === false ? null : (spec.key || ((["closeup", "ecu", "medium", "cowboy", "ots", "two"].includes(camSpec.type) && camSpec.on) ? { on: camSpec.on } : null));
  if (keySpec) {
    const sl = new THREE.SpotLight(keySpec.color ?? set.keyColor ?? 0xffd6a8, keySpec.power ?? set.keyPower ?? 10, 12, keySpec.cone ?? 0.5, 0.6, 1.6);
    sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -0.0008; sl.shadow.normalBias = 0.01;
    sl.shadow.camera.near = 0.3; sl.shadow.camera.far = 14;
    scene.add(sl, sl.target);
    keys.push({ light: sl, spec: keySpec });
    if (keySpec.back !== false) {
      const bl = new THREE.SpotLight(keySpec.backColor ?? set.backColor ?? 0x9ab4ff, keySpec.backPower ?? set.backPower ?? 6, 10, 0.4, 0.5, 1.6);
      scene.add(bl, bl.target);
      keys.push({ light: bl, spec: keySpec, back: true });
    }
  }
  // exposure: meter the light on the subject once (at mid-shot), scale the ink light levels so the
  // key side reads at a fixed level, and top up the fill so shadows keep a set ratio to the key
  let metered = false;
  const meter = (updateAt) => {
    metered = true;
    updateAt(dur * 0.5);
    const on = camSpec.on || (spec.actors && spec.actors[0] && spec.actors[0].id);
    // metering point: the set's, else the subject's head, else a point ahead of the camera
    // (not the origin, which may be inside a hull or a wall)
    // (the first surface the camera looks at, pulled back a little toward the camera; at most 12 m)
    const ahead = () => {
      camera.updateMatrixWorld(true);
      const o = camera.getWorldPosition(new THREE.Vector3()), f = camera.getWorldDirection(new THREE.Vector3());
      const rc = new THREE.Raycaster(o, f, 0.1, camSpec.dist ?? 12);
      const meshes = [];
      scene.traverse((m) => { if (m.isMesh && m.visible && m.layers.test(camera.layers) && !m.isInstancedMesh) meshes.push(m); });
      const hit = rc.intersectObjects(meshes, false)[0];
      const d = hit ? Math.max(0.1, hit.distance - 0.15) : (camSpec.dist ?? 12);
      return f.multiplyScalar(d).add(o);
    };
    const P = set.meterPoint ? new THREE.Vector3(...set.meterPoint) : (on && ctx.pointOf(on, new THREE.Vector3(), "head")) || ahead();
    const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const occluders = [];
    const skip = on ? ctx.actors.get(on)?.root : null;
    scene.traverse((o) => { if (o.isMesh && o.castShadow && o.visible && o.layers.test(camera.layers)) { let p = o, own = false; while (p) { if (p === skip) { own = true; break; } p = p.parent; } if (!own) occluders.push(o); } });
    const ray = new THREE.Raycaster();
    const blocked = (dir, far) => { ray.set(P, dir); ray.far = far; ray.near = 0.05; return ray.intersectObjects(occluders, false).length > 0; };
    let eKey = 0, eFill = 0, eOther = 0;
    const lp = new THREE.Vector3(), tp = new THREE.Vector3(), d = new THREE.Vector3();
    scene.traverse((o) => {
      if (!o.isLight || !o.visible) return;
      // sets can keep a light out of the metering (userData.noMeter), e.g. a sun grazing a head
      if (o.userData.noMeter) return;
      const I = o.intensity * lum(o.color);
      if (o.isHemisphereLight) { eFill += o.intensity * (lum(o.color) + lum(o.groundColor)) * 0.5; return; }
      if (o.isAmbientLight) { eFill += I; return; }
      o.getWorldPosition(lp);
      let e = 0;
      if (o.isDirectionalLight) {
        o.target.getWorldPosition(tp);
        d.subVectors(lp, tp).normalize();
        e = blocked(d, 60) ? 0 : I;
      } else {
        d.subVectors(lp, P);
        const dist = d.length();
        d.normalize();
        let att = 1 / Math.max(dist * dist, 0.01);
        if (o.distance > 0) att *= Math.pow(clamp(1 - Math.pow(dist / o.distance, 4)), 2);
        if (o.isSpotLight) { o.target.getWorldPosition(tp); const ax = tp.sub(lp).normalize(); if (-d.dot(ax) < Math.cos(o.angle)) att = 0; }
        e = att > 0 && !blocked(d, dist - 0.1) ? I * att : 0;
      }
      if (e > eKey) { eOther += eKey; eKey = e; } else eOther += e;
    });
    eFill += eOther * 0.35;
    const time = setSpec.time || (set.night ? "night" : "day");
    const interior = setSpec.type === "room";
    const want = spec.fill ?? setSpec.fill ?? set.fill ?? (time === "night" ? (interior ? 0.09 : 0.12) : time === "dusk" || time === "dawn" ? 0.17 : interior ? 0.2 : 0.28);
    const ref = Math.max(eKey, eFill * 1.6, 1e-3);
    if (eFill < want * ref && spec.fill !== 0) {
      const night = time === "night";
      const h = new THREE.HemisphereLight(night ? 0x6a7aa8 : time === "dusk" ? 0x9c9690 : 0xc8c8c4, night ? 0x1a1816 : 0x5a4e40, 1);
      h.intensity = (want * ref - eFill) / ((lum(h.color) + lum(h.groundColor)) * 0.5);
      scene.add(h);
      eFill = want * ref;
    }
    autoScale = clamp((1.1 * Math.PI) / Math.max(eKey, eFill * 1.6, 1e-3), 0.15, 8);
  };
  let autoScale = 1;

  // effects
  const fx = [];
  for (const f of [...(set.fx || []), ...(spec.fx || [])]) {
    const make = FX[f.type];
    if (!make) { console.warn("unknown fx", f.type); continue; }
    const e = make(f, ctx);
    fx.push(e);
    if (e.object) scene.add(e.object);
  }
  // lookup helpers
  ctx.pointOf = (id, out = new THREE.Vector3(), part = "head") => {
    if (Array.isArray(id)) return out.set(id[0], id[1], id[2]);
    const a = ctx.actors.get(id);
    if (a) return part === "head" ? a.headPos(out) : part === "chest" ? a.chestPos(out) : a.root.getWorldPosition(out).add(V.set(0, 0.95 * a.fig.k * a.scale, 0));
    const p = ctx.props.get(id);
    if (p) { p.object.getWorldPosition(out); if (p.focus) out.add(V.set(...p.focus)); return out; }
    if (set.anchors && set.anchors[id]) return out.set(...set.anchors[id]);
    return null;
  };
  ctx.facingOf = (id) => {
    const a = ctx.actors.get(id);
    if (a) { a.root.getWorldQuaternion(Q); V.set(0, 0, 1).applyQuaternion(Q); return Math.atan2(V.x, V.z); }
    const p = ctx.props.get(id);
    if (p) { p.object.getWorldQuaternion(Q); V.set(0, 0, 1).applyQuaternion(Q); return Math.atan2(V.x, V.z) + (p.faceOffset || 0); }
    return 0;
  };
  const subs = spec.subs || [];
  ctx.speaking = (id, t) => {
    let s = 0;
    for (const sub of subs) if (sub.who === id && t >= sub.t && t <= sub.t + sub.d) s = Math.max(s, smoothstep(sub.t, sub.t + 0.25, t) * smoothstep(sub.t + sub.d, sub.t + sub.d - 0.3, t));
    return s;
  };
  ctx.shakeAt = (t) => {
    let s = 0;
    for (const im of ctx.impulses) { const u = t - im.t; if (u >= 0 && u < im.d) s += im.a * Math.exp(-u * 4) * (1 - u / im.d); }
    return s;
  };
  const rig = makeCamera(spec.cam, ctx);
  const gradeBase = { ...defaultGrade, ...(GRADES[spec.grade || set.grade || film.grade] || {}), ...(set.gradeOverride || {}), ...(spec.gradeOverride || {}) };
  const grade = { ...gradeBase };
  const rimWorld = new THREE.Vector3(...(set.rimDir || [-0.5, 0.35, -0.7])).normalize();
  const rimColor = new THREE.Color(...(set.rimColor || [0.55, 0.64, 0.85]));
  const dur = spec.dur || 6;

  function update(t) {
    if (!metered && spec.meter !== false) meter(update);
    set.update && set.update(t, ctx);
    for (const p of ctx.props.values()) p.update && p.update(t, ctx);
    for (const a of ctx.actors.values()) a.update(t, ctx);
    scene.updateMatrixWorld(true);
    rig.update(t, dur, camera);
    camera.updateMatrixWorld(true);
    // second pass so looks at the camera / moving subjects use this frame's positions
    for (const a of ctx.actors.values()) a.update(t, ctx);
    scene.updateMatrixWorld(true);
    rig.update(t, dur, camera);
    // on open terrain never let the camera sink into the ground (hand-made keys use absolute y)
    if ((set.groundProps || set.clampCamera) && ctx.groundY) {
      const gy = ctx.groundY(camera.position.x, camera.position.z) + 0.3;
      if (camera.position.y < gy) camera.position.y = gy;
    }
    camera.updateMatrixWorld(true);
    // late hooks: sets and props that depend on where the camera is this frame (level of detail,
    // clearing furniture out of the lens)
    if (set.late) set.late(t, ctx, camera);
    for (const p of ctx.props.values()) p.late && p.late(t, ctx, camera);
    for (const k of keys) {
      const on = k.spec.on || camSpec.on;
      const hp = ctx.pointOf(on, V2, "head");
      if (!hp) continue;
      // key from the side opposite the camera (short lighting), 35-45 degrees above
      const cx = camera.position.x - hp.x, cz = camera.position.z - hp.z;
      const camAng = Math.atan2(cx, cz);
      const side = k.spec.side === "left" ? -1 : k.spec.side === "right" ? 1 : -1;
      const a = k.back ? camAng + Math.PI - side * 0.75 : camAng + side * (k.spec.angle ?? 50) * DEG;
      const el = (k.back ? 25 : (k.spec.elev ?? 40)) * DEG;
      const d = k.back ? 3.2 : 2.6;
      k.light.position.set(hp.x + Math.sin(a) * Math.cos(el) * d, hp.y + Math.sin(el) * d, hp.z + Math.cos(a) * Math.cos(el) * d);
      k.light.target.position.copy(hp);
      k.light.target.updateMatrixWorld();
    }
    for (const e of fx) e.update && e.update(t, ctx);
    // per-frame ink uniforms
    inkUniforms.uRimDir.value.copy(rimWorld).transformDirection(camera.matrixWorldInverse);
    inkUniforms.uRimColor.value.copy(rimColor);
    inkUniforms.uRimAmt.value = spec.rimAmt ?? set.rimAmt ?? 0.8;
    inkUniforms.uShadowCut.value = spec.shadowCut ?? set.shadowCut ?? 0.16;
    inkUniforms.uHatchAmt.value = set.hatchAmt ?? 0.75;
    inkUniforms.uLightScale.value = (spec.lightScale ?? set.lightScale ?? 1) * (spec.meter === false ? 1 : autoScale) * (spec.exposure ?? 1);
    inkUniforms.uDebugL.value = (typeof location !== 'undefined' && location.search.includes('debugL')) ? 1 : 0;
    // depth of field follows the focus subject
    Object.assign(grade, gradeBase);
    if (rig.aperture > 0 && rig.focusTarget != null) {
      const fp = ctx.pointOf(rig.focusTarget, V2, "head");
      if (fp) { grade.focus = camera.position.distanceTo(fp); grade.aperture = rig.aperture; }
    }
    if (set.raysAt) {
      const r = set.raysAt(t, camera);
      if (r) { grade.rays = r.amount; grade.raysPos = r.pos; }
    }
    // explosion / muzzle flash exposure pops
    let flash = 0;
    for (const f of ctx.flashes) { const u = t - f.t; if (u >= 0 && u < f.d) flash = Math.max(flash, f.a * Math.exp(-u * 9)); }
    grade.exposure = gradeBase.exposure * (1 + flash);
  }

  function dispose() {
    scene.traverse((o) => {
      if (o.isMesh || o.isPoints || o.isLine) {
        if (o.geometry && !o.geometry.userData.shared && !o.geometry.userData.cached) o.geometry.dispose();
      }
    });
  }

  return { scene, camera, grade, update, dispose, spec, dur, ctx };
}
