// Landing gear + airframe contact with the ground. Zero allocations in `compute`.
//
// Wheels: spring–damper struts (with a stiff bump stop) at config.gear.wheels. Tyres use an
// elastic "contact patch" model: a lateral deflection that relaxes with rolling distance
// (relaxation length) gives realistic cornering forces at speed AND true static friction at rest
// (zero creep), clipped by the friction circle. Longitudinally the same elastic patch carries
// rolling resistance and brakes, so the parking brake holds the aircraft exactly still.
// Hard points (tail, wingtips, engines, nose, belly): stiff contacts with scraping friction;
// they report scraping vs crash (slam speed / penetration / gear-up / water).

const G = 9.80665;

/**
 * @param {object} cfg aircraft config
 * @param {object} world World (groundAt)
 */
export function createGear(cfg, world) {
  const gcfg = cfg.gear;
  const m = cfg.mass;
  const wheels = gcfg.wheels.map((w) => ({
    name: w.name,
    bx: w.x,
    by: w.y,
    bz: w.z,
    k: w.k,
    c: w.c,
    cRebound: w.cRebound,
    steer: !!w.steer,
    brake: !!w.brake,
    staticLoad: w.staticLoad,
    dLat: 0,
    dLon: 0,
    contact: false,
    compression: 0,
    load: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    groundType: 'ground',
  }));
  const kHp = (m * G) / 0.08;
  const cHp = 2 * 0.8 * Math.sqrt(kHp * m * 0.5);
  const points = cfg.hardPoints.map((p) => ({ ...p, contact: false, wasContact: false }));
  const maxComp = gcfg.maxCompression;
  const bumpK = 8;
  const ground = { height: 0, type: 'ground', friction: 0.8 };

  // scratch
  const r = { x: 0, y: 0, z: 0 };

  const result = {
    anyWheel: false,
    mainsContact: false,
    noseContact: false,
    noseLoad: 0,
    anyPoint: false,
    scraping: false,
    crash: null, // reason string
    newWheelContact: false,
    wheelSink: 0, // max sink speed of a wheel at first contact this step
    waterContact: false,
    groundType: null,
  };

  function rotate(q, x, y, z, out) {
    // out = q * (x,y,z) — same formula as THREE.Vector3.applyQuaternion
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * z - qz * y);
    const ty = 2 * (qz * x - qx * z);
    const tz = 2 * (qx * y - qy * x);
    out.x = x + qw * tx + qy * tz - qz * ty;
    out.y = y + qw * ty + qz * tx - qx * tz;
    out.z = z + qw * tz + qx * ty - qy * tx;
    return out;
  }

  function groundReason(type) {
    return type === 'runway' || type === 'taxiway' || type === 'apron' ? 'Crashed on the airfield' : 'Crashed into terrain';
  }

  /**
   * Accumulates contact forces (world) and torques (world, about the CG) into B.fW / B.tW.
   * @param {object} B body: pos, vel (world), quat, wW (world angular velocity), fW, tW
   * @param {object} u inputs: brake 0..1, steerAngle (rad), gearDown (locked), h (s), wantContacts
   */
  function compute(B, u) {
    const h = u.h;
    result.anyWheel = false;
    result.mainsContact = false;
    result.noseContact = false;
    result.noseLoad = 0;
    result.anyPoint = false;
    result.scraping = false;
    result.crash = null;
    result.newWheelContact = false;
    result.wheelSink = 0;
    result.waterContact = false;
    result.groundType = null;
    const pos = B.pos;
    const vel = B.vel;
    const wW = B.wW;
    const q = B.quat;

    // ---- wheels
    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i];
      const was = w.contact;
      w.contact = false;
      w.compression = 0;
      w.load = 0;
      if (!u.gearDown) {
        w.dLat = 0;
        w.dLon = 0;
        continue;
      }
      rotate(q, w.bx, w.by, w.bz, r);
      const px = pos.x + r.x;
      const py = pos.y + r.y;
      const pz = pos.z + r.z;
      w.wx = px;
      w.wy = py;
      w.wz = pz;
      world.groundAt(px, pz, ground);
      const pen = ground.height - py;
      if (!(pen > 0)) {
        w.dLat = 0;
        w.dLon = 0;
        continue;
      }
      if (ground.type === 'water') {
        result.waterContact = true;
        result.groundType = 'water';
        w.contact = true;
        continue;
      }
      // contact point velocity = v + ω × r
      const vcx = vel.x + wW.y * r.z - wW.z * r.y;
      const vcy = vel.y + wW.z * r.x - wW.x * r.z;
      const vcz = vel.z + wW.x * r.y - wW.y * r.x;
      if (!was) {
        result.newWheelContact = true;
        if (-vcy > result.wheelSink) result.wheelSink = -vcy;
      }
      const vComp = -vcy;
      const comp = pen < maxComp ? pen : maxComp;
      let N = w.k * comp + (vComp > 0 ? w.c : w.cRebound) * vComp;
      if (pen > maxComp) N += bumpK * w.k * (pen - maxComp) + w.c * 2 * (vComp > 0 ? vComp : 0);
      if (N < 0) N = 0;
      w.contact = true;
      w.compression = comp;
      w.load = N;
      w.groundType = ground.type;
      result.anyWheel = true;
      result.groundType = ground.type;
      if (w.steer) {
        result.noseContact = true;
        result.noseLoad += N;
      } else result.mainsContact = true;
      if (pen > maxComp + 0.35) result.crash = 'Hard landing';

      // wheel rolling direction (steered), projected on the ground plane
      let fx, fz;
      {
        const sa = w.steer ? u.steerAngle : 0;
        // body forward rotated by the steer angle about body up: (sin s, 0, −cos s)
        rotate(q, Math.sin(sa), 0, -Math.cos(sa), r);
        fx = r.x;
        fz = r.z;
        const len = Math.hypot(fx, fz);
        if (len < 0.2) {
          w.dLat = 0;
          w.dLon = 0;
          B.fW.y += N;
          addTorque(B, w, 0, N, 0);
          continue;
        }
        fx /= len;
        fz /= len;
      }
      const rx = -fz; // right of the wheel
      const rz = fx;
      const vLon = vcx * fx + vcz * fz;
      const vLat = vcx * rx + vcz * rz;
      const absLon = vLon < 0 ? -vLon : vLon;
      const mu = ground.friction ?? 0.8;
      const paved = ground.type === 'runway' || ground.type === 'taxiway' || ground.type === 'apron';
      const sigma = gcfg.relaxation;
      // lateral: elastic patch with relaxation
      const kLat = (gcfg.corneringStiffness * N) / sigma;
      const cLat = (N * Math.sqrt(gcfg.corneringStiffness / (sigma * G)) * 0.7) / (1 + absLon * 0.5);
      w.dLat += vLat * h;
      w.dLat -= w.dLat * Math.min(1, (absLon * h) / sigma);
      let Flat = -kLat * w.dLat - cLat * vLat;
      const latMax = mu * N;
      if (Flat > latMax) {
        Flat = latMax;
        w.dLat = kLat > 0 ? -Flat / kLat : 0;
      } else if (Flat < -latMax) {
        Flat = -latMax;
        w.dLat = kLat > 0 ? -Flat / kLat : 0;
      }
      // longitudinal: rolling resistance + brakes on the same elastic patch
      const rollMu = paved ? gcfg.rollMu : gcfg.rollMu * 4;
      const brk = w.brake ? u.brake : 0;
      const lonMax = (rollMu + brk * Math.min(gcfg.brakeMu, mu * 0.75)) * N;
      const kLon = kLat;
      w.dLon += vLon * h;
      let Flon = -kLon * w.dLon - cLat * vLon;
      if (Flon > lonMax) {
        Flon = lonMax;
        w.dLon = kLon > 0 ? -Flon / kLon : 0;
      } else if (Flon < -lonMax) {
        Flon = -lonMax;
        w.dLon = kLon > 0 ? -Flon / kLon : 0;
      }
      // friction circle
      const tot = Math.hypot(Flat, Flon);
      if (tot > mu * N && tot > 0) {
        const k = (mu * N) / tot;
        Flat *= k;
        Flon *= k;
      }
      const Fx = fx * Flon + rx * Flat;
      const Fz = fz * Flon + rz * Flat;
      B.fW.x += Fx;
      B.fW.y += N;
      B.fW.z += Fz;
      addTorque(B, w, Fx, N, Fz);
    }

    // ---- hard points (airframe)
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      p.wasContact = p.contact;
      p.contact = false;
      rotate(q, p.x, p.y, p.z, r);
      const px = pos.x + r.x;
      const py = pos.y + r.y;
      const pz = pos.z + r.z;
      world.groundAt(px, pz, ground);
      const pen = ground.height - py;
      if (!(pen > 0)) continue;
      p.contact = true;
      result.anyPoint = true;
      if (ground.type === 'water') {
        result.waterContact = true;
        result.groundType = 'water';
        continue;
      }
      result.groundType ??= ground.type;
      const vcx = vel.x + wW.y * r.z - wW.z * r.y;
      const vcy = vel.y + wW.z * r.x - wW.x * r.z;
      const vcz = vel.z + wW.x * r.y - wW.y * r.x;
      const vInto = -vcy;
      const hs = Math.hypot(vcx, vcz);
      if (!p.wasContact && vInto > p.slam) result.crash ??= p.wingtip ? 'Wingtip struck the ground' : groundReason(ground.type);
      if (pen > p.maxPen) result.crash ??= p.wingtip ? 'Wingtip struck the ground' : groundReason(ground.type);
      if (p.belly && !u.gearDown && cfg.retractableGear && hs > 3) result.crash ??= 'Gear-up landing';
      if (p.name === 'prop' && hs > 3 && pen > 0.05) result.crash ??= 'Prop strike';
      result.scraping = true;
      let N = kHp * pen + cHp * (vInto > 0 ? vInto : vInto * 0.3);
      if (N < 0) N = 0;
      const muS = 0.4;
      const fh = hs > 0.05 ? (muS * N) / Math.max(hs, 0.5) : 0;
      const Fx = -vcx * fh;
      const Fz = -vcz * fh;
      B.fW.x += Fx;
      B.fW.y += N;
      B.fW.z += Fz;
      const tx = r.y * Fz - r.z * N;
      const ty = r.z * Fx - r.x * Fz;
      const tz = r.x * N - r.y * Fx;
      B.tW.x += tx;
      B.tW.y += ty;
      B.tW.z += tz;
    }
    return result;
  }

  // torque of a wheel force about the CG (r = wheel position relative to CG, world)
  function addTorque(B, w, Fx, Fy, Fz) {
    const rx = w.wx - B.pos.x;
    const ry = w.wy - B.pos.y;
    const rz = w.wz - B.pos.z;
    B.tW.x += ry * Fz - rz * Fy;
    B.tW.y += rz * Fx - rx * Fz;
    B.tW.z += rx * Fy - ry * Fx;
  }

  function reset() {
    for (const w of wheels) {
      w.dLat = 0;
      w.dLon = 0;
      w.contact = false;
      w.compression = 0;
      w.load = 0;
    }
    for (const p of points) {
      p.contact = false;
      p.wasContact = false;
    }
  }

  return { wheels, points, compute, reset, result };
}
