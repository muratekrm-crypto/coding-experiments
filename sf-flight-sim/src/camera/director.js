// Camera director: all camera modes as pure math on a THREE.PerspectiveCamera (no DOM), so it is
// unit-testable. The camera system (index.js) feeds it the shown aircraft pose and user input.
//
// Modes: chase (critically damped, horizon-stabilised, look-ahead, mouse orbit that eases back,
// wheel zoom) · cockpit (head look, subtle G motion, near 0.05) · orbit · tower (SFO tower cab near
// SFO, else a scenic vista with line of sight, else a roaming ground observer) · flyby · replay
// (cinematic cuts planned over the whole replay). The camera never goes below ground/water and
// snaps (no lerp artefacts) on aircraft change, reset, teleport and replay cuts. Fixed cameras
// (tower, flyby, replay long-lens shots) track with velocity feed-forward and a frame guard, so
// even a jet crossing at 220 m/s stays in a 2° frame; after a crash under Karl the Fog every
// outside camera watches the fog top above the wreck instead of grey. The tower cab camera stands
// at the glass and never frames its own roof. Each camera family keeps its own wheel zoom, and
// every lens is clamped (a zoomed-out chase never turns a long lens into a 300° "fov").
import * as THREE from 'three';
import { SpringVec3, SpringQuat, approach, clamp, lerp, smoothstep } from './spring.js';
import { VISTAS } from './vistas.js';

export const CAMERA_MODES = ['chase', 'cockpit', 'orbit', 'tower', 'flyby'];
const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const DEFAULT_INFO = { cockpitEye: [0, 1, -2], cockpitFov: 65, cockpitPitch: -6 * DEG, chase: { distance: 15, height: 3.5 }, radius: 6 };
/**
 * Wheel zoom range per camera family. chase: distance factor; cockpit, lens (tower / flyby) and
 * replay: lens factor (replay chase shots: distance). Each family keeps its own zoom, so a chase
 * zoomed far out does not carry over into a long lens or the cockpit.
 */
export const ZOOM_RANGE = Object.freeze({ chase: [0.35, 5], cockpit: [0.45, 1.2], lens: [0.25, 2.5], replay: [0.5, 2] });
/** Zoom family of a camera mode (see ZOOM_RANGE; the orbit view zooms its own distance). */
export const zoomFamily = (mode) => (mode === 'cockpit' ? 'cockpit' : mode === 'tower' || mode === 'flyby' ? 'lens' : mode === 'replay' ? 'replay' : 'chase');
/** Final lens limits (deg) of the zoomable modes. */
export const LENS_LIMITS = Object.freeze({ tower: [1, 70], flyby: [3, 75], cockpit: [25, 90], replayFixed: [1.5, 75] });
/**
 * Fixed cameras (tower, replay long-lens shots) need a clear line through the env's fog + haze:
 * optical depth below this (≥ 30 % of the aircraft's contrast survives).
 */
export const CLEAR_TAU = 1.2;
/** Extra heights (m) a vista camera may take to see over its local crest. */
const VISTA_LIFTS = [0, 15, 35];
/**
 * Fixed cameras standing on vegetated land go at least this high (m above the ground): the city's
 * procedural trees (eucalyptus, conifers) reach ~40 m and are not in any world query, and a long
 * lens parked inside a crown shows nothing but leaves. Water and pavement have no trees.
 */
export const TREE_CLEAR = 42;
const BARE = new Set(['water', 'runway', 'taxiway', 'apron']);
/**
 * Long-lens framing of a fast crossing: the frame is at least as wide as the angle the aircraft
 * sweeps across the line of sight in this many seconds (a jet passing close by gets lead room).
 */
export const MOTION_LEAD = 0.3;
/**
 * Fixed cameras keep the aircraft inside this fraction of the half-frame (circular bound inside
 * the frame rectangle), whatever the tracking spring does.
 */
export const FRAME_GUARD = 0.72;
/** A control tower cab camera ignores obstacles this close (m, horizontally): its own tower. */
const CAB_SELF_R = 14;
/**
 * Control tower cab camera (QA v3 r3). The eye stands at the cab glass on the side it looks to (a
 * controller at the window): `window` m from the tower axis, at the cab's eye height — not in the
 * middle of the cab, where the roof's deep overhang (SFO 2016 tower: soffit out to ~11.6 m from
 * the axis, 4.4–4.7 m above the eye) rings the view with its grey underside at 22–25° elevation.
 * From the glass the roof only covers views steeper than ~50°; a frame with any ray reaching
 * `roofEdge` m from the axis higher than `roofRise` m above the eye is never shown from the cab —
 * another vantage point takes over, and the cab is skipped for `ban` s after such a cut.
 */
export const CAB = Object.freeze({ window: 8.2, roofEdge: 11.8, roofRise: 4.35, ban: 4 });
/** Tower view of a wreck under Karl the Fog: this many metres around the fog-top focus fill the half-frame. */
const FOG_FOCUS_HALF = 260;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3();
const _right = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _r2 = new THREE.Vector3();
const _u2 = new THREE.Vector3();
const _ray = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();

/**
 * Replay shot types in the order they are cut together. Each replay takes ~SHOT_PACE s shots
 * from this ring, starting a little further along every time, stretched to fill the replay.
 */
export const SHOT_ORDER = Object.freeze(['chase', 'flyby', 'side', 'tower', 'chaseLow', 'cockpit', 'flyby', 'tower']);
/** Relative length of each replay shot type. */
const SHOT_LEN = Object.freeze({ chase: 5.5, flyby: 5, side: 4.5, tower: 6, chaseLow: 4.5, cockpit: 3.5 });
/** Average replay shot length (s): a 30 s replay gets 7 shots, a 9 s crash replay 2. */
export const SHOT_PACE = 4.4;

