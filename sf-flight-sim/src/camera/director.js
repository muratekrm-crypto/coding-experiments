// Replay "director": plans cinematic cuts over the recorded window (it knows the future path, so
// fly-by cameras are placed exactly where the aircraft will pass) and renders them.
// Shots: chase, flyby (static, placed on the future path), tower/vista, orbit, low side camera.
// A crash gets a dedicated wide static shot that holds on the fireball; touchdowns get a low
// runway-side camera.
import * as THREE from 'three';
import { ChaseMode, TowerMode, visibility, lineOfSight } from './modes.js';
import { Spring, VecSpring, clamp } from './spring.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _v = new THREE.Vector3();

export class ReplayDirector {
  constructor() {
    this.shots = [];
    this.index = -1;
    this.chase = new ChaseMode();
    this.tower = new TowerMode();
    this.look = new VecSpring();
    this.fov = new Spring(40);
    this.orbitAngle = 0;
    this.manualNext = false;
  }

  /**
   * Plans shots for buffer window [t0, t1]. rig: current rig (groundHeight, info).
   */
  plan(buffer, rig) {
    const t0 = buffer.startTime;
    const t1 = buffer.endTime;
    const info = rig.info;
    const R = info.radius;
    const shots = [];
    const crashT = buffer.findFlagRise('crashed', t0, t1);
    const crashedAtStart = !!buffer.sample(t0, rig.scratchState).crashed;
    const touchdowns = buffer.events.filter((e) => e.type === 'touchdown' && e.t >= t0 && e.t <= t1).map((e) => e.t);
    const end = crashT ?? t1;
    // special shots first
    const special = [];
    if (crashT != null && !crashedAtStart) {
      // hold on the impact: start earlier in clear air, later in fog (the aircraft only emerges
      // from the murk a moment before it hits)
      buffer.positionAt(crashT, _a);
      buffer.velocityAt(Math.max(t0, crashT - 0.5), _b);
      const lead = Math.min(4.5, Math.max(1.8, (visibility(rig, _a) * 0.6) / Math.max(_b.length(), 10)));
      special.push({ type: 'crash', start: Math.max(t0, crashT - lead), end: t1 + 3, focus: crashT });
    }
    for (const td of touchdowns) if (!crashT || td < crashT - 5) special.push({ type: 'low', start: Math.max(t0, td - 3.5), end: Math.min(end, td + 3), focus: td });
    special.sort((a, b) => a.start - b.start);
    // fill the gaps with a rotating sequence
    const seq = ['chase', 'flyby', 'tower', 'orbit', 'flyby', 'chase', 'low'];
    let k = Math.floor(Math.random() * 3);
    let t = t0;
    const fill = (until) => {
      while (until - t > 1.5) {
        let len = 4 + Math.random() * 2.5;
        if (until - t - len < 2.5) len = until - t;
        shots.push({ type: seq[k++ % seq.length], start: t, end: t + len });
        t += len;
      }
      if (until > t && shots.length) shots[shots.length - 1].end = until;
      t = until;
    };
    for (const s of special) {
      if (s.start < t) s.start = t;
      if (s.end <= s.start + 1) continue;
      fill(s.start);
      shots.push(s);
      t = s.end;
    }
    fill(Math.max(t, t1 + 3));
    // resolve static camera positions from the recorded path; a camera that cannot see the
    // aircraft (hill in between) is raised, and failing that the shot becomes a chase shot
    for (const s of shots) {
      const tf = s.focus ?? (s.start + s.end) / 2;
      buffer.positionAt(tf, _a);
      // fog: keep cameras within ~30 % of the visibility at the aircraft; no distant vistas
      const vis = visibility(rig, _a);
      this.maxStatic = Math.max(25, vis * 0.3);
      if (s.type === 'tower' && vis < 4000) s.type = 'orbit';
      this._resolve(s, buffer, rig, R);
      if (!s.pos) continue;
      // the camera site itself may sit deeper in the fog: pull it in toward the aircraft
      const vc = visibility(rig, s.pos);
      const lim = Math.max(25, Math.min(vis, vc) * 0.3);
      const d = s.pos.distanceTo(_a);
      if (d > lim) s.pos.lerpVectors(_a, s.pos, lim / d);
      let ok = lineOfSight(rig, s.pos, _a);
      for (let k = 0; k < 3 && !ok; k++) {
        s.pos.y += R * 2 + 15;
        ok = lineOfSight(rig, s.pos, _a);
      }
      if (!ok) {
        s.type = 'chase';
        s.pos = null;
      }
    }
    this.shots = shots;
    this.index = -1;
    return shots;
  }

