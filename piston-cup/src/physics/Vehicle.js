// Vehicle: 6-DOF rigid body + 4 raycast suspensions + transient Magic-Formula tyres + engine/clutch/4-speed/LSD
// driveline (velocity-level impulse solver) + aero + driver aids. No three.js; allocation-free hot path.
//
// Frames: body frame = car local frame (+X LEFT, +Y UP, +Z FORWARD). The rigid-body origin is the centre of gravity;
// the 3D model origin (mid-wheelbase, ground plane at static ride height) is CG - R*(0, cgHeight, cgZ).
// Integration: fixed internal step (<= 1/400 s, normally 1/480 s from PhysicsWorld), semi-implicit Euler for the body,
// backward-Euler relaxation for tyre deflections, implicit tyre damping inside the driveline solver.
// See docs/PHYSICS.md for the model and equations.
import { GRAVITY, TAU, RPM, clamp, smoothstep, quatToBasis, basisToQuat } from './math.js';
import { TireModel } from './Tire.js';
import { EngineCurve, overallRatio } from './Powertrain.js';
import { Estimator } from './spec.js';

// per SURFACE id (ASPHALT, APRON, PIT, GRASS, SAND)
const SURF_ROLL = [1.0, 1.1, 1.0, 5.5, 9.0];
const SURF_WEAR = [1.0, 1.15, 1.0, 0.25, 0.4];
const S_MAX = 9;            // clamp of the normalised combined slip state (keeps deflections bounded)

class Wheel {
  constructor(i) {
    this.index = i; this.front = i < 2; this.left = (i & 1) === 0;
    // ---- public (contract)
    this.x = 0; this.y = 0; this.z = 0;
    this.contact = { x: 0, y: 0, z: 0 };
    this.steer = 0; this.spin = 0; this.compression = 0; this.load = 0;
    this.slipRatio = 0; this.slipAngle = 0; this.skid = 0; this.surface = 0; this.tempC = 70; this.onGround = false;
    this.wear = 0;            // 0 = new .. 1 = worn out
    this.omega = 0;           // rad/s
    this.Fx = 0; this.Fy = 0; this.grip = 1; this.travel = 0;
    // ---- geometry (body frame, relative to CG): hub position at full droop
    this.bx = 0; this.by = 0; this.bz = 0;
    this.droop = 0; this.k = 0; this.x0 = 0; this.cBump = 0; this.cReb = 0; this.bumpGap = 0;
    // ---- ground cache (tangent plane at the last query point)
    this.gValid = false; this.gqx = 0; this.gqz = 0; this.gpy = 0; this.gnx = 0; this.gny = 1; this.gnz = 0;
    this.gGrip = 1; this.gSurf = 0; this.gS = 0; this.gN = 0; this.gEdge = false;
    // ---- state
    this.mx = 0; this.my = 0; this.mz = 0; this.cosA = 1;
    this.xdot = 0; this.Fs = 0; this.Fz = 0;
    this.defX = 0; this.defY = 0;   // tyre deflection states (m)
    this.absF = 1; this.brakeT = 0;
    this.Fx0 = 0; this.Kf = 0; this.Ieff = 1; this.wFree = 0; this.mu = 0; this.muX = 0;
    this.Vx = 0; this.Vy = 0; this.sN = 0; this.kN = 0; this.aN = 0; this.kP = 0.09; this.axDen = 1;
    this.fx = 0; this.fy = 0; this.fz = 1; this.lx = 1; this.ly = 0; this.lz = 0;
    this.cx = 0; this.cy = 0; this.cz = 0;
    this.slidePower = 0;
  }
}

export class Vehicle {
  constructor(spec, track) {
    this.spec = spec;
    this.track = track;
    this.tireModel = new TireModel(spec.tire);
    this.engineCurve = new EngineCurve(spec.engine);
    this._est = new Estimator(spec);
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: 0, shiftUp: false, shiftDown: false, reverse: false };
    this.assists = { abs: true, tcs: true, stability: true, steerAssist: true, autoShift: true };
    this.options = { tireWearScale: 1, fuelScale: 1, damageScale: 1 };
    this.maxSubstep = 1 / 400;
    this.groundCacheDist = 0.45;     // m between full ground queries per wheel (tangent plane in between)

    this.position = { x: 0, y: 0, z: 0 };
    this.quaternion = { x: 0, y: 0, z: 0, w: 1 };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.angularVelocity = { x: 0, y: 0, z: 0 };
    this._m = new Float64Array(9);

    const g = spec.geometry, b = spec.body;
    this.wheelbase = g.wheelbase;
    this.understeerGradient = this._est.understeerGradient;
    this.r = g.wheelRadius;
    this.cgY = spec.cgHeight;
    this.cgZ = g.wheelbase * (spec.frontWeight - 0.5);
    this.aDist = g.wheelbase / 2 - this.cgZ;   // CG -> front axle
    this.bDist = g.wheelbase / 2 + this.cgZ;   // CG -> rear axle
    // body box (relative to CG, body frame)
    const zF = g.wheelbase / 2 + b.frontOverhang - this.cgZ, zR = -(g.wheelbase / 2 + b.rearOverhang) - this.cgZ;
    this.boxCz = 0.5 * (zF + zR); this.boxHL = 0.5 * (zF - zR); this.boxHW = 0.5 * b.width;
    this.frontExtent = zF; this.rearExtent = -zR;
    this.halfDiag = Math.hypot(this.boxHL + Math.abs(this.boxCz), this.boxHW);
    // wall-probe perimeter points at CG height (body frame), rounded corners
    const hw = this.boxHW, rr = 0.22;
    this.perim = new Float64Array([
      hw - rr * 0.3, zF - rr * 0.3, -(hw - rr * 0.3), zF - rr * 0.3, hw - rr * 0.3, zR + rr * 0.3, -(hw - rr * 0.3), zR + rr * 0.3,
      0, zF, 0, zR, hw, zF * 0.45, -hw, zF * 0.45, hw, zR * 0.45, -hw, zR * 0.45, hw, this.boxCz, -hw, this.boxCz,
    ]);
    // body-vs-ground probe points (floor corners, roof corners, door sills) [x, y, z, wheelIndexForPlane]
    const yFloor = g.rideHeight - this.cgY + 0.012, yRoof = b.height - this.cgY - 0.04, yMid = 0.55 - this.cgY;
    this.bodyPts = new Float64Array([
      hw - 0.12, yFloor, zF - 0.25, 0, -(hw - 0.12), yFloor, zF - 0.25, 1, hw - 0.12, yFloor, zR + 0.25, 2, -(hw - 0.12), yFloor, zR + 0.25, 3,
      hw - 0.3, yRoof, this.boxCz + 0.9, 0, -(hw - 0.3), yRoof, this.boxCz + 0.9, 1, hw - 0.3, yRoof, this.boxCz - 0.9, 2, -(hw - 0.3), yRoof, this.boxCz - 0.9, 3,
      hw, yMid, zF - 0.4, 0, -hw, yMid, zF - 0.4, 1, hw, yMid, zR + 0.4, 2, -hw, yMid, zR + 0.4, 3,
    ]);

    // wheels + suspension constants
    const su = spec.susp;
    const mRef = spec.massRef;
    this.wheels = [0, 1, 2, 3].map((i) => new Wheel(i));
    for (const W of this.wheels) {
      const front = W.front;
      const tw = front ? g.trackFront : g.trackRear;
      W.bx = (W.left ? 0.5 : -0.5) * tw;
      W.bz = (front ? g.wheelbase / 2 : -g.wheelbase / 2) - this.cgZ;
      W.droop = front ? su.droopF : su.droopR;
      W.by = (this.r - this.cgY) - W.droop;
      W.k = front ? su.springF : su.springR;
      const Fstatic = mRef * GRAVITY * (front ? spec.frontWeight : 1 - spec.frontWeight) * 0.5;
      W.x0 = W.droop - Fstatic / W.k;
      const cc = 2 * Math.sqrt(W.k * Fstatic / GRAVITY);
      W.cBump = su.bumpRatio * cc; W.cReb = su.reboundRatio * cc;
      W.bumpGap = front ? su.bumpGapF : su.bumpGapR;
      W.maxTravel = W.droop + W.bumpGap + 0.07;
      W.rc = front ? su.rcF : su.rcR;
      W.track = tw;
      W.kP = spec.tire.slipRatioPeak;
    }
    this._fyAxle = new Float64Array(2);