export class CameraDirector {
  /**
   * @param {object} o
   * @param {THREE.PerspectiveCamera} o.camera
   * @param {object} [o.world] World ({ groundAt, heightAt })
   * @param {() => object|null} [o.getAirports] ctx.airports getter (towerCab)
   * @param {() => object|null} [o.getReplay] ReplayController getter (replay mode)
   * @param {() => object|null} [o.getEnv] ctx.env getter (fixed cameras avoid standing in fog)
   */
  constructor({ camera, world = null, getAirports = () => null, getReplay = () => null, getEnv = () => null } = {}) {
    this.camera = camera;
    this.getEnv = getEnv;
    this.world = world;
    this.getAirports = getAirports;
    this.getReplay = getReplay;
    this.mode = 'chase';
    this.snapNext = true;
    this.ground = { height: 0, type: 'ground', friction: 0.8 };
    // user input state
    this.zoom = 1; // smoothed zoom of the current mode's family
    /** wheel zoom per camera family (see ZOOM_RANGE); `zoomTarget` is the current family's */
    this.zooms = { chase: 1, cockpit: 1, lens: 1, replay: 1 };
    this.dragging = false;
    this.idle = 10; // seconds since the last look input
    this.lookYaw = 0; // chase orbit offsets (ease back)
    this.lookPitch = 0;
    this.headYaw = 0; // cockpit head look
    this.headPitch = 0;
    this.orbitYaw = 0.6;
    this.orbitPitch = 0.22;
    this.orbitDist = 1;
    // rig state
    this.qSmooth = new SpringQuat();
    this.offset = new SpringVec3();
    this.lookOff = new SpringVec3();
    this.headOff = new SpringVec3();
    this.lookPoint = new SpringVec3();
    this.prevPos = new THREE.Vector3();
    this.prevVel = new THREE.Vector3();
    this.accel = new THREE.Vector3();
    this.hasPrev = false;
    this.fov = camera.fov;
    this.fixed = null; // tower/flyby anchor { x, y, z, name, cab? }
    this.fixedAge = 0;
    this.flySide = 1;
    this.towerCheck = 0;
    this.cabBan = 0; // s left during which tower cabs are skipped (after a cut away from the roof)
    this.cabDir = new THREE.Vector3(0, 0, -1); // horizontal direction from the cab axis to its eye (at the glass)
    this.dynObserver = null;
    this.plan = null; // replay shot plan [{ type, start, end }] (s into the replay)
    this.replayCount = 0;
    this.shotIndex = -1;
    this.shotStart = 0;
    this.shotEnd = 0;
    this.shot = null;
    this.shotView = null; // what the current replay shot actually shows (a crashed cockpit shot: chase)
    this.lastCut = 0;
    this.clamped = false; // last frame's camera was raised by the ground clamp
    this.wreck = 0; // 0..1 eased "aircraft destroyed" framing of the chase camera
    this.cut = false; // a mode function cut to a new shot this frame (snap the lens too)
    this.guard = false; // a fixed long-lens camera ran this frame: keep the aircraft in frame
    this.fogFocus = false; // this frame watches a wreck lying in the fog from the fog top above it
    // stand-in target for a crash site under Karl the Fog (see crashFocus)
    this.focusT = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), info: null, vs: null };
  }

  /** Next update jumps straight to the target framing (no smoothing). */
  requestSnap() {
    this.snapNext = true;
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.fixed = null;
    this.shotIndex = -1;
    this.plan = null;
    this.shot = null;
    this.shotView = null;
    this.cabBan = 0;
    if (mode !== 'replay') this.lookYaw = this.lookPitch = 0;
    this.requestSnap();
  }

  /** Wheel zoom target of the current mode's family, clamped to its ZOOM_RANGE. */
  get zoomTarget() {
    return this.zooms[zoomFamily(this.mode)];
  }

  set zoomTarget(v) {
    const f = zoomFamily(this.mode);
    const [lo, hi] = ZOOM_RANGE[f];
    this.zooms[f] = Number.isFinite(v) ? clamp(v, lo, hi) : 1;
  }

  /** Mouse/touch drag in pixels (dx right, dy down). */
  look(dx, dy) {
    this.idle = 0;
    const k = 0.0052;
    if (this.mode === 'cockpit') {
      this.headYaw = clamp(this.headYaw - dx * k, -2.6, 2.6);
      this.headPitch = clamp(this.headPitch - dy * k, -1.1, 1.25);
    } else if (this.mode === 'orbit') {
      this.orbitYaw -= dx * k;
      this.orbitPitch = clamp(this.orbitPitch + dy * k, -0.35, 1.45);
    } else {
      this.lookYaw = THREE.MathUtils.euclideanModulo(this.lookYaw - dx * k + Math.PI, Math.PI * 2) - Math.PI;
      this.lookPitch = clamp(this.lookPitch + dy * k, -0.5, 1.3);
    }
  }

  /** Wheel zoom: factor > 1 zooms out (the current mode's family only, see ZOOM_RANGE). */
  zoomBy(factor) {
    if (!(factor > 0) || !Number.isFinite(factor)) return;
    if (this.mode === 'orbit') this.orbitDist = clamp(this.orbitDist * factor, 0.35, 6);
    else this.zoomTarget = this.zoomTarget * factor;
  }

  /** Double click: recentre (and the current family's zoom back to 1). */
  recenter() {
    this.lookYaw = this.lookPitch = 0;
    this.headYaw = this.headPitch = 0;
    if (this.mode === 'orbit') this.orbitDist = 1;
    else this.zoomTarget = 1;
  }

  // ------------------------------------------------------------------------------------- helpers
  groundY(x, z) {
    const w = this.world;
    if (!w?.groundAt) return 0;
    return w.groundAt(x, z, this.ground).height;
  }

  /** Raises p above ground/water by margin. Returns true when clamped. */
  clampAboveGround(p, margin) {
    const g = this.groundY(p.x, p.z) + margin;
    if (p.y < g) {
      p.y = g;
      return true;
    }
    return false;
  }

  /**
   * true when terrain, trees near the camera or a solid obstacle (building, bridge) block the
   * segment a -> b (cheap sampled test). Dense near the camera: a crest or a tree crown a few
   * metres in front of a long-lens camera fills the whole frame. Obstacles closer than `selfR`
   * (horizontally) to `a` are ignored: a tower cab camera stands inside its own tower's volume.
   */
  blocked(a, b, selfR = 0) {
    const w = this.world;
    if (!w?.heightAt) return false;
    const len = a.distanceTo(b);
    for (let j = 1; j <= 12; j++) {
      const t = 0.15 * (j / 12) ** 2;
      if (this.groundAbove(w, a, b, t, 2.5, len * t < 300, selfR)) return true;
    }
    for (let i = 1; i < 16; i++) if (this.groundAbove(w, a, b, i / 16, 2, false, selfR)) return true;
    return false;
  }

  /**
   * terrain at fraction t of a -> b reaches within `margin` of the line (plus a tree's height on
   * vegetated land when `trees`), or a world obstacle stands on the line there (not within
   * `selfR` of a)
   */
  groundAbove(w, a, b, t, margin, trees, selfR = 0) {
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const y = a.y + (b.y - a.y) * t;
    let h = w.heightAt(x, z);
    // (most crowns end below TREE_CLEAR - 4: a camera standing TREE_CLEAR up clears level woods)
    if (trees && w.groundAt && !BARE.has(w.groundAt(x, z, this.ground).type)) h += TREE_CLEAR - 4;
    if (h > y - margin) return true;
    if (selfR > 0 && (x - a.x) * (x - a.x) + (z - a.z) * (z - a.z) < selfR * selfR) return false;
    return !!w.collide?.(x, y, z, 2);
  }

  /** Camera height for a fixed spot `above` metres over the ground: over the trees on land. */
  standY(x, z, above) {
    const w = this.world;
    if (!w?.groundAt) return above;
    const g = w.groundAt(x, z, this.ground);
    return g.height + (BARE.has(g.type) ? above : Math.max(above, TREE_CLEAR));
  }

  /** Level frame of the aircraft: fwd (nose), right, up with the horizon partly stabilised. */
  frame(q, rollFollow, outFwd, outUp, outRight) {
    outFwd.set(0, 0, -1).applyQuaternion(q);
    _a.set(0, 1, 0).applyQuaternion(q); // aircraft up
    outUp.copy(UP).addScaledVector(outFwd, -outFwd.y);
    const vertical = smoothstep(0.8, 0.97, Math.abs(outFwd.y));
    if (outUp.lengthSq() < 1e-6) outUp.copy(_a);
    outUp.normalize();
    const w = Math.max(rollFollow, vertical);
    outUp.lerp(_a, w).normalize();
    outRight.crossVectors(outFwd, outUp);
    if (outRight.lengthSq() < 1e-8) outRight.set(1, 0, 0).applyQuaternion(q);
    outRight.normalize();
    outUp.crossVectors(outRight, outFwd).normalize();
  }

  // ------------------------------------------------------------------------------------- update
  /**
   * @param {number} dt real seconds (cameras keep working while the sim is paused / replaying)
   * @param {{position:THREE.Vector3, quaternion:THREE.Quaternion, velocity?:THREE.Vector3, info?:object, vs?:object}} T
   */
  update(dt, T) {
    if (!T?.position) return;
    const P = T.position;
    if (!Number.isFinite(P.x + P.y + P.z)) return this.camera; // a broken pose: keep the last frame
    dt = clamp(dt || 0, 0, 0.1);
    const info = T.info ?? DEFAULT_INFO;
    const snap = this.snapNext;
    this.snapNext = false;
    T = this.crashFocus(T);
    // teleport detection (reset, spawn change, replay jumps): snap instead of a long swoop
    if (this.hasPrev) {
      const moved = this.prevPos.distanceTo(T.position);
      const speed = T.velocity ? T.velocity.length() : 0;
      if (moved > Math.max(40, (speed + 50) * Math.max(dt, 1 / 30) * 3)) return this.update_(dt, T, info, true);
    }
    return this.update_(dt, T, info, snap);
  }

  /**
   * A wreck lying inside Karl the Fog (sunk under the marine layer after a bridge hit, burning on
   * a fogged hillside): every outside camera watches the spot from the fog top above it — chase,
   * orbit or a fixed camera inside the layer would only show grey. The cockpit is left alone.
   * @returns T itself, or the stand-in target at the fog top
   */
  crashFocus(T) {
    this.fogFocus = false;
    if (this.mode === 'cockpit' || !T.vs?.crashed || !this.inFog(T.position)) return T;
    const F = this.focusT;
    F.position.copy(T.position);
    // up through the layer (its density ramps out over a few tens of metres at the top)
    for (let i = 0; i < 60 && this.inFog(F.position); i++) F.position.y += 10;
    F.position.y += 6;
    F.quaternion.copy(T.quaternion);
    F.velocity.set(0, 0, 0);
    F.info = T.info;
    F.vs = T.vs;
    this.fogFocus = true;
    return F;
  }

  update_(dt, T, info, snap) {
    // smoothed acceleration (G motion in the cockpit)
    const vel = T.velocity ?? _c.set(0, 0, 0);
    if (snap || !this.hasPrev || !(dt > 0)) {
      this.accel.set(0, 0, 0);
    } else {
      _a.subVectors(vel, this.prevVel).divideScalar(dt);
      if (_a.lengthSq() < 4e4) this.accel.lerp(_a, approach(6, dt));
    }
    this.prevVel.copy(vel);
    this.prevPos.copy(T.position);
    this.hasPrev = true;
    this.idle += dt;
    this.zoom = snap ? this.zoomTarget : lerp(this.zoom, this.zoomTarget, approach(8, dt));
    const cam = this.camera;
    let near = 0.1;
    let fov = 60;
    this.guard = false;
    switch (this.mode) {
      case 'cockpit':
        fov = this.cockpit(dt, T, info, snap);
        near = 0.05;
        break;
      case 'orbit':
        fov = this.orbit(dt, T, info, snap);
        break;
      case 'tower':
        fov = this.tower(dt, T, info, snap);
        near = 0.5;
        break;
      case 'flyby':
        fov = this.flyby(dt, T, info, snap);
        near = 0.2;
        break;
      case 'replay':
        ({ fov, near } = this.replay(dt, T, info, snap));
        break;
      default:
        fov = this.chase(dt, T, info, snap, 1, 0);
    }
    // every lens stays a lens (the modes clamp their own; this is the last line of defence)
    fov = Number.isFinite(fov) ? clamp(fov, 0.5, 120) : 60;
    if (!Number.isFinite(this.fov)) this.fov = fov;
    // a cut (snap, flyby re-placement, tower anchor change, replay shot) also cuts the lens
    this.fov = snap || this.cut ? fov : lerp(this.fov, fov, approach(this.mode === 'tower' || this.mode === 'flyby' ? 4 : 10, dt));
    this.cut = false;
    if (Math.abs(cam.fov - this.fov) > 1e-4 || Math.abs(cam.near - near) > 1e-6) {
      cam.fov = this.fov;
      cam.near = near;
      cam.updateProjectionMatrix();
    }
    // after the lens is final: a fixed camera never loses the aircraft out of its frame
    if (this.guard) this.frameGuard(T.position, FRAME_GUARD);
    const cp = cam.position;
    const cq = cam.quaternion;
    if (!Number.isFinite(cp.x + cp.y + cp.z + cq.x + cq.y + cq.z + cq.w)) this.recover(T, info);
    cam.updateMatrixWorld();
    return cam;
  }

  /**
   * Last-resort recovery from a non-finite camera (it would otherwise stay NaN until the next cut:
   * the springs carry it): reset the rig and frame the aircraft from behind, snapping next frame.
   */
  recover(T, info) {
    const cam = this.camera;
    const p = T.position;
    this.lookPoint.snap(p);
    this.offset.snap(_a.set(0, info.chase.height, info.chase.distance));
    this.lookOff.snap(_a.set(0, 0, 0));
    this.headOff.snap(_a);
    this.qSmooth.snap(T.quaternion);
    this.fixed = null;
    this.shot = null;
    this.shotIndex = -1;
    this.snapNext = true;
    cam.position.copy(p).add(this.offset.value);
    this.clampAboveGround(cam.position, 1);
    cam.up.copy(UP);
    cam.lookAt(p);
    if (!Number.isFinite(cam.quaternion.x + cam.quaternion.y + cam.quaternion.z + cam.quaternion.w)) cam.quaternion.identity();
    this.fov = 60;
    cam.fov = 60;
    cam.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------------- fixed cameras
  /**
   * Look point of a fixed camera following the aircraft: a critically damped spring (smooth pans,
   * no jitter) whose target leads the aircraft by v·2/ω. That cancels the spring's steady-state
   * lag of 2v/ω exactly, so a constant-velocity pass is tracked dead centre and a turn or a
   * speed change leaves only ≈ a/ω². A cut starts the spring already moving with the aircraft.
   */
  track(T, rate, dt, snap) {
    const v = T.velocity;
    if (snap) return this.lookPoint.snap(T.position, v);
    _a.copy(T.position);
    if (v) _a.addScaledVector(v, 2 / rate);
    return this.lookPoint.step(_a, rate, dt);
  }

  /**
   * Long-lens field of view (deg) for a fixed camera: `halfSize` metres around the aircraft fill
   * the half-frame, and the frame is at least as wide as the angle the aircraft sweeps across the
   * line of sight in MOTION_LEAD seconds (lead room for a fast crossing).
   */
  longLens(T, halfSize, minFov, maxFov, from = this.camera.position) {
    _b.subVectors(T.position, from);
    const dist = Math.max(_b.length(), 1);
    let fov = (2 * Math.atan(halfSize / dist)) / DEG;
    const v = T.velocity;
    if (v) {
      const along = _b.dot(v) / dist;
      const across = Math.sqrt(Math.max(v.lengthSq() - along * along, 0));
      fov = Math.max(fov, ((across / dist) * MOTION_LEAD) / DEG);
    }
    return clamp(fov, minFov, maxFov);
  }

  /**
   * Turns a fixed camera just enough that the aircraft at `p` stays within `frac` of the
   * half-frame (circle inscribed in the frame): a guarantee whatever the tracking spring does
   * (sharp turns, a crash stopping the target dead, a lens still easing in after a cut).
   */
  frameGuard(p, frac) {
    const cam = this.camera;
    const lp = this.lookPoint.value;
    _fwd.subVectors(lp, cam.position);
    const dl = _fwd.length();
    _b.subVectors(p, cam.position);
    const da = _b.length();
    if (!(dl > 1e-6 && da > 1e-6)) return false;
    _fwd.divideScalar(dl);
    _b.divideScalar(da);
    const halfV = (this.fov * DEG) / 2;
    const half = Math.min(halfV, Math.atan(Math.tan(halfV) * cam.aspect));
    // (no lens to guard: a degenerate fov or aspect; the aircraft dead centre needs no turn)
    if (!(half > 1e-4 && half < Math.PI / 2)) return false;
    const lim = half * frac;
    const ang = Math.acos(clamp(_fwd.dot(_b), -1, 1));
    if (!(ang > lim) || ang < 1e-6) return false;
    _q.setFromUnitVectors(_fwd, _b);
    _q2.identity().slerp(_q, (ang - lim) / ang);
    _fwd.applyQuaternion(_q2);
    if (!Number.isFinite(_fwd.x + _fwd.y + _fwd.z)) return false;
    lp.copy(cam.position).addScaledVector(_fwd, dl);
    cam.lookAt(lp);
    return true;
  }

  // ---------------------------------------------------------------------------------- chase
  chase(dt, T, info, snap, zoomMul = 1, extraYaw = 0, heightMul = 1) {
    const cam = this.camera;
    // after a crash, back off and up to watch the wreck (and stay out of its smoke column)
    const wreck = T.vs?.crashed ? 1 : 0;
    this.wreck = lerp(this.wreck, wreck, snap ? 1 : approach(0.8, dt));
    zoomMul *= 1 + this.wreck * 1.6;
    heightMul *= 1 + this.wreck * 2.2;
    const z = this.zoom * zoomMul;
    const d = info.chase.distance * z;
    const h = info.chase.height * (0.55 + 0.45 * z) * heightMul;
    if (snap) this.qSmooth.snap(T.quaternion);
    else this.qSmooth.step(T.quaternion, 5, dt);
    this.frame(this.qSmooth.value, 0.15, _fwd, _up, _right);
    // follow the flight path rather than the nose (AoA / climb attitude would put the camera
    // below the aircraft), with the climb angle partly flattened; keep the horizon-stabilised up.
    // A wreck's tumble (falling debris) never swings the framing round: it stays as it was.
    const v = wreck ? null : T.velocity;
    const vlen = v ? v.length() : 0;
    if (vlen > 20 && Math.abs(_fwd.y) < 0.8) {
      _c.copy(v).divideScalar(vlen);
      const w = smoothstep(20, 50, vlen) * 0.65;
      _fwd.lerp(_c, w);
      _fwd.y *= 0.6;
      _fwd.normalize();
      _right.crossVectors(_fwd, _up).normalize();
      _up.crossVectors(_right, _fwd).normalize();
    }
    // ease the mouse orbit back behind the aircraft after a while
    if (!this.dragging && this.idle > 1.6) {
      const k = approach(2.2, dt);
      this.lookYaw -= this.lookYaw * k;
      this.lookPitch -= this.lookPitch * k;
    }
    _a.copy(_fwd).negate();
    _a.applyAxisAngle(_up, this.lookYaw + extraYaw);
    _b.crossVectors(_a, _up).normalize();
    _a.applyAxisAngle(_b, -this.lookPitch);
    _c.copy(_a).multiplyScalar(d).addScaledVector(_up, h);
    if (snap) this.offset.snap(_c);
    else this.offset.step(_c, 9, dt);
    cam.position.copy(T.position).add(this.offset.value);
    // look-ahead along the flight path (or the nose when slow)
    if (vlen > 8) _b.copy(v).divideScalar(vlen).lerp(_fwd, 0.35).normalize();
    else _b.copy(_fwd);
    // aim a little ahead and only slightly above the aircraft: it sits near the screen centre,
    // clear of the bottom-centre flight instruments of the HUD
    _c.copy(_b).multiplyScalar(Math.min(d * 0.15, 6 + info.radius * 0.5)).addScaledVector(_up, h * 0.06);
    if (snap) this.lookOff.snap(_c);
    else this.lookOff.step(_c, 7, dt);
    _a.copy(T.position).add(this.lookOff.value);
    this.clamped = this.clampAboveGround(cam.position, 0.6 + info.radius * 0.05);
    // watching a wreck under Karl the Fog from the fog top: the camera stays out of the layer too
    if (this.fogFocus) this.liftAboveFog(cam.position, T.position.y + 250, 4);
    cam.up.copy(_up);
    cam.lookAt(_a);
    return 58;
  }

  // ---------------------------------------------------------------------------------- cockpit
  cockpit(dt, T, info, snap) {
    const cam = this.camera;
    if (!this.dragging && this.idle > 4) {
      const k = approach(1.4, dt);
      this.headYaw -= this.headYaw * k;
      this.headPitch -= this.headPitch * k;
    }
    // G motion: the head sinks under load and leans with longitudinal/lateral acceleration
    _q.copy(T.quaternion).invert();
    _a.copy(this.accel).applyQuaternion(_q); // body-frame acceleration (m/s²)
    const g = T.vs?.gForce ?? 1;
    _b.set(clamp(-_a.x * 0.0018, -0.025, 0.025), clamp(-(g - 1) * 0.011, -0.035, 0.03), clamp(_a.z * 0.0025, -0.03, 0.03));
    // runway rumble
    const vs = T.vs;
    if (vs?.onGround && (vs.groundSpeed ?? 0) > 2 && dt > 0) {
      const r = Math.min((vs.groundSpeed ?? 0) / 60, 1) * 0.004;
      _b.y += (Math.random() - 0.5) * r;
      _b.x += (Math.random() - 0.5) * r * 0.5;
    }
    if (snap) this.headOff.snap(_b);
    else this.headOff.step(_b, 10, dt);
    const e = info.cockpitEye ?? DEFAULT_INFO.cockpitEye;
    _c.set(e[0], e[1], e[2]).add(this.headOff.value).applyQuaternion(T.quaternion).add(T.position);
    cam.position.copy(_c);
    _e.set(this.headPitch + (info.cockpitPitch ?? 0), this.headYaw, 0, 'YXZ');
    _q2.setFromEuler(_e);
    cam.quaternion.copy(T.quaternion).multiply(_q2);
    cam.up.set(0, 1, 0).applyQuaternion(T.quaternion);
    this.clamped = false;
    // (a replay's cockpit shot has no wheel zoom of its own)
    const [lo, hi] = LENS_LIMITS.cockpit;
    return clamp((info.cockpitFov ?? 65) * (this.mode === 'cockpit' ? this.zoom : 1), lo, hi);
  }

  // ---------------------------------------------------------------------------------- orbit
  orbit(dt, T, info, snap) {
    const cam = this.camera;
    if (!this.dragging && this.idle > 2) this.orbitYaw += dt * 0.12;
    const d = Math.max(info.radius * 2.6, 9) * this.orbitDist;
    // orbit around the aircraft in a heading-aligned frame (so it doesn't spin with turns)
    _fwd.set(0, 0, -1).applyQuaternion(T.quaternion);
    const hdg = Math.atan2(_fwd.x, -_fwd.z);
    const yaw = hdg + this.orbitYaw;
    const cp = Math.cos(this.orbitPitch);
    _c.set(Math.sin(yaw) * cp * d, Math.sin(this.orbitPitch) * d, -Math.cos(yaw) * cp * d);
    if (snap) this.offset.snap(_c);
    else this.offset.step(_c, 10, dt);
    cam.position.copy(T.position).add(this.offset.value);
    this.clamped = this.clampAboveGround(cam.position, 0.6);
    if (this.fogFocus) this.liftAboveFog(cam.position, T.position.y + 250, 4);
    cam.up.copy(UP);
    cam.lookAt(T.position);
    return 55;
  }

  // ---------------------------------------------------------------------------------- tower
  /**
   * Fixed vantage point for the tower view: a control tower cab near an airport, else the nearest
   * scenic vista, else a roaming ground observer ahead of the aircraft. Every candidate needs
   * terrain line of sight AND a clear view through the env's fog/haze (a vista standing in Karl
   * the Fog — Lands End, Ocean Beach, Pacifica on a foggy day — only shows grey); when nothing on
   * the ground can see the aircraft, the observer moves up above the marine layer.
   */
  pickTowerAnchor(T, info) {
    const p = T.position;
    const cands = [];
    const ap = this.getAirports?.();
    const cab = ap?.towerCab;
    // control tower cabs (SFO + any other field the airports system knows) win when close —
    // unless one just had to cut away from its own roof (cabBan)
    const cabs = ap?.towerCabs ? Object.entries(ap.towerCabs) : [];
    if (cab && !cabs.length) cabs.push(['sfo', cab]);
    for (const [id, c] of this.cabBan > 0 ? [] : cabs) {
      if (!c || !Number.isFinite(c.x + c.y + c.z)) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < 9000) cands.push({ name: `${id.toUpperCase()} tower`, x: c.x, y: c.y, z: c.z, d: d * 0.5, cab: true });
    }
    for (const v of VISTAS) {
      if (cab && v.name.startsWith('SFO tower')) continue;
      const d = Math.hypot(v.x - p.x, v.z - p.z);
      if (d > 14000) continue;
      cands.push({ name: v.name, x: v.x, y: this.standY(v.x, v.z, v.above), z: v.z, d });
    }
    cands.sort((a, b) => a.d - b.d);
    // the anchor in use gets a looser fog threshold (no flapping between two vistas at the limit)
    const cur = this.fixed;
    const tauFor = (c) => (cur && c.name === cur.name && c.x === cur.x ? CLEAR_TAU * 1.4 : CLEAR_TAU);
    let tried = 0;
    for (const c of cands) {
      if (tried >= 8) break;
      if (Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < info.radius * 3) continue;
      tried++;
      if (c.cab) {
        // a control tower cab sees out from the glass facing the aircraft, at its own eye height
        // (its tower's volume around it is no obstacle), and only frames what stays below its
        // roof: a looser margin for the cab in use (no flapping at the limit)
        const inUse = !!(cur?.cab && cur.name === c.name);
        if (!this.cabEyeToward(c, p, _eye)) continue;
        if (!this.cabFrameClear(_eye, c, _dir.subVectors(p, _eye).normalize(), this.towerLens(T, info, _eye) * (inUse ? 1.08 : 1.3), this.camera.aspect)) continue;
        if (!this.blocked(_eye, p, CAB_SELF_R) && this.seesThroughAir(_eye, p, tauFor(c))) return c;
        continue;
      }
      // a vista whose local crest is in the way may stand a little higher (a mast / the hilltop)
      // — the vista in use keeps its height first: no jump between re-checks
      const y0 = c.y;
      const lifts = cur && c.name === cur.name ? [cur.y - y0, ...VISTA_LIFTS] : VISTA_LIFTS;
      for (const lift of lifts) {
        _a.set(c.x, y0 + lift, c.z);
        if (!this.blocked(_a, p) && this.seesThroughAir(_a, p, tauFor(c))) {
          c.y = _a.y;
          return c;
        }
      }
    }
    // roaming ground observer ahead and to the side of the flight path
    const o = this.dynObserver;
    let oTau = Infinity;
    if (o && Math.hypot(o.x - p.x, o.z - p.z) < 4500) {
      _a.set(o.x, o.y, o.z);
      if (!this.blocked(_a, p)) {
        if (this.seesThroughAir(_a, p, tauFor(o))) return o;
        oTau = this.opticalDepth(_a, p);
      }
    }
    _fwd.set(0, 0, -1).applyQuaternion(T.quaternion);
    _fwd.y = 0;
    if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, -1);
    _fwd.normalize();
    const side = (this.flySide = -this.flySide);
    const lead0 = Math.min(2500, 300 + (T.velocity?.length() ?? 0) * 12);
    // both sides, nearer when the far one is hazy; the least-bad one when none is clear
    let best = null;
    let bestTau = Infinity;
    for (let k = 0; k < 4; k++) {
      const s = k % 2 ? -side : side;
      const lead = k < 2 ? lead0 : lead0 * 0.45;
      const lat = k < 2 ? 600 : 300;
      const x = p.x + _fwd.x * lead - _fwd.z * s * lat;
      const z = p.z + _fwd.z * lead + _fwd.x * s * lat;
      _b.set(x, this.standY(x, z, 20), z);
      this.liftAboveFog(_b, p.y + info.radius * 2 + 60);
      if (this.blocked(_b, p)) continue;
      const tau = this.opticalDepth(_b, p);
      if (tau < bestTau) {
        bestTau = tau;
        best = { name: 'observer', x: _b.x, y: _b.y, z: _b.z };
      }
      if (tau < CLEAR_TAU) break;
    }
    // nothing sees it clearly (the aircraft is inside the fog itself): stay put instead of cutting
    // to another grey spot every re-check
    if (o && Number.isFinite(oTau) && bestTau >= CLEAR_TAU && oTau <= bestTau * 1.25) return o;
    if (!best) {
      const x = p.x + _fwd.x * lead0 - _fwd.z * side * 600;
      const z = p.z + _fwd.z * lead0 + _fwd.x * side * 600;
      best = { name: 'observer', x, y: Math.max(this.standY(x, z, 20), p.y), z };
    }
    this.dynObserver = best;
    return best;
  }

  /**
   * Fog + haze optical depth along a → b from the env's visibility (β = 3.912 / visibility),
   * trapezoid over 12 samples. 0 without an env.
   */
  opticalDepth(a, b) {
    const env = this.getEnv?.();
    if (!env?.visibilityAt) return 0;
    const n = 12;
    const d = a.distanceTo(b);
    let tau = 0;
    try {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const v = env.visibilityAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
        const w = i === 0 || i === n ? 0.5 : 1;
        tau += (w * 3.912) / Math.max(v, 1);
      }
    } catch {
      return 0;
    }
    return (tau * d) / n;
  }

  /** true when a camera at a sees the aircraft at b: not inside the fog, little fog/haze between. */
  seesThroughAir(a, b, tauMax = CLEAR_TAU) {
    return !this.inFog(a) && this.opticalDepth(a, b) < tauMax;
  }

  /**
   * Raises p in 25 m steps until it is out of the marine layer (never above maxY). With `margin`
   * the height is refined to the layer's edge + margin instead (bisection), so a MOVING camera
   * rises smoothly with the fog top rather than in 25 m jumps.
   */
  liftAboveFog(p, maxY, margin = -1) {
    if (!this.inFog(p) || p.y >= maxY) return p;
    let lo = p.y;
    for (let i = 0; i < 24 && this.inFog(p) && p.y < maxY; i++) {
      lo = p.y;
      p.y = Math.min(p.y + 25, maxY);
    }
    if (margin < 0 || this.inFog(p)) return p;
    let hi = p.y;
    for (let i = 0; i < 7; i++) {
      p.y = (lo + hi) / 2;
      if (this.inFog(p)) lo = p.y;
      else hi = p.y;
    }
    p.y = Math.min(hi + margin, maxY);
    return p;
  }

  tower(dt, T, info, snap) {
    this.towerCheck -= dt;
    if (this.cabBan > 0) this.cabBan -= dt;
    if (snap || !this.fixed || this.towerCheck <= 0) {
      this.towerCheck = 1.5;
      const a = this.pickTowerAnchor(T, info);
      // a new spot — or the spot in use at a new height (its crest or the fog now in the way)
      if (!this.fixed || a.name !== this.fixed.name || a.x !== this.fixed.x || Math.abs(a.y - this.fixed.y) > 0.5) {
        this.fixed = a;
        snap = true;
        this.cut = true;
      }
    }
    let fov = this.aimTower(dt, T, info, snap);
    // a tower cab never frames its own roof (a climb or a zoom-out can take the frame up there
    // between re-checks): cut to another vantage point at once
    if (this.fixed.cab && !this.cabViewClear(T, snap ? fov : Math.max(fov, this.fov))) {
      this.cabBan = CAB.ban;
      this.towerCheck = 1.5;
      this.fixed = this.pickTowerAnchor(T, info);
      this.cut = true;
      fov = this.aimTower(dt, T, info, true);
    }
    this.guard = true;
    return fov;
  }

  /** Places the tower camera at its anchor (a cab: at the glass facing the look point), tracks and frames the aircraft. */
  aimTower(dt, T, info, snap) {
    const cam = this.camera;
    const f = this.fixed;
    this.track(T, 6, dt, snap);
    if (f.cab) {
      // the eye walks along the cab glass with the view (smoothly: it follows the tracking spring)
      const to = snap ? T.position : this.lookPoint.value;
      const dx = to.x - f.x;
      const dz = to.z - f.z;
      const h = Math.hypot(dx, dz);
      if (h > 1) this.cabDir.set(dx / h, 0, dz / h);
      cam.position.set(f.x + this.cabDir.x * CAB.window, f.y, f.z + this.cabDir.z * CAB.window);
    } else {
      cam.position.set(f.x, f.y, f.z);
    }
    this.clamped = this.clampAboveGround(cam.position, 1.5);
    cam.up.copy(UP);
    cam.lookAt(this.lookPoint.value);
    return this.towerLens(T, info);
  }

  /**
   * Tower view lens (deg) for a camera at `from`: the aircraft framing with the wheel zoom, clamped.
   * A wreck under Karl the Fog is watched with a wide lens around its fog-top focus (the bridge
   * towers, the smoke and the layer itself), not a 1.5° crop of featureless fog.
   */
  towerLens(T, info, from = this.camera.position) {
    const [lo, hi] = LENS_LIMITS.tower;
    const auto = this.fogFocus ? this.longLens(T, FOG_FOCUS_HALF, 18, 45, from) : this.longLens(T, info.radius * 2.3, 1.5, 50, from);
    return clamp(auto * this.zoom, lo, hi);
  }

  /**
   * The eye of tower cab `c` at the glass facing the horizontal direction to `p`. Returns `out`,
   * or null when `p` is right above the cab (no direction to face).
   */
  cabEyeToward(c, p, out) {
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const h = Math.hypot(dx, dz);
    if (!(h > 1)) return null;
    return out.set(c.x + (dx / h) * CAB.window, c.y, c.z + (dz / h) * CAB.window);
  }

  /**
   * true when no ray of a frame (camera at `eye` looking along unit `fwd` with a level horizon,
   * vertical fov `fov` deg, `aspect`) reaches the roof of the tower cab whose axis is at `axis`
   * (x, z): every ray must pass below CAB.roofRise (above the eye) by the time it is CAB.roofEdge
   * from the axis. Samples the frame's border and centre (the top edge is the critical part).
   */
  cabFrameClear(eye, axis, fwd, fov, aspect) {
    if (!(fov > 0) || !Number.isFinite(fov)) return false;
    _r2.crossVectors(fwd, UP);
    if (_r2.lengthSq() < 1e-8) return false; // looking straight up (or down)
    _r2.normalize();
    _u2.crossVectors(_r2, fwd).normalize();
    const tv = Math.tan((Math.min(fov, 170) * DEG) / 2);
    const th = tv * (aspect > 0 ? aspect : 1);
    const ex = eye.x - axis.x;
    const ez = eye.z - axis.z;
    const c0 = ex * ex + ez * ez - CAB.roofEdge * CAB.roofEdge; // < 0: the eye is inside the roof ring
    for (let i = 0; i < 11; i++) {
      // top edge (7 points), the upper side edges and the centre
      const u = i < 7 ? i / 3 - 1 : i < 9 ? (i === 7 ? -1 : 1) : 0;
      const v = i < 7 ? 1 : i < 9 ? 0.5 : i === 9 ? 0 : -1;
      _ray.copy(fwd).addScaledVector(_r2, u * th).addScaledVector(_u2, v * tv);
      if (_ray.y <= 0) continue; // going down: never reaches the roof
      const hl = Math.hypot(_ray.x, _ray.z);
      if (hl < 1e-9) return false;
      const nx = _ray.x / hl;
      const nz = _ray.z / hl;
      const b = ex * nx + ez * nz;
      const disc = b * b - c0;
      if (disc < 0) continue; // (an eye outside the ring looking away from it)
      const t = -b + Math.sqrt(disc); // horizontal run to the roof edge ring
      if (t > 0 && (t * _ray.y) / hl > CAB.roofRise) return false;
    }
    return true;
  }

  /** The tower cab frame this update shows — and one centred on the aircraft — stay below the cab roof. */
  cabViewClear(T, fov) {
    const cam = this.camera;
    const f = this.fixed;
    _dir.set(0, 0, -1).applyQuaternion(cam.quaternion);
    if (!this.cabFrameClear(cam.position, f, _dir, fov, cam.aspect)) return false;
    _dir.subVectors(T.position, cam.position);
    if (_dir.lengthSq() < 1e-6) return false;
    return this.cabFrameClear(cam.position, f, _dir.normalize(), fov, cam.aspect);
  }

  /** true when the env's marine layer is thick at p (no env: never). */
  inFog(p) {
    const env = this.getEnv?.();
    if (!env?.marineDensityAt) return false;
    try {
      return env.marineDensityAt(p.x, p.y, p.z) > 0.25;
    } catch {
      return false;
    }
  }

  // ---------------------------------------------------------------------------------- flyby
  placeFlyby(T, info, leadT = 2.4) {
    const p = T.position;
    const v = T.velocity ?? _c.set(0, 0, 0);
    const speed = v.length();
    _fwd.set(0, 0, -1).applyQuaternion(T.quaternion);
    if (speed > 3) _b.copy(v).divideScalar(speed);
    else _b.copy(_fwd);
    _right.crossVectors(_b, UP);
    if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
    _right.normalize();
    const side = (this.flySide = -this.flySide);
    const r = info.radius;
    const lead = speed > 3 ? clamp(speed * leadT, r * 4, 1200) : r * 2.5;
    const lateral = r * 1.4 + 5 + speed * 0.06;
    // lead along the horizontal track; climb/descent only half followed so the pass is seen
    // from slightly below the flight path (dramatic) rather than from far above it
    const climb = _b.y;
    _b.y = 0;
    if (_b.lengthSq() < 1e-6) _b.copy(_fwd).setY(0);
    _b.normalize();
    _right.crossVectors(_b, UP).normalize();
    const pos = new THREE.Vector3().copy(p).addScaledVector(_b, lead).addScaledVector(_right, side * lateral);
    pos.y += climb * lead * 0.5 - r * 0.15 + (speed > 3 ? -0.5 : 1.5);
    this.clampAboveGround(pos, 1.6);
    // a spectator standing in Karl the Fog sees grey: watch the pass from above the layer instead
    if (this.inFog(pos)) {
      pos.y = Math.max(pos.y, p.y + r * 0.8 + 6);
      if (this.inFog(pos)) pos.y += 40;
    }
    return { name: 'flyby', x: pos.x, y: pos.y, z: pos.z };
  }

  flyby(dt, T, info, snap) {
    const cam = this.camera;
    this.fixedAge += dt;
    let need = snap || !this.fixed || this.fixed.name !== 'flyby';
    if (!need) {
      const f = this.fixed;
      const dx = T.position.x - f.x;
      const dy = T.position.y - f.y;
      const dz = T.position.z - f.z;
      const dist = Math.hypot(dx, dy, dz);
      const v = T.velocity;
      const away = v ? (dx * v.x + dy * v.y + dz * v.z) / Math.max(v.length(), 1e-3) : 0;
      need = (away > 0 && dist > Math.max(info.radius * 7, 70)) || dist > 3000 || this.fixedAge > 30;
    }
    if (need) {
      this.fixed = this.placeFlyby(T, info);
      this.fixedAge = 0;
      snap = true;
      this.cut = true;
    }
    cam.position.set(this.fixed.x, this.fixed.y, this.fixed.z);
    this.clamped = this.clampAboveGround(cam.position, 1.2);
    this.track(T, 14, dt, snap);
    cam.up.copy(UP);
    cam.lookAt(this.lookPoint.value);
    this.guard = true;
    // the wheel zooms the lens around its automatic framing, within sane limits
    const [lo, hi] = LENS_LIMITS.flyby;
    return clamp(this.longLens(T, info.radius * 2.4, 5, 62) * this.zoom, lo, hi);
  }

  // ---------------------------------------------------------------------------------- replay
  /**
   * Plans the cuts of one replay: about duration / SHOT_PACE shots (at most one round of
   * SHOT_ORDER), taken from a point in SHOT_ORDER that moves on every replay, with lengths in
   * proportion to their type and stretched to fill the whole replay. A short (crash) replay always
   * gets a long-lens tower shot; the crash itself is never watched from the cockpit.
   */
  planReplay(rp) {
    const dur = rp?.active && rp.duration > 0.1 ? rp.duration : 30;
    const n = clamp(Math.round(dur / SHOT_PACE), 1, SHOT_ORDER.length);
    const start = (this.replayCount * 3) % SHOT_ORDER.length;
    this.replayCount++;
    const types = [];
    for (let i = 0; i < n; i++) types.push(SHOT_ORDER[(start + i) % SHOT_ORDER.length]);
    if (n > 1 && n <= 3 && !types.includes('tower')) {
      // the last shot that is not a chase shot becomes the tower shot
      for (let i = n - 1; i >= 0; i--) {
        if (types[i] !== 'chase' && types[i] !== 'chaseLow') {
          types[i] = 'tower';
          break;
        }
      }
    }
    let sum = 0;
    for (const t of types) sum += SHOT_LEN[t];
    const plan = [];
    let t0 = 0;
    for (const type of types) {
      const len = (SHOT_LEN[type] / sum) * dur;
      plan.push({ type, start: t0, end: t0 + len });
      t0 += len;
    }
    plan[plan.length - 1].end = Math.max(dur, t0) + 1; // (the last shot runs to the end)
    // a crash in the replay is watched from outside: no cockpit shot from just before it on
    let crashAt = Infinity;
    const events = rp?.active ? rp.buffer?.events : null;
    if (Array.isArray(events)) for (const ev of events) if (ev?.type === 'crash' && Number.isFinite(ev.t)) crashAt = Math.min(crashAt, ev.t - (rp.startAt ?? 0));
    for (let i = 0; i < plan.length; i++) {
      const s = plan[i];
      if (s.type !== 'cockpit' || s.end < crashAt - 0.5) continue;
      const near = (k) => plan[k]?.type === 'tower';
      s.type = near(i - 1) || near(i + 1) ? 'side' : 'tower';
    }
    this.plan = plan;
    return plan;
  }

  replay(dt, T, info, snap) {
    const rp = this.getReplay?.();
    const e = rp?.active ? rp.elapsed : 0;
    // a new replay (or time running backwards: it restarted) gets a new plan
    if (!this.plan || (this.shotIndex >= 0 && e < this.plan[this.shotIndex].start - 0.01)) {
      this.planReplay(rp);
      this.shotIndex = -1;
    }
    let idx = 0;
    while (idx + 1 < this.plan.length && e >= this.plan[idx + 1].start) idx++;
    if (idx !== this.shotIndex || !this.shot) {
      const p = this.plan[idx];
      this.shotIndex = idx;
      this.shot = { type: p.type };
      this.shotStart = p.start;
      this.shotEnd = p.end;
      this.shotView = null;
      this.planShot(rp, T, info, e, Math.max(p.end - e, 0.5));
      snap = true;
      this.cut = true;
    }
    const s = this.shot;
    // what the shot shows: a destroyed airframe has no cockpit left, such a shot watches from the
    // chase position — a cut of its own when that happens mid-shot (no swoop from stale springs)
    const view = s.type === 'cockpit' && T.vs?.crashed ? 'chase' : s.type;
    if (view !== this.shotView) {
      if (this.shotView !== null) {
        snap = true;
        this.cut = true;
      }
      this.shotView = view;
    }
    const prog = clamp((e - this.shotStart) / Math.max(this.shotEnd - this.shotStart, 0.1), 0, 1);
    let fov = 55;
    let near = 0.1;
    switch (s.type) {
      case 'chase':
        fov = this.chase(dt, T, info, snap, 1.25, 0.45 - prog * 0.5);
        break;
      case 'chaseLow':
        fov = this.chase(dt, T, info, snap, 0.85, -0.6 + prog * 0.3, 0.3);
        break;
      case 'cockpit':
        if (view === 'chase') {
          fov = this.chase(dt, T, info, snap, 1.25, 0);
          break;
        }
        this.headYaw = 0;
        this.headPitch = 0;
        fov = this.cockpit(dt, T, info, snap);
        near = 0.05;
        break;
      case 'side': {
        const cam = this.camera;
        if (snap) this.qSmooth.snap(T.quaternion);
        else this.qSmooth.step(T.quaternion, 3, dt);
        this.frame(this.qSmooth.value, 0.0, _fwd, _up, _right);
        const r = info.radius;
        _c.copy(_right).multiplyScalar(r * 2.1 * s.side).addScaledVector(_up, r * 0.28).addScaledVector(_fwd, lerp(r * 1.6, -r * 1.4, prog));
        if (snap) this.offset.snap(_c);
        else this.offset.step(_c, 6, dt);
        cam.position.copy(T.position).add(this.offset.value);
        this.clamped = this.clampAboveGround(cam.position, 0.8);
        cam.up.copy(UP);
        cam.lookAt(T.position);
        fov = clamp(50 * this.zoom, 25, 75);
        break;
      }
      default:
        // fixed-point shots (flyby / tower) planned at the cut
        fov = this.fixedShot(dt, T, info, snap, s.type === 'tower' ? 3.4 : 2.3, s.type === 'tower' ? 3 : 10);
        near = 0.3;
    }
    return { fov, near };
  }

  planShot(rp, T, info, e, len) {
    const s = this.shot;
    s.side = (this.flySide = -this.flySide);
    if (s.type !== 'flyby' && s.type !== 'tower') return;
    const pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3() };
    if (rp?.active) rp.poseAt(rp.startAt + e + len * 0.55, pose);
    else {
      pose.position.copy(T.position);
      pose.quaternion.copy(T.quaternion);
      pose.velocity.copy(T.velocity ?? _a.set(0, 0, 0));
    }
    const speed = pose.velocity.length();
    if (s.type === 'flyby') {
      const f = this.placeFlyby({ position: pose.position, quaternion: pose.quaternion, velocity: pose.velocity }, info, 0.15);
      this.fixed = f;
      return;
    }
    // tower shot: a long-lens spot 120–650 m from the mid-shot position, with line of sight and a
    // clear view through the fog (else the least-bad spot, lifted out of the marine layer)
    _fwd.set(0, 0, -1).applyQuaternion(pose.quaternion);
    _fwd.y = 0;
    if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, -1);
    _fwd.normalize();
    const lat = clamp(150 + speed * 3, 120, 650);
    let best = null;
    let bestScore = Infinity;
    for (let k = 0; k < 6; k++) {
      const side = k % 2 ? -s.side : s.side;
      const lead = (k < 2 ? 0.3 : k < 4 ? -0.4 : 0) * lat;
      const l = k < 4 ? lat : lat * 0.5; // nearer when the far spots are hazy
      const x = pose.position.x + _fwd.x * lead - _fwd.z * side * l;
      const z = pose.position.z + _fwd.z * lead + _fwd.x * side * l;
      _a.set(x, this.standY(x, z, 6) + (k > 1 ? 30 : 0), z);
      const fogged = this.inFog(_a);
      if (fogged) this.liftAboveFog(_a, pose.position.y + info.radius * 2 + 60);
      const blocked = this.blocked(_a, pose.position);
      const tau = this.opticalDepth(_a, pose.position);
      if (!blocked && !fogged && tau < CLEAR_TAU) {
        best = { name: 'replay-tower', x: _a.x, y: _a.y, z: _a.z };
        break;
      }
      // least bad: line of sight first, then the clearest air
      const score = (blocked ? 100 : 0) + tau;
      if (score < bestScore) {
        bestScore = score;
        best = { name: 'replay-tower', x: _a.x, y: _a.y, z: _a.z };
      }
    }
    this.fixed = best;
  }

  fixedShot(dt, T, info, snap, sizeK, lookRate) {
    const cam = this.camera;
    const f = this.fixed ?? T.position;
    cam.position.set(f.x, f.y, f.z);
    this.clamped = this.clampAboveGround(cam.position, 1.2);
    this.track(T, lookRate, dt, snap);
    cam.up.copy(UP);
    cam.lookAt(this.lookPoint.value);
    this.guard = true;
    // (a wreck under Karl the Fog: a wide view of its fog-top focus, like the tower view)
    const auto = this.fogFocus ? this.longLens(T, FOG_FOCUS_HALF, 18, 45) : this.longLens(T, info.radius * sizeK, 2.5, 60);
    const [lo, hi] = LENS_LIMITS.replayFixed;
    return clamp(auto * this.zoom, lo, hi);
  }
}