  _resolve(s, buffer, rig, R) {
    const gh = rig.groundHeight;
    if (s.type === 'flyby' || s.type === 'low') {
      // stand where the aircraft will be ~60 % into the shot, off to one side
      const tf = s.focus ?? s.start + (s.end - s.start) * 0.6;
      buffer.positionAt(tf, _a);
      buffer.velocityAt(tf, _b);
      const sp = _b.length();
      const fwd = sp > 1 ? _b.clone().divideScalar(sp) : new THREE.Vector3(0, 0, -1);
      const side = new THREE.Vector3().crossVectors(fwd, UP);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      const sgn = Math.random() < 0.5 ? -1 : 1;
      const lateral = Math.min(this.maxStatic ?? 1e9, s.type === 'low' ? R * 2.2 + 18 : R * 1.2 + 6 + sp * 0.05);
      const pos = _a.clone().addScaledVector(side, sgn * lateral).addScaledVector(fwd, s.type === 'low' ? R * 1.5 : sp * 0.35);
      const g = gh(pos.x, pos.z);
      pos.y = s.type === 'low' ? Math.max(g, 0) + 1.3 : Math.max(pos.y + (Math.random() - 0.3) * R * 0.8, g + 1.5);
      s.pos = pos;
    } else if (s.type === 'crash') {
      buffer.positionAt(s.focus, _a);
      buffer.velocityAt(Math.max(s.start, s.focus - 1.5), _b);
      _b.y = 0;
      const sp = _b.length();
      const fwd = sp > 1 ? _b.clone().divideScalar(sp) : new THREE.Vector3(0, 0, -1);
      const side = new THREE.Vector3().crossVectors(fwd, UP).normalize();
      const dist = Math.min(this.maxStatic ?? 1e9, R * 7 + 40);
      const pos = _a.clone().addScaledVector(side, (Math.random() < 0.5 ? -1 : 1) * dist).addScaledVector(fwd, dist * 0.35);
      const g = gh(pos.x, pos.z);
      pos.y = Math.max(pos.y + R * 0.6, Math.max(g, 0) + 2);
      s.pos = pos;
    } else if (s.type === 'orbit') {
      s.angle0 = Math.random() * Math.PI * 2;
      s.dir = Math.random() < 0.5 ? -1 : 1;
    }
  }

  /** Skips to the next planned shot (C during replay). */
  next() {
    this.manualNext = true;
  }

  update(rig, dt, t) {
    const shots = this.shots;
    if (!shots.length) return;
    let i = shots.findIndex((s) => t >= s.start && t < s.end);
    if (i < 0) i = t < shots[0].start ? 0 : shots.length - 1;
    if (this.manualNext) {
      this.manualNext = false;
      const s = shots[this.index] ?? shots[i];
      // rotate this shot's type to show something different
      const types = ['chase', 'flyby', 'tower', 'orbit', 'low'];
      s.type = types[(types.indexOf(s.type) + 1) % types.length];
      this._resolve(s, rig.buffer, rig, rig.info.radius);
      this.index = -1;
    }
    const cut = i !== this.index || rig.snap;
    this.index = i;
    const s = shots[i];
    const R = rig.info.radius;
    const out = rig.out;
    out.cut = cut;
    out.quat = null;
    out.roll = 0;
    out.avoid = false;
    out.clearance = 1.2;
    out.near = 0.3;
    switch (s.type) {
      case 'chase': {
        const snap = rig.snap;
        rig.snap = snap || cut;
        this.chase.update(rig, dt);
        rig.snap = snap;
        return;
      }
      case 'tower': {
        const snap = rig.snap;
        rig.snap = snap || cut;
        if (cut) this.tower.reset();
        this.tower.update(rig, dt);
        rig.snap = snap;
        return;
      }
      case 'orbit': {
        const u = (t - s.start) / Math.max(s.end - s.start, 0.1);
        const ang = s.angle0 + s.dir * u * 1.1;
        const r = R * 2.6 + 6;
        out.pos.set(Math.sin(ang) * r, R * 0.45 + 1.5, Math.cos(ang) * r).add(rig.target);
        out.look = out.lookV.copy(rig.target);
        out.fov = 50;
        out.avoid = true;
        return;
      }
      default: {
        // static cameras: flyby, low, crash
        out.pos.copy(s.pos);
        if (cut) this.look.reset(rig.target);
        else this.look.step(rig.target, s.type === 'crash' ? 0.35 : 0.06, dt);
        out.look = out.lookV.copy(this.look.x);
        const dist = s.pos.distanceTo(rig.target);
        const frame = s.type === 'crash' ? R * 5 : s.type === 'low' ? R * 2.2 : R * 2.6;
        const fovT = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(frame / Math.max(dist, 1))), 6, 65);
        out.fov = cut ? this.fov.reset(fovT).x : this.fov.step(fovT, s.type === 'crash' ? 1.5 : 0.5, dt);
        out.near = 0.5;
      }
    }
    void _v;
  }
}