    // cross-section creases (ground queried every step near them)
    this._edges = [];
    if (track && track.hw) {
      this._edges.push(track.hw, -track.hw);
      if (track.def && track.def.apronWidth) this._edges.push(track.hw + track.def.apronWidth);
    }
    this._gtmp = {}; this._ptmp = {}; this._stmp = {}; this._ctmp = {};
    this._projK = 0; this._tfx = 0; this._tfz = 1; this._tlx = 1; this._tlz = 0; this._tk = 0;

    // outputs / state not reset by reset()
    this.damage = { front: 0, rear: 0, left: 0, right: 0 };
    this.lastImpact = { speed: 0, x: 0, y: 0, z: 0, type: null, t: -1 };
    this.scraping = false; this.scrapePoint = { x: 0, y: 0, z: 0 }; this.scrapeIntensity = 0; this._scrapeT = -1;
    this.drafting = 0; this.draftDragMul = 1; this.draftFrontDfMul = 1; this.draftRearDfMul = 1;
    this.time = 0;
    this.s = 0; this.n = 0; this._goodS = 0; this._goodN = 0;
    this.softContact = false;   // set true on AI cars: AI-vs-AI contacts use PhysicsWorld soft contact
    this._limitSpeed = null; this._limI = 0;
    this.reset();
  }

  // ------------------------------------------------------------------------------------------------ public API
  reset() {
    const sp = this.spec;
    this.fuel = sp.fuelStart;
    this.mass = sp.massDry + this.fuel;
    for (const W of this.wheels) {
      W.wear = 0; W.tempC = sp.tire.tempStart; W.omega = 0; W.defX = 0; W.defY = 0; W.absF = 1; W.spin = 0;
      W.travel = W.droop; W.compression = 0; W.gValid = false;
    }
    this.damage.front = this.damage.rear = this.damage.left = this.damage.right = 0;
    this._applyDamageEffects();
    this.velocity.x = this.velocity.y = this.velocity.z = 0;
    this.angularVelocity.x = this.angularVelocity.y = this.angularVelocity.z = 0;
    this.gear = 1; this._shiftT = 0; this._sinceShift = 10; this._manualHold = 0; this._prevUp = false; this._prevDown = false;
    this.engineOmega = sp.engine.idleRpm / RPM; this.rpm = sp.engine.idleRpm; this._limiterCut = false;
    this._rack = 0; this._brakeP = 0; this._tcs = 1; this._escThr = 1; this._thrE = 0; this.engineLoad = 0; this.engineTorque = 0;
    this.clutch = 0; this._clutchLocked = false; this.clutchSlip = 0;
    this.speed = 0; this.speedKph = 0; this.latG = 0; this.longG = 0; this.heading = 0; this.lateralVelocity = 0; this.slipAngle = 0;
    this.yawRate = 0; this.brakeLights = false; this.ffb = 0; this.tireWear = 1; this.flipped = false; this._flipT = 0;
    this.lastImpact.type = null; this.lastImpact.t = -1; this.lastImpact.speed = 0;
    quatToBasis(this.quaternion, this._m);
  }

  // Spawn on the surface at (s, n) facing along the track, suspension at static compression.
  placeOnTrack(s, n = 0, speed = 0) {
    const tr = this.track;
    const wft = tr.worldFromTrack(s, n, this._ptmp);
    const x = wft.x, z = wft.z, theta = wft.theta;
    const curv = wft.curv || 0;
    const gq = tr.groundAt(x, z, s, this._gtmp);
    const nx = gq.nx, ny = gq.ny, nz = gq.nz;
    let fx = Math.sin(theta), fy = 0, fz = Math.cos(theta);
    const d = fx * nx + fy * ny + fz * nz; fx -= d * nx; fy -= d * ny; fz -= d * nz;
    const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    const lx = ny * fz - nz * fy, ly = nz * fx - nx * fz, lz = nx * fy - ny * fx;
    basisToQuat(lx, ly, lz, nx, ny, nz, fx, fy, fz, this.quaternion);
    quatToBasis(this.quaternion, this._m);
    const m = this._m;
    // CG = model origin (on the ground) + R*(0, cgY, cgZ)
    this.position.x = x + m[3] * this.cgY + m[6] * this.cgZ;
    this.position.y = gq.y + m[4] * this.cgY + m[7] * this.cgZ;
    this.position.z = z + m[5] * this.cgY + m[8] * this.cgZ;
    this.velocity.x = fx * speed; this.velocity.y = fy * speed; this.velocity.z = fz * speed;
    const yr = speed * curv;
    this.angularVelocity.x = nx * yr; this.angularVelocity.y = ny * yr; this.angularVelocity.z = nz * yr;
    this.s = gq.s; this.n = gq.n;
    for (const W of this.wheels) {
      W.omega = speed / this.r; W.defX = 0; W.defY = 0; W.travel = W.droop; W.gValid = false; W.gS = gq.s; W.absF = 1;
    }
    this._rack = 0; this._brakeP = 0; this._tcs = 1; this._shiftT = 0; this._sinceShift = 10; this._fyAxle[0] = this._fyAxle[1] = 0;
    this._limI = 0;
    // gear + engine speed for the spawn speed
    if (speed > 1) {
      const gb = this.spec.gearbox;
      let gsel = gb.ratios.length;
      for (let gi = 1; gi <= gb.ratios.length; gi++) {
        const rpm = speed / this.r * overallRatio(gb, gi) * RPM;
        if (rpm < gb.upRpm[gi] - 300) { gsel = gi; break; }
      }
      this.gear = gsel;
      this.engineOmega = Math.max(this.spec.engine.idleRpm / RPM, speed / this.r * overallRatio(gb, gsel));
    } else {
      this.gear = 1; this.engineOmega = this.spec.engine.idleRpm / RPM;
      // settle on the springs with the brakes on, then remove residual motion
      const inp = this.input, sv = [inp.throttle, inp.brake, inp.steer, inp.handbrake];
      inp.throttle = 0; inp.brake = 1; inp.steer = 0; inp.handbrake = 1;
      for (let i = 0; i < 160; i++) this._substep(1 / 480);
      [inp.throttle, inp.brake, inp.steer, inp.handbrake] = sv;
      this.velocity.x = this.velocity.y = this.velocity.z = 0;
      this.angularVelocity.x = this.angularVelocity.y = this.angularVelocity.z = 0;
      for (const W of this.wheels) { W.omega = 0; W.defX = 0; }
    }
    this._updateOutputs(0);
    return this;
  }

  // Put a flipped / stuck / off-track car back on the racing surface (keeps wear, fuel and damage).
  recover(speed = 0) {
    const tr = this.track;
    const hw = tr.hw || 10;
    const n = clamp(this.n, -hw + 2.5, hw - 2.5);
    this.placeOnTrack(this.s, n, speed);
  }

  // Pit stop service: fuel true (fill) or kg to add, tires true (new cold set), repair 0..1 (fraction of damage fixed).
  pitService(opts = {}) {
    const sp = this.spec;
    if (opts.fuel === true) this.fuel = sp.fuelCapacity;
    else if (typeof opts.fuel === 'number') this.fuel = clamp(this.fuel + opts.fuel, 0, sp.fuelCapacity);
    if (opts.tires) for (const W of this.wheels) { W.wear = 0; W.tempC = sp.tire.tempNew; }
    if (opts.repair) {
      const k = 1 - clamp(opts.repair, 0, 1), d = this.damage;
      d.front *= k; d.rear *= k; d.left *= k; d.right *= k;
      this._applyDamageEffects();
    }
    this.mass = sp.massDry + this.fuel;
  }

  // Smooth PI speed limiter (pit lane / pace car). null = off.
  setLimiter(speed) {
    if (speed === null || speed === undefined || !(speed > 0)) { this._limitSpeed = null; return; }
    if (this._limitSpeed === null) this._limI = 0;
    this._limitSpeed = speed;
  }

  // Steering helpers (also used by the AI). Angles are front-wheel angles in rad, + = left.
  maxSteerAngle(speed) {
    if (!this.assists.steerAssist) return this.spec.steer.lock;
    // table over speed (1 m/s bins), rebuilt every 0.5 s of sim time (tyre/damage state changes slowly)
    if (!this._steerTab || this.time - this._steerTabT > 0.5 || this.time < this._steerTabT) {
      this._syncEst();
      const tab = this._steerTab || (this._steerTab = new Float64Array(122));
      for (let i = 0; i < 122; i++) tab[i] = this._est.maxSteerAngle(i);
      this._steerTabT = this.time;
    }
    const x = Math.min(120.999, Math.abs(speed)), i = x | 0, t = x - i, tab = this._steerTab;
    return tab[i] + (tab[i + 1] - tab[i]) * t;
  }
  steerAngleFor(input, speed) { return clamp(input, -1, 1) * this.maxSteerAngle(speed); }
  steerInputFor(angle, speed) { return clamp(angle / this.maxSteerAngle(speed), -1, 1); }

  // Analytic limits for AI planning (reflect current mass / tyre temp + wear / damage / draft).
  maxLateralAccel(speed, bank = 0) { this._syncEst(); return this._est.maxLateralAccel(speed, bank); }
  maxCornerSpeed(curvature, bank = 0) { this._syncEst(); return this._est.maxCornerSpeed(curvature, bank); }
  accelAt(speed) { this._syncEst(); return this._est.accelAt(speed); }
  brakeAt(speed) { this._syncEst(); return this._est.brakeAt(speed); }
  get topSpeed() { return this._est.topSpeed; }

  // Transform of the 3D model origin (mid-wheelbase, ground plane at static ride height).
  getModelTransform(outPos, outQuat) {
    const m = this._m, p = this.position;
    outPos.x = p.x - m[3] * this.cgY - m[6] * this.cgZ;
    outPos.y = p.y - m[4] * this.cgY - m[7] * this.cgZ;
    outPos.z = p.z - m[5] * this.cgY - m[8] * this.cgZ;
    if (outQuat) { const q = this.quaternion; outQuat.x = q.x; outQuat.y = q.y; outQuat.z = q.z; outQuat.w = q.w; }
    return outPos;
  }

  // Advance by dt (split into internal steps <= maxSubstep).
  step(dt) {
    if (!(dt > 0)) return;
    const n = Math.max(1, Math.ceil(dt / this.maxSubstep - 1e-6));
    const h = dt / n;
    if (!this._finite()) this._sanitize();
    for (let i = 0; i < n; i++) this._substep(h);
    if (!this._finite()) this._sanitize();
  }

  _finite() {
    const p = this.position, v = this.velocity, w = this.angularVelocity, q = this.quaternion, W = this.wheels;
    return Number.isFinite(p.x + p.y + p.z + v.x + v.y + v.z + w.x + w.y + w.z + q.x + q.y + q.z + q.w + this.engineOmega +
      W[0].omega + W[1].omega + W[2].omega + W[3].omega + W[0].defX + W[1].defX + W[2].defX + W[3].defX + W[0].defY + W[1].defY + W[2].defY + W[3].defY + W[0].tempC);
  }

  // Last-resort guard: a non-finite state never propagates; the car is put back at rest on the track.
  _sanitize() {
    this.nanResets = (this.nanResets || 0) + 1;
    this.s = this._goodS; this.n = this._goodN;
    this.quaternion.x = this.quaternion.y = this.quaternion.z = 0; this.quaternion.w = 1;
    for (const W of this.wheels) { if (!Number.isFinite(W.tempC)) W.tempC = this.spec.tire.tempStart; W.Fx = W.Fy = W.Fz = W.Fs = 0; }
    this._fyAxle[0] = this._fyAxle[1] = 0;
    this.latG = this.longG = 0; this._pvx = this._pvy = this._pvz = undefined;
    const hw = this.track.hw || 10;
    this.placeOnTrack(this._goodS, clamp(this._goodN, -hw + 2.5, hw - 2.5), 0);
  }

  // ------------------------------------------------------------------------------------------------ rigid-body helpers
  // velocity of a world point -> out
  velocityAt(px, py, pz, out) {
    const v = this.velocity, w = this.angularVelocity, p = this.position;
    const rx = px - p.x, ry = py - p.y, rz = pz - p.z;
    out.x = v.x + w.y * rz - w.z * ry; out.y = v.y + w.z * rx - w.x * rz; out.z = v.z + w.x * ry - w.y * rx;
    return out;
  }
  // world inverse inertia applied to (x,y,z) -> out
  invInertiaMul(x, y, z, out) {
    const m = this._m, I = this.spec.inertia, s = this.mass / this.spec.massRef;
    const bx = (m[0] * x + m[1] * y + m[2] * z) / (I.pitch * s);
    const by = (m[3] * x + m[4] * y + m[5] * z) / (I.yaw * s);
    const bz = (m[6] * x + m[7] * y + m[8] * z) / (I.roll * s);
    out.x = m[0] * bx + m[3] * by + m[6] * bz; out.y = m[1] * bx + m[4] * by + m[7] * bz; out.z = m[2] * bx + m[5] * by + m[8] * bz;
    return out;
  }
  // inverse effective mass for an impulse along unit n at world point P
  invMassAt(px, py, pz, nx, ny, nz) {
    const p = this.position, rx = px - p.x, ry = py - p.y, rz = pz - p.z;
    const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx;
    const t = this.invInertiaMul(cx, cy, cz, _iv);
    // (I^-1 (r x n)) x r . n
    const qx = t.y * rz - t.z * ry, qy = t.z * rx - t.x * rz, qz = t.x * ry - t.y * rx;
    return 1 / this.mass + qx * nx + qy * ny + qz * nz;
  }
  applyImpulse(px, py, pz, jx, jy, jz) {
    const v = this.velocity, w = this.angularVelocity, p = this.position, im = 1 / this.mass;
    v.x += jx * im; v.y += jy * im; v.z += jz * im;
    const rx = px - p.x, ry = py - p.y, rz = pz - p.z;
    const t = this.invInertiaMul(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx, _iv);
    w.x += t.x; w.y += t.y; w.z += t.z;
  }

  // Accumulate impact damage (called by PhysicsWorld). Point in world coords, energy in J.
  addDamage(px, py, pz, energy) {
    const sc = this.options.damageScale;
    if (!(sc > 0) || energy <= 0) return;
    const amount = sc * energy / 330000;   // ~22 m/s normal hit into a wall = one side destroyed
    const m = this._m, p = this.position;
    const rx = px - p.x, ry = py - p.y, rz = pz - p.z;
    const lx = (rx * m[0] + ry * m[1] + rz * m[2]) / this.boxHW;
    const lz = (rx * m[6] + ry * m[7] + rz * m[8] - this.boxCz) / this.boxHL;
    let wf = smoothstep(0.35, 0.95, lz), wr = smoothstep(0.35, 0.95, -lz), wl = smoothstep(0.3, 0.95, lx), wri = smoothstep(0.3, 0.95, -lx);
    let sum = wf + wr + wl + wri;
    if (sum < 1e-3) { if (Math.abs(lx) > Math.abs(lz)) { if (lx > 0) wl = 1; else wri = 1; } else if (lz > 0) wf = 1; else wr = 1; sum = 1; }
    const d = this.damage;
    d.front = Math.min(1, d.front + amount * wf / sum); d.rear = Math.min(1, d.rear + amount * wr / sum);
    d.left = Math.min(1, d.left + amount * wl / sum); d.right = Math.min(1, d.right + amount * wri / sum);
    this._applyDamageEffects();
  }

  _markScrape(px, py, pz, intensity) {
    this._scrapeT = this.time;
    this.scrapePoint.x = px; this.scrapePoint.y = py; this.scrapePoint.z = pz;
    this.scrapeIntensity = Math.max(this.scrapeIntensity * 0.9, clamp(intensity, 0, 1));
  }

  _applyDamageEffects() {
    const d = this.damage;
    this._dmgDrag = 1 + 0.07 * d.front + 0.03 * d.rear + 0.015 * (d.left + d.right);
    this._dmgDfF = 1 - 0.28 * d.front;
    this._dmgDfR = 1 - 0.22 * d.rear;
    this._dmgPower = 1 - 0.1 * smoothstep(0.45, 1, d.front);
    this._steerBias = 0.010 * (d.left - d.right) + 0.004 * d.front * (d.left >= d.right ? 1 : -1) * (d.front > 0.3 ? 1 : 0);
    this._dmgGripL = 1 - 0.06 * d.left; this._dmgGripR = 1 - 0.06 * d.right;
  }

  _syncEst() {
    const W = this.wheels, tm = this.tireModel;
    let gf = 0, gr = 0;
    for (let i = 0; i < 4; i++) {
      const g = tm.tempFactor(W[i].tempC) * tm.wearFactor(1 - W[i].wear) * (W[i].left ? this._dmgGripL : this._dmgGripR);
      if (i < 2) gf += 0.5 * g; else gr += 0.5 * g;
    }
    this._est.setState(this.mass, gf, gr, this._dmgDrag * this.draftDragMul, this._dmgDfF * this.draftFrontDfMul, this._dmgDfR * this.draftRearDfMul, this._dmgPower);
  }

  // ------------------------------------------------------------------------------------------------ ground cache
  _ground(W, qx, qz) {
    const dx = qx - W.gqx, dz = qz - W.gqz;
    if (W.gValid && !W.gEdge && dx * dx + dz * dz < this.groundCacheDist * this.groundCacheDist) return;
    const g = this.track.groundAt(qx, qz, W.gValid ? W.gS : this.s, this._gtmp);
    W.gqx = qx; W.gqz = qz; W.gpy = g.y; W.gnx = g.nx; W.gny = g.ny; W.gnz = g.nz;
    W.gGrip = g.grip; W.gSurf = g.surface; W.gS = g.s; W.gN = g.n; W.gValid = true;
    let edge = false;
    for (let k = 0; k < this._edges.length; k++) if (Math.abs(g.n - this._edges[k]) < 0.7) edge = true;
    W.gEdge = edge;
  }

  // ------------------------------------------------------------------------------------------------ controls
  _controls(h, vf, vl, wYaw) {
    const sp = this.spec, inp = this.input, as = this.assists, W = this.wheels;
    let thr = clamp(+inp.throttle || 0, 0, 1), brk = clamp(+inp.brake || 0, 0, 1);
    const hb = clamp(+inp.handbrake || 0, 0, 1);
    // ---- speed limiter (smooth PI on throttle, gentle brake above the limit)
    if (this._limitSpeed !== null) {
      const e = this._limitSpeed - vf;
      const raw = 0.18 * e + this._limI;
      if (raw > 0 && raw < 1) this._limI = clamp(this._limI + e * h * 0.35, -0.2, 0.7);   // anti-windup
      const cap = clamp(raw, 0, 1);
      if (thr > cap) thr = cap;
      if (e < -1.2) brk = Math.max(brk, clamp(-(e + 1.2) * 0.12, 0, 0.6));
    }
    this._thrIn = thr; this._brkIn = brk;
    this._gearbox(h, thr, brk, vf);

    // ---- steering: driver angle (speed-sensitive with steerAssist) + damage toe + auto counter-steer
    const vAbs = Math.abs(vf);
    const steerIn = clamp(+inp.steer || 0, -1, 1);
    let dCmd = steerIn * this.maxSteerAngle(vAbs) + this._steerBias;
    const tanAp = this.tireModel.tanAp0;
    const tanAr = vf > 3 ? (vl - wYaw * this.bDist) / vf : 0;
    const tanAf = vf > 3 ? (vl + wYaw * this.aDist) / vf : 0;
    if (as.steerAssist && vf > 4) {
      const ex = Math.abs(tanAr) / tanAp;
      if (ex > 0.9) {
        const dAlign = Math.atan(tanAf);
        const wgt = 0.85 * smoothstep(0.9, 2.0, ex);
        dCmd += (dAlign - dCmd) * wgt;
      }
    }
    const lock = sp.steer.lock;
    dCmd = clamp(dCmd, -lock, lock);
    const rate = sp.steer.rate * h;
    this._rack += clamp(dCmd - this._rack, -rate, rate);
    const rk = this._rack, ack = sp.steer.ackermann * rk * rk * W[0].track / (2 * this.wheelbase);
    W[0].steer = rk + ack; W[1].steer = rk - ack; W[2].steer = 0; W[3].steer = 0;

    // ---- brakes: hydraulic lag, bias, ABS, handbrake, stability control
    this._brakeP += (brk - this._brakeP) * Math.min(1, h / sp.brakes.lag);
    const bp = this._brakeP;
    const Tf = sp.brakes.maxTorque * sp.brakes.bias * 0.5 * bp, Tr = sp.brakes.maxTorque * (1 - sp.brakes.bias) * 0.5 * bp;
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      if (as.abs && bp > 0.02 && Wh.onGround) {
        const lam = -Wh.kN;   // normalised longitudinal slip (+ = locking)
        if (lam > 1.08 || (Wh.sN > 1.15 && lam > 0.3)) Wh.absF = Math.max(0.08, Wh.absF - h * 16);
        else Wh.absF = Math.min(1, Wh.absF + h * 7);
      } else Wh.absF = 1;
      Wh.brakeT = (i < 2 ? Tf : Tr) * Wh.absF;
    }
    if (hb > 0) { W[2].brakeT += hb * sp.brakes.handbrakeTorque; W[3].brakeT += hb * sp.brakes.handbrakeTorque; }
    let escThr = 1;
    this.escActive = false;
    if (as.stability && vf > 6) {
      const exR = Math.abs(tanAr) / tanAp;
      const exF = Math.abs(tanAf - rk) / tanAp;
      if (exR > 1.0) {
        const T = clamp((exR - 1.0) * 3200, 0, 2200);
        W[tanAr < 0 ? 1 : 0].brakeT += T;
        escThr = 1 - clamp((exR - 1.0) * 1.4, 0, 0.8);
        this.escActive = true;
      } else if (exF > 1.25 && exR < 0.8) {
        const T = clamp((exF - 1.25) * 1500, 0, 900);
        W[wYaw > 0 ? 2 : 3].brakeT += T;
        escThr = 1 - clamp((exF - 1.25) * 0.8, 0, 0.5);
        this.escActive = true;
      }
    }
    // ---- traction control on the driven (rear) wheels
    if (as.tcs && this.gear !== 0) {
      let over = 0;
      for (let i = 2; i < 4; i++) {
        const Wh = W[i]; if (!Wh.onGround) continue;
        const kn = Wh.kN * (this.gear < 0 ? -1 : 1);
        const o = Math.max(kn - 1.0, kn > 0.2 ? Wh.sN - 1.12 : 0);
        if (o > over) over = o;
      }
      if (over > 0) this._tcs = Math.max(0, this._tcs - h * (5 + 50 * over));
      else this._tcs = Math.min(1, this._tcs + h * 2.2);
    } else this._tcs = 1;
    this.tcsActive = this._tcs < 0.98;
    this._escThr = escThr;

    // ---- engine command
    const e = sp.engine;
    const rpm = this.engineOmega * RPM;
    let thrE = thr * this._tcs * escThr;
    if (this._shiftT > 0) thrE = 0;
    if (rpm > e.limitRpm) this._limiterCut = true; else if (rpm < e.limitRpm - 140) this._limiterCut = false;
    if (this._limiterCut) thrE = 0;
    if (this.fuel > 0) thrE = Math.max(thrE, clamp((e.idleRpm + 120 - rpm) / 400, 0, 0.3));
    else thrE = 0;
    this._thrE = thrE;
    this.brakeLights = bp > 0.05;
  }

  _gearbox(h, thr, brk, vf) {
    const sp = this.spec, gb = sp.gearbox, n = gb.ratios.length, inp = this.input;
    this._sinceShift += h;
    if (this._shiftT > 0) this._shiftT -= h;
    const up = !!inp.shiftUp, dn = !!inp.shiftDown;
    if (up && !this._prevUp) this._manualShift(+1, vf);
    if (dn && !this._prevDown) this._manualShift(-1, vf);
    this._prevUp = up; this._prevDown = dn;
    if (!this.assists.autoShift || this._shiftT > 0) return;
    if (this._manualHold > 0) { this._manualHold -= h; return; }
    const g = this.gear;
    if (inp.reverse) { if (g !== -1 && vf < 1.0) this._shiftTo(-1, 0.25); return; }
    if (g <= 0) { if (g === 0 || vf > -1.0) this._shiftTo(1, 0.2); return; }
    const W = this.wheels;
    const rpmW = Math.abs(0.5 * (W[2].omega + W[3].omega) * overallRatio(gb, g)) * RPM;
    const lim = sp.engine.limitRpm;
    if (g < n && rpmW > gb.upRpm[g] && this._sinceShift > 0.35) {
      const hold = Math.abs(this.latG) > 0.75 && thr > 0.05 && thr < 0.9 && rpmW < lim - 150;
      if (!hold) { this._shiftTo(g + 1, gb.shiftTime); return; }
    }
    if (g > 1 && this._sinceShift > 0.7) {
      const rpmLower = rpmW * gb.ratios[g - 2] / gb.ratios[g - 1];
      if (rpmLower < gb.upRpm[g - 1] - 350) {
        let want = false;
        if (rpmW < 3300) want = true;
        else if (brk > 0.25 && rpmLower < lim - 1300) want = true;
        else if (thr > 0.85) {
          const c = this.engineCurve;
          if (c.torque(rpmLower) * gb.ratios[g - 2] > 1.12 * c.torque(rpmW) * gb.ratios[g - 1]) want = true;
        }
        if (want) this._shiftTo(g - 1, gb.shiftTime);
      }
    }
  }

  _shiftTo(g, t) {
    if (g === this.gear) return;
    this.gear = g; this._shiftT = t; this._sinceShift = 0;
  }

  _manualShift(dir, vf) {
    const gb = this.spec.gearbox, n = gb.ratios.length;
    let t = this.gear + dir;
    if (t > n) return;
    if (t < -1) return;
    if (t === -1 && vf > 2) return;
    if (dir < 0 && t >= 1) {
      const W = this.wheels;
      const rpm = Math.abs(0.5 * (W[2].omega + W[3].omega) * overallRatio(gb, t)) * RPM;
      if (rpm > this.spec.engine.limitRpm + 400) return;   // over-rev protection
    }
    this._shiftTo(t, t > 0 && this.gear > 0 ? gb.shiftTime : 0.2);
    this._manualHold = this.assists.autoShift ? 2.0 : 0;
  }

  // ------------------------------------------------------------------------------------------------ main step
  _substep(h) {
    const sp = this.spec, W = this.wheels, p = this.position, v = this.velocity, w = this.angularVelocity, m = this._m;
    const tm = this.tireModel, tp = sp.tire, r = this.r;
    this.time += h;
    const mass = this.mass;
    const Xx = m[0], Xy = m[1], Xz = m[2], Yx = m[3], Yy = m[4], Yz = m[5], Zx = m[6], Zy = m[7], Zz = m[8];
    const vf = v.x * Zx + v.y * Zy + v.z * Zz, vl = v.x * Xx + v.y * Xy + v.z * Xz;
    const wYaw = w.x * Yx + w.y * Yy + w.z * Yz;

    this._controls(h, vf, vl, wYaw);

    let FX = 0, FY = 0, FZ = 0, TX = 0, TY = 0, TZ = 0;   // non-gravity force + torque about CG

    // ---------------------------------------------------------------- suspension geometry + ground
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      const hx = p.x + Xx * Wh.bx + Yx * Wh.by + Zx * Wh.bz;
      const hy = p.y + Xy * Wh.bx + Yy * Wh.by + Zy * Wh.bz;
      const hz = p.z + Xz * Wh.bx + Yz * Wh.by + Zz * Wh.bz;
      Wh.mx = hx; Wh.my = hy; Wh.mz = hz;
      this._ground(Wh, hx - Yx * r, hz - Yz * r);
      const nx = Wh.gnx, ny = Wh.gny, nz = Wh.gnz;
      // signed height of the droop-hub above the tangent plane
      const dist = (hy - Wh.gpy) * ny + (hx - Wh.gqx) * nx + (hz - Wh.gqz) * nz;
      const cosA = nx * Yx + ny * Yy + nz * Yz;
      Wh.cosA = cosA;
      const x = cosA > 0.25 ? (r - dist) / cosA : -1;
      if (x > 0) {
        Wh.onGround = true; Wh.travel = x < Wh.maxTravel ? x : Wh.maxTravel;
        const rx = hx - p.x, ry = hy - p.y, rz = hz - p.z;
        const vhx = v.x + w.y * rz - w.z * ry, vhy = v.y + w.z * rx - w.x * rz, vhz = v.z + w.x * ry - w.y * rx;
        Wh.xdot = -(vhx * nx + vhy * ny + vhz * nz) / cosA;
      } else { Wh.onGround = false; Wh.travel = 0; Wh.xdot = 0; }
    }
    const su = sp.susp, knee = su.dampKnee, kbs = su.bumpStopK, kbs2 = su.bumpStopK2;
    for (let ax = 0; ax < 2; ax++) {
      const L = W[2 * ax], R = W[2 * ax + 1];
      const arb = (ax === 0 ? su.arbF : su.arbR) * (L.travel - R.travel);
      for (let sd = 0; sd < 2; sd++) {
        const Wh = sd === 0 ? L : R;
        if (!Wh.onGround) { Wh.Fs = 0; continue; }
        const x = Wh.travel;
        let F = Wh.k * (x - Wh.x0); if (F < 0) F = 0;
        const xd = Wh.xdot, axd = xd < 0 ? -xd : xd, c = xd > 0 ? Wh.cBump : Wh.cReb;
        const Fd = axd < knee ? c * axd : c * (knee + 0.45 * (axd - knee));
        F += xd > 0 ? Fd : -Fd;
        let e = x - Wh.droop - Wh.bumpGap;
        if (e > 0) { if (e > 0.06) e = 0.06; F += kbs * e + kbs2 * e * e; }
        F += sd === 0 ? arb : -arb;
        // bounded: beyond full bump the floor/sill body contacts carry the load
        Wh.Fs = F > 0 ? Math.min(F / Wh.cosA, 70000) : 0;
      }
    }

    // ---------------------------------------------------------------- aero
    const ae = sp.aero;
    {
      const V2 = v.x * v.x + v.y * v.y + v.z * v.z;
      if (V2 > 0.25) {
        const V = Math.sqrt(V2);
        const side = (vl * vl) / V2;
        const cd = ae.CdA * this._dmgDrag * this.draftDragMul * (1 + ae.yawDrag * side);
        const k = -0.5 * ae.rho * cd * V;
        const dx = k * v.x, dy = k * v.y, dz = k * v.z;
        // drag acts at the centre of pressure height
        const ch = ae.cpHeight - this.cgY;
        const px = Yx * ch, py = Yy * ch, pz = Yz * ch;
        FX += dx; FY += dy; FZ += dz;
        TX += py * dz - pz * dy; TY += pz * dx - px * dz; TZ += px * dy - py * dx;
        // downforce (forward-speed based; small lift when travelling backwards / sideways: roof flaps)
        const q = 0.5 * ae.rho * vf * vf * (vf >= 0 ? 1 : -0.15) * (1 - 0.8 * side);
        const hF = 0.5 * (W[0].travel + W[1].travel) - W[0].droop, hR = 0.5 * (W[2].travel + W[3].travel) - W[2].droop;
        const rh = sp.geometry.rideHeight;
        const rhF = clamp(1 + ae.heightSensF * hF / rh, 0.85, 1.3) * (hF > 0.75 * rh ? 0.85 : 1);
        const rhR = clamp(1 + ae.heightSensR * hR / rh, 0.85, 1.25);
        const LF = q * ae.ClA * ae.balance * rhF * this._dmgDfF * this.draftFrontDfMul;
        const LR = q * ae.ClA * (1 - ae.balance) * rhR * this._dmgDfR * this.draftRearDfMul;
        this.downforce = LF + LR;
        // apply along -Y at the axles (0.3 m above ground)
        const ay = 0.3 - this.cgY;
        for (let k2 = 0; k2 < 2; k2++) {
          const Lf = k2 === 0 ? LF : LR, az = k2 === 0 ? this.aDist : -this.bDist;
          const fx = -Yx * Lf, fy = -Yy * Lf, fz = -Yz * Lf;
          const rx = Yx * ay + Zx * az, ry = Yy * ay + Zy * az, rz = Yz * ay + Zz * az;
          FX += fx; FY += fy; FZ += fz;
          TX += ry * fz - rz * fy; TY += rz * fx - rx * fz; TZ += rx * fy - ry * fx;
        }
      } else this.downforce = 0;
    }

    // ---------------------------------------------------------------- tyres (pre-solve)
    const temp = tm;
    const sigY = tp.relaxLat, sigX = tp.relaxLong, tauD = tp.lowSpeedDamp;
    const muRatio = tp.muX / tp.mu;
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      if (!Wh.onGround) {
        Wh.Fz = 0; Wh.Fx0 = 0; Wh.Fy = 0; Wh.Kf = 0; Wh.defX *= 0.8; Wh.defY *= 0.8; Wh.sN = 0; Wh.kN = 0; Wh.aN = 0;
        Wh.Vx = 0; Wh.Vy = 0; Wh.axDen = 1;
        continue;
      }
      const nx = Wh.gnx, ny = Wh.gny, nz = Wh.gnz;
      // load incl. geometric (roll-centre) lateral load transfer from the previous step
      const ax = i < 2 ? 0 : 1;
      const geo = this._fyAxle[ax] * Wh.rc / Wh.track * (Wh.left ? -1 : 1);
      let Fz = Wh.Fs + geo; if (Fz < 0) Fz = 0; else if (Fz > 45000) Fz = 45000;
      Wh.Fz = Fz;
      // wheel heading projected on the ground plane
      const cs = Math.cos(Wh.steer), sn = Math.sin(Wh.steer);
      let fx = Zx * cs + Xx * sn, fy = Zy * cs + Xy * sn, fz = Zz * cs + Xz * sn;
      const dn = fx * nx + fy * ny + fz * nz; fx -= dn * nx; fy -= dn * ny; fz -= dn * nz;
      const fl = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz); fx *= fl; fy *= fl; fz *= fl;
      const lx = ny * fz - nz * fy, ly = nz * fx - nx * fz, lz = nx * fy - ny * fx;
      Wh.fx = fx; Wh.fy = fy; Wh.fz = fz; Wh.lx = lx; Wh.ly = ly; Wh.lz = lz;
      // contact point = hub - N r
      const t = Wh.travel;
      const cx = Wh.mx + Yx * t - nx * r, cy = Wh.my + Yy * t - ny * r, cz = Wh.mz + Yz * t - nz * r;
      Wh.cx = cx; Wh.cy = cy; Wh.cz = cz;
      const rx = cx - p.x, ry = cy - p.y, rz = cz - p.z;
      const vcx = v.x + w.y * rz - w.z * ry, vcy = v.y + w.z * rx - w.x * rz, vcz = v.z + w.x * ry - w.y * rx;
      const Vx = vcx * fx + vcy * fy + vcz * fz, Vy = vcx * lx + vcy * ly + vcz * lz;
      Wh.Vx = Vx; Wh.Vy = Vy;
      // friction coefficient: base * axle balance * surface * load * temperature * wear * damage
      const gripState = temp.tempFactor(Wh.tempC) * temp.wearFactor(1 - Wh.wear) * (Wh.left ? this._dmgGripL : this._dmgGripR);
      Wh.grip = gripState * Wh.gGrip;
      const mu = tp.mu * (i < 2 ? tp.gripFront : tp.gripRear) * Wh.grip * tm.loadFactor(Fz);
      Wh.mu = mu; Wh.muX = mu * muRatio;
      // transient slips (backward-Euler relaxation)
      const aVx = Vx < 0 ? -Vx : Vx;
      const dY = 1 + aVx * h / sigY;
      Wh.defY = (Wh.defY + Vy * h) / dY;
      const dX = 1 + aVx * h / sigX;
      Wh.axDen = dX;
      const slipV = Wh.omega * r - Vx;
      const defX = (Wh.defX + slipV * h) / dX;
      const low = aVx < 4 ? (1 - aVx * 0.25) * (1 - aVx * 0.25) : 0;
      let tanA = (Wh.defY + tauD * low * Vy) / sigY;
      let kap = (defX + tauD * low * slipV) / sigX;
      const tAp = tm.tanAlphaPeak(Fz), kP = tm.kappaPeak(Fz);
      Wh.kP = kP;
      let sx = kap / kP, sy = tanA / tAp;
      let s = Math.sqrt(sx * sx + sy * sy);
      if (s > S_MAX) { const k = S_MAX / s; sx *= k; sy *= k; s = S_MAX; Wh.defY *= k; }
      Wh.sN = s; Wh.kN = sx; Wh.aN = sy;
      // rubber friction falls with sliding speed once the patch is fully sliding (past the peak): spun / locked
      // tyres slide on at ~70 % of peak instead of tripping the car on the banking
      if (s > 0.9) {
        const vs = Math.sqrt(slipV * slipV + Vy * Vy);
        const red = 1 - tp.slideFade * smoothstep(0.9, 2.6, s) * smoothstep(2, 16, vs);
        Wh.mu *= red; Wh.muX *= red;
      }
      const fos = tm.shapeOverS(s);
      Wh.Fx0 = Wh.muX * Fz * fos * sx;
      Wh.Fy = -Wh.mu * Fz * fos * sy;
      // d(Fx)/d(omega) (secant): implicit tyre damping for the driveline solve
      Wh.Kf = Wh.muX * Fz * fos / kP * r * (h / dX + tauD * low) / sigX;
    }

    // ---------------------------------------------------------------- driveline (engine, clutch, LSD, brakes)
    this._driveline(h);

    // ---------------------------------------------------------------- tyre forces -> body
    let fyF = 0, fyR = 0, ffb = 0;
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      if (!Wh.onGround) { Wh.Fx = 0; Wh.Fy = 0; continue; }
      let Fx = Wh.Fx, Fy = Wh.Fy;
      const Fz = Wh.Fz;
      // friction-ellipse clamp
      const ex = Fx / (Wh.muX * Fz + 1e-6), ey = Fy / (Wh.mu * Fz + 1e-6), e2 = ex * ex + ey * ey;
      if (e2 > 1) { const k = 1 / Math.sqrt(e2); Fx *= k; Fy *= k; }
      Wh.Fx = Fx; Wh.Fy = Fy;
      if (i < 2) { fyF += Fy; ffb -= Fy * 0.045 * Math.max(0, 1 - 0.6 * Wh.sN); } else fyR += Fy;
      const nx = Wh.gnx, ny = Wh.gny, nz = Wh.gnz;
      const Fn = Wh.Fs;
      // normal + longitudinal at the contact point
      const gx = nx * Fn + Wh.fx * Fx, gy = ny * Fn + Wh.fy * Fx, gz = nz * Fn + Wh.fz * Fx;
      const rx = Wh.cx - p.x, ry = Wh.cy - p.y, rz = Wh.cz - p.z;
      FX += gx; FY += gy; FZ += gz;
      TX += ry * gz - rz * gy; TY += rz * gx - rx * gz; TZ += rx * gy - ry * gx;
      // lateral at the roll centre height
      const lx = Wh.lx * Fy, ly = Wh.ly * Fy, lz = Wh.lz * Fy;
      const rc = Wh.rc;
      const qx = rx + nx * rc, qy = ry + ny * rc, qz = rz + nz * rc;
      FX += lx; FY += ly; FZ += lz;
      TX += qy * lz - qz * ly; TY += qz * lx - qx * lz; TZ += qx * ly - qy * lx;
    }
    this._fyAxle[0] = fyF; this._fyAxle[1] = fyR;
    this.ffb = clamp(ffb / 900, -1, 1);

    // ---------------------------------------------------------------- body vs ground (bottoming, roll-overs)
    {
      const bp = this.bodyPts;
      for (let k = 0; k < bp.length; k += 4) {
        const bx = bp[k], by = bp[k + 1], bz = bp[k + 2], Wh = W[bp[k + 3]];
        if (!Wh.gValid) continue;
        const qx = p.x + Xx * bx + Yx * by + Zx * bz, qy = p.y + Xy * bx + Yy * by + Zy * bz, qz = p.z + Xz * bx + Yz * by + Zz * bz;
        const nx = Wh.gnx, ny = Wh.gny, nz = Wh.gnz;
        const pen = -((qy - Wh.gpy) * ny + (qx - Wh.gqx) * nx + (qz - Wh.gqz) * nz);
        if (pen <= 0) continue;
        const rx = qx - p.x, ry = qy - p.y, rz = qz - p.z;
        const vx = v.x + w.y * rz - w.z * ry, vy = v.y + w.z * rx - w.x * rz, vz = v.z + w.x * ry - w.y * rx;
        const vn = vx * nx + vy * ny + vz * nz;
        let Fn = 350000 * Math.min(pen, 0.25) - 22000 * vn; if (Fn < 0) Fn = 0;
        const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz;
        const vt = Math.sqrt(tx * tx + ty * ty + tz * tz);
        const kf = -0.55 * Fn / Math.max(vt, 0.6);
        const gx = nx * Fn + tx * kf, gy = ny * Fn + ty * kf, gz = nz * Fn + tz * kf;
        FX += gx; FY += gy; FZ += gz;
        TX += ry * gz - rz * gy; TY += rz * gx - rx * gz; TZ += rx * gy - ry * gx;
        if (vt > 3) this._markScrape(qx, qy, qz, Math.min(1, Fn / 8000) * Math.min(1, vt / 20));
      }
    }

    // ---------------------------------------------------------------- integrate (semi-implicit Euler)
    const im = 1 / mass;
    v.x += FX * im * h; v.y += (FY * im - GRAVITY) * h; v.z += FZ * im * h;
    {
      const I = sp.inertia, sc = mass / sp.massRef;
      const Ix = I.pitch * sc, Iy = I.yaw * sc, Iz = I.roll * sc;
      // body-frame torque and angular velocity
      const tbx = TX * Xx + TY * Xy + TZ * Xz, tby = TX * Yx + TY * Yy + TZ * Yz, tbz = TX * Zx + TY * Zy + TZ * Zz;
      let wbx = w.x * Xx + w.y * Xy + w.z * Xz, wby = w.x * Yx + w.y * Yy + w.z * Yz, wbz = w.x * Zx + w.y * Zy + w.z * Zz;
      // gyroscopic term  w x (I w)
      const gx = wby * Iz * wbz - wbz * Iy * wby, gy = wbz * Ix * wbx - wbx * Iz * wbz, gz = wbx * Iy * wby - wby * Ix * wbx;
      wbx += h * (tbx - gx) / Ix; wby += h * (tby - gy) / Iy; wbz += h * (tbz - gz) / Iz;
      w.x = Xx * wbx + Yx * wby + Zx * wbz; w.y = Xy * wbx + Yy * wby + Zy * wbz; w.z = Xz * wbx + Yz * wby + Zz * wbz;
    }
    {
      // safety net (never reached in normal driving): bounded body rates
      const w2 = w.x * w.x + w.y * w.y + w.z * w.z;
      if (w2 > 900) { const k = 30 / Math.sqrt(w2); w.x *= k; w.y *= k; w.z *= k; }
      const v2 = v.x * v.x + v.y * v.y + v.z * v.z;
      if (v2 > 40000) { const k = 200 / Math.sqrt(v2); v.x *= k; v.y *= k; v.z *= k; }
    }
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    {
      const q = this.quaternion, hh = 0.5 * h;
      const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
      q.x += hh * (w.x * qw + w.y * qz - w.z * qy);
      q.y += hh * (w.y * qw + w.z * qx - w.x * qz);
      q.z += hh * (w.z * qw + w.x * qy - w.y * qx);
      q.w -= hh * (w.x * qx + w.y * qy + w.z * qz);
      const nq = 1 / Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
      q.x *= nq; q.y *= nq; q.z *= nq; q.w *= nq;
    }
    quatToBasis(this.quaternion, m);

    // ---------------------------------------------------------------- tyre thermals, wear, fuel
    const V = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
    const cool = tp.coolBase + tp.coolSpeed * Math.sqrt(V);
    const wearScale = this.options.tireWearScale * (1 + 0.5 * this.drafting);
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      let Pslip = 0, Proll = 0;
      if (Wh.onGround) {
        const sv = Wh.omega * r - Wh.Vx;
        Pslip = Math.abs(Wh.Fx * sv) + Math.abs(Wh.Fy * Wh.Vy);
        Proll = tp.rollingResistance * Wh.Fz * Math.abs(Wh.Vx);
        const hot = Wh.tempC > 110 ? 1 + (Wh.tempC - 110) / 40 : 1;   // overheated rubber wears faster
        Wh.wear = Math.min(1, Wh.wear + h * wearScale * hot * SURF_WEAR[Wh.gSurf] * (tp.wearSlip * Pslip + tp.wearRoll * Wh.Fz * Math.abs(Wh.Vx)));
      }
      Wh.slidePower = Pslip;
      Wh.tempC += h * (tp.heatSlip * Pslip + tp.heatRoll * Proll - cool * (Wh.tempC - tp.tempAmbient)) / tp.heatCapacity;
    }
    const Pe = this.engineTorque * this.engineOmega;
    if (Pe > 0 && this.fuel > 0) {
      this.fuel = Math.max(0, this.fuel - h * sp.engine.bsfc * Pe * this.options.fuelScale);
      this.mass = sp.massDry + this.fuel;
    }
    this._updateOutputs(h);
  }

  // Velocity-level projected Gauss-Seidel over engine, clutch, limited-slip diff and the four brakes.
  // Each wheel carries its tyre's implicit damping (Ieff = I + h r dFx/domega) so the stiff slip dynamics are stable.
  _driveline(h) {
    const sp = this.spec, W = this.wheels, r = this.r, e = sp.engine, gb = sp.gearbox, tp = sp.tire;
    const Iw = tp.wheelInertia, Ie = e.inertia;
    // engine torque
    const rpm = this.engineOmega * RPM;
    const thr = this._thrE;
    const Tfull = this.engineCurve.torque(rpm) * this._dmgPower;
    let Te = thr * Tfull - (1 - thr) * this.engineCurve.friction(rpm);
    this.engineTorque = Te;
    const G = this._shiftT > 0 ? 0 : overallRatio(gb, this.gear);
    // auto clutch
    let cap = 0;
    if (G !== 0) {
      const wR = 0.5 * (W[2].omega + W[3].omega);
      const carrierRpm = Math.abs(wR * G) * RPM;
      // e1: drivetrain turning fast enough -> fully engaged; e2: launch, slip the clutch so the engine sits near
      // launchRpm (capacity rises steeply with engine speed, like a centrifugal / launch-control clutch)
      if (this._clutchLocked && carrierRpm < e.idleRpm * 1.1) this._clutchLocked = false;
      let eng;
      if (this._clutchLocked) eng = 1;
      else if (this._thrIn > 0.02) eng = carrierRpm > rpm - 150 ? 1 : smoothstep(gb.launchRpm - 1600, gb.launchRpm + 400, rpm);
      else eng = smoothstep(e.idleRpm * 1.05, e.idleRpm * 1.7, carrierRpm);
      cap = gb.clutchTorque * eng;
    } else this._clutchLocked = false;
    this.clutch = cap / gb.clutchTorque;
    if (cap > 0 && Te > 0) Te *= gb.efficiency;            // driveline losses on the driving torque
    let we = this.engineOmega + h * Te / Ie;
    // wheels: free velocities with implicit tyre damping
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      Wh.Ieff = Iw + h * r * Wh.Kf;
      const om = Wh.omega * r;
      const Trr = tp.rollingResistance * SURF_ROLL[Wh.gSurf] * Wh.Fz * r * (om / (Math.abs(om) + 0.3)) + 0.4 * Wh.omega * 0.02;
      Wh.wFree = Wh.omega + h * (-r * Wh.Fx0 - Trr) / Wh.Ieff;
    }
    const W2 = W[2], W3 = W[3];
    let w0 = W[0].wFree, w1 = W[1].wFree, w2 = W2.wFree, w3 = W3.wFree;
    const I0 = W[0].Ieff, I1 = W[1].Ieff, I2 = W2.Ieff, I3 = W3.Ieff;
    const capC = cap * h, hG = 0.5 * G;
    const kC = 1 / (1 / Ie + hG * hG * (1 / I2 + 1 / I3));
    const kD = 1 / (1 / I2 + 1 / I3);
    const df = sp.diff;
    const b0 = W[0].brakeT * h, b1 = W[1].brakeT * h, b2 = W2.brakeT * h, b3 = W3.brakeT * h;
    let lc = 0, ld = 0, l0 = 0, l1 = 0, l2 = 0, l3 = 0;
    for (let it = 0; it < 8; it++) {
      // brakes (static/kinetic friction to the hub)
      if (b0 > 0) { const nl = clamp(l0 - w0 * I0, -b0, b0); w0 += (nl - l0) / I0; l0 = nl; }
      if (b1 > 0) { const nl = clamp(l1 - w1 * I1, -b1, b1); w1 += (nl - l1) / I1; l1 = nl; }
      if (b2 > 0) { const nl = clamp(l2 - w2 * I2, -b2, b2); w2 += (nl - l2) / I2; l2 = nl; }
      if (b3 > 0) { const nl = clamp(l3 - w3 * I3, -b3, b3); w3 += (nl - l3) / I3; l3 = nl; }
      // clutch: engine <-> diff carrier (we = G * (w2 + w3)/2)
      if (capC > 0) {
        const u = we - hG * (w2 + w3);
        const nl = clamp(lc - u * kC, -capC, capC); const d = nl - lc; lc = nl;
        we += d / Ie; w2 -= d * hG / I2; w3 -= d * hG / I3;
      }
      // limited-slip: clutch-pack coupling between the rear wheels, capacity = preload + ramp * input torque
      {
        const Tin = Math.abs(lc / h * G);
        const capD = (df.preload + (Te >= 0 ? df.powerRamp : df.coastRamp) * Tin) * h;
        const u = w2 - w3;
        const nl = clamp(ld - u * kD, -capD, capD); const d = nl - ld; ld = nl;
        w2 += d / I2; w3 -= d / I3;
      }
    }
    if (we < 0) we = 0;
    this.engineOmega = we;
    this.clutchSlip = capC > 0 ? we - hG * (w2 + w3) : 0;
    if (capC > 0 && Math.abs(this.clutchSlip) * RPM < 40 && Math.abs(lc) < capC * 0.98) this._clutchLocked = true;
    const sigX = tp.relaxLong;
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      const wi = i === 0 ? w0 : i === 1 ? w1 : i === 2 ? w2 : w3;
      const dw = wi - Wh.omega;
      Wh.Fx = Wh.Fx0 + Wh.Kf * dw;   // Kf = dFx/domega: body force consistent with the wheel's implicit reaction
      Wh.omega = wi;
      if (Wh.onGround) {
        Wh.defX = (Wh.defX + (Wh.omega * r - Wh.Vx) * h) / Wh.axDen;
        // keep the combined deflection bounded (same clamp as the force evaluation)
        const kx = Wh.defX / sigX / Wh.kP;
        const lim = S_MAX * 1.05;
        if (kx > lim) Wh.defX = lim * Wh.kP * sigX; else if (kx < -lim) Wh.defX = -lim * Wh.kP * sigX;
      } else Wh.defX *= 0.8;
      Wh.spin = (Wh.spin + Wh.omega * h) % (TAU * 64);
    }
  }

  // ------------------------------------------------------------------------------------------------ outputs
  _updateOutputs(h) {
    const m = this._m, v = this.velocity, w = this.angularVelocity, p = this.position, W = this.wheels, r = this.r;
    const vf = v.x * m[6] + v.y * m[7] + v.z * m[8], vl = v.x * m[0] + v.y * m[1] + v.z * m[2];
    this.speed = vf; this.speedKph = vf * 3.6;
    this.rpm = this.engineOmega * RPM;
    this.heading = Math.atan2(m[6], m[8]);
    this.lateralVelocity = vl;
    this.slipAngle = Math.abs(vf) > 1 ? Math.atan2(vl, Math.abs(vf)) : 0;
    this.yawRate = w.x * m[3] + w.y * m[4] + w.z * m[5];
    this.engineLoad = this._thrE;
    // felt (accelerometer) accelerations from the velocity change
    if (h > 0) {
      const ax = (v.x - (this._pvx ?? v.x)) / h, ay = (v.y - (this._pvy ?? v.y)) / h + GRAVITY, az = (v.z - (this._pvz ?? v.z)) / h;
      const lat = (ax * m[0] + ay * m[1] + az * m[2]) / GRAVITY, lon = (ax * m[6] + ay * m[7] + az * m[8]) / GRAVITY;
      const k = Math.min(1, h / 0.06);
      this.latG += (lat - this.latG) * k; this.longG += (lon - this.longG) * k;
    }
    this._pvx = v.x; this._pvy = v.y; this._pvz = v.z;
    // track position
    if (this.track && this.track.project) {
      // exact projection at ~120 Hz, dead reckoning along the local track frame in between
      if (h === 0 || ++this._projK >= 4) {
        this._projK = 0;
        const tr = this.track, pr = tr.project(p.x, p.z, this.s, this._stmp);
        this.s = pr.s; this.n = pr.n;
        if (Number.isFinite(pr.s + pr.n)) { this._goodS = pr.s; this._goodN = pr.n; }
        const c = tr.sample(pr.s, this._ctmp);
        this._tfx = c.tx; this._tfz = c.tz; this._tlx = c.lx; this._tlz = c.lz; this._tk = c.curv || 0;
      } else {
        const vt = v.x * this._tfx + v.z * this._tfz, vn = v.x * this._tlx + v.z * this._tlz;
        this.s += h * vt / Math.max(0.2, 1 - this._tk * this.n);
        this.n += h * vn;
        const L = this.track.length; if (this.s >= L) this.s -= L; else if (this.s < 0) this.s += L;
      }
    }
    // wheels
    let wear = 0;
    for (let i = 0; i < 4; i++) {
      const Wh = W[i];
      const t = Wh.onGround ? Math.min(Wh.travel, Wh.droop + Wh.bumpGap + 0.04) : 0;
      Wh.x = Wh.mx + m[3] * t; Wh.y = Wh.my + m[4] * t; Wh.z = Wh.mz + m[5] * t;
      Wh.compression = t - Wh.droop;
      Wh.load = Wh.onGround ? Wh.Fz : 0;
      Wh.contact.x = Wh.x - Wh.gnx * r; Wh.contact.y = Wh.y - Wh.gny * r; Wh.contact.z = Wh.z - Wh.gnz * r;
      Wh.surface = Wh.gSurf;
      Wh.slipRatio = Wh.onGround ? Wh.kN * Wh.kP : 0;
      Wh.slipAngle = Wh.onGround ? Math.atan(Wh.aN * this.tireModel.tanAlphaPeak(Wh.Fz)) : 0;
      if (Wh.onGround) {
        const vs = Math.hypot(Wh.omega * r - Wh.Vx, Wh.Vy);
        Wh.skid = smoothstep(0.9, 1.7, Wh.sN) * smoothstep(1.0, 5.0, vs) * Math.min(1, Wh.Fz / 1500);
      } else Wh.skid = 0;
      wear += Wh.wear;
    }
    this.tireWear = 1 - wear / 4;
    // flip detection
    const up = m[4];
    if (up < 0.35) this._flipT += h; else this._flipT = 0;
    this.flipped = this._flipT > 0.5;
    this.scraping = this.time - this._scrapeT < 0.06;
    if (!this.scraping) this.scrapeIntensity = 0;
  }
}

const _iv = { x: 0, y: 0, z: 0 };
