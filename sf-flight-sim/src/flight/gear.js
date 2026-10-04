// Landing gear + airframe contact with the ground. Zero allocations in `compute`.
//
// Wheels: spring–damper struts (with a stiff bump stop) at config.gear.wheels. Tyres use an
// elastic "contact patch" model: a lateral deflection that relaxes with rolling distance
// (relaxation length) gives realistic cornering forces at speed AND true static friction at rest
// (zero creep), clipped by the friction circle. Longitudinally the same elastic patch carries
// rolling resistance and brakes, so the parking brake holds the aircraft exactly still.
// Hard points (tail, wingtips, engines, nose, belly): stiff contacts with scraping friction;
// they report scraping vs crash (slam speed / penetration / gear-up / water).
//
// Ground queries: world.groundAt(x, z) takes plain numbers, and V8 boxes every non-integer number
// passed to a function it does not inline (a heap allocation per argument). So contact points query
// the ground only when they can reach it (a point more than 0.5 m + its horizontal travel above the
// last ground height it saw is skipped: the ground is never steeper than 45°), and on paved
// surfaces — exactly flat by contract — at whole-metre coordinates, which V8 passes as small
// integers without allocating.

const G = 9.80665;

function isPaved(type) {
  return type === 'runway' || type === 'taxiway' || type === 'apron';
}

/**
 * @param {object} cfg aircraft config
 * @param {object} world World (groundAt)
 */
export function createGear(cfg, world) {
  const gcfg = cfg.gear;
  const m = cfg.mass;
  /** Fields shared by wheels and hard points: world position + cached ground under it. */
  const contactFields = () => ({
    wx: 0,
    wy: 0,
    wz: 0,
    gx: 0, // where the cached ground was sampled
    gz: 0,
    gh: 0, // cached ground height / type / friction
    gType: 'ground',
    gFriction: 0.8,
    gPaved: false,
    gValid: false,
    gAge: 0,
  });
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
    groundType: 'ground',
    ...contactFields(),
  }));
  const kHp = (m * G) / 0.08;
  const cHp = 2 * 0.8 * Math.sqrt(kHp * m * 0.5);
  // every hard point gets the same shape (monomorphic property access in the loop)
  const points = cfg.hardPoints.map((p) => ({
    name: p.name,
    x: p.x,
    y: p.y,
    z: p.z,
    slam: p.slam,
    maxPen: p.maxPen,
    wingtip: !!p.wingtip,
    belly: !!p.belly,
    prop: p.name === 'prop',
    contact: false,
    wasContact: false,
    agl: 1e3, // height above the ground (m)
    ...contactFields(),
  }));
  // the tail hard point's height above the ground feeds the assist's tail-strike protection
  const tailPoint = points.find((p) => p.name === 'tail') ?? null;
  // config values used per substep, as closure constants (configs differ in shape between
  // aircraft: polymorphic loads of numbers from them could box)
  const _brakeMu = gcfg.brakeMu;
  const _corneringStiffness = gcfg.corneringStiffness;
  const _relaxation = gcfg.relaxation;
  const _rollMu = gcfg.rollMu;
  const retractable = !!cfg.retractableGear;
  const maxComp = gcfg.maxCompression;
  const bumpK = 8;
  const ground = { height: 0, type: 'ground', friction: 0.8 };
  // body → world rotation matrix of the current step (rows), and the step length
  const R = { xx: 1, xy: 0, xz: 0, yx: 0, yy: 1, yz: 0, zx: 0, zy: 0, zz: 1, h: 0, fresh: false };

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
    // deepest contact this step (penetration m, world x/z): crash classification
    penMax: 0,
    penX: 0,
    penZ: 0,
  };

  function groundReason(type) {
    return isPaved(type) ? 'Crashed on the airfield' : 'Crashed into terrain';
  }

  /** Ground under contact point c (c.wx/wy/wz set) → c.gh / gType / gFriction (cached, see top). */
  function sampleGround(c) {
    const px = c.wx;
    const pz = c.wz;
    if (c.gValid && c.gAge < 0.5 && !R.fresh) {
      const dx = px - c.gx;
      const dz = pz - c.gz;
      let clear = c.wy - c.gh - 0.5;
      if (clear > 12) clear = 12; // (a cliff steeper than 45° is caught within 12 m)
      if (clear > 0 && dx * dx + dz * dz < clear * clear) {
        c.gAge += R.h;
        return;
      }
    }
    if (c.gPaved) world.groundAt(Math.round(px), Math.round(pz), ground);
    else world.groundAt(px, pz, ground);
    c.gx = px;
    c.gz = pz;
    c.gh = ground.height;
    c.gType = ground.type;
    c.gFriction = ground.friction ?? 0.8;
    c.gPaved = isPaved(ground.type);
    c.gValid = true;
    c.gAge = 0;
  }

  /**
   * Accumulates contact forces (world) and torques (world, about the CG) into B.fW / B.tW.
   * @param {object} B body: pos, vel (world), quat, wW (world angular velocity), fW, tW
   * @param {object} u inputs: brake 0..1, steerAngle (rad), gearDown (locked), h (s), fresh (ignore
   *   the cached ground heights: rising ground just ahead)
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
    result.penMax = 0;
    const pos = B.pos;
    const vel = B.vel;
    const wW = B.wW;
    const fW = B.fW;
    const tW = B.tW;
    const cx = pos.x;
    const cy = pos.y;
    const cz = pos.z;
    const wx = wW.x;
    const wy = wW.y;
    const wz = wW.z;
    // rotation matrix from the quaternion (body → world)
    {
      const q = B.quat;
      const x = q.x;
      const y = q.y;
      const z = q.z;
      const w = q.w;
      R.xx = 1 - 2 * (y * y + z * z);
      R.xy = 2 * (x * y - w * z);
      R.xz = 2 * (x * z + w * y);
      R.yx = 2 * (x * y + w * z);
      R.yy = 1 - 2 * (x * x + z * z);
      R.yz = 2 * (y * z - w * x);
      R.zx = 2 * (x * z - w * y);
      R.zy = 2 * (y * z + w * x);
      R.zz = 1 - 2 * (x * x + y * y);
      R.h = h;
      R.fresh = !!u.fresh;
    }

    // ---- wheels
    for (let i = 0; i < wheels.length; i++) {
      const wh = wheels[i];
      const was = wh.contact;
      wh.contact = false;
      wh.compression = 0;
      wh.load = 0;
      if (!u.gearDown) {
        wh.dLat = 0;
        wh.dLon = 0;
        continue;
      }
      // r = wheel position relative to the CG (world)
      const rx = R.xx * wh.bx + R.xy * wh.by + R.xz * wh.bz;
      const ry = R.yx * wh.bx + R.yy * wh.by + R.yz * wh.bz;
      const rz = R.zx * wh.bx + R.zy * wh.by + R.zz * wh.bz;
      wh.wx = cx + rx;
      wh.wy = cy + ry;
      wh.wz = cz + rz;
      sampleGround(wh);
      const pen = wh.gh - wh.wy;
      if (!(pen > 0)) {
        wh.dLat = 0;
        wh.dLon = 0;
        continue;
      }
      if (wh.gType === 'water') {
        result.waterContact = true;
        result.groundType = 'water';
        wh.contact = true;
        continue;
      }
      if (pen > result.penMax) {
        result.penMax = pen;
        result.penX = wh.wx;
        result.penZ = wh.wz;
      }
      // contact point velocity = v + ω × r
      const vcx = vel.x + wy * rz - wz * ry;
      const vcy = vel.y + wz * rx - wx * rz;
      const vcz = vel.z + wx * ry - wy * rx;
      if (!was) {
        result.newWheelContact = true;
        if (-vcy > result.wheelSink) result.wheelSink = -vcy;
      }
      const vComp = -vcy;
      const comp = pen < maxComp ? pen : maxComp;
      let N = wh.k * comp + (vComp > 0 ? wh.c : wh.cRebound) * vComp;
      if (pen > maxComp) N += bumpK * wh.k * (pen - maxComp) + wh.c * 2 * (vComp > 0 ? vComp : 0);
      if (N < 0) N = 0;
      wh.contact = true;
      wh.compression = comp;
      wh.load = N;
      wh.groundType = wh.gType;
      result.anyWheel = true;
      result.groundType = wh.gType;
      if (wh.steer) {
        result.noseContact = true;
        result.noseLoad += N;
      } else result.mainsContact = true;
      if (pen > maxComp + 0.35) result.crash = 'Hard landing';

      // wheel rolling direction: body forward (0, 0, −1) turned by the steer angle about body up,
      // i.e. body (sin s, 0, −cos s), projected on the ground plane
      const sa = wh.steer ? u.steerAngle : 0;
      const ss = Math.sin(sa);
      const cs = Math.cos(sa);
      let fx = R.xx * ss - R.xz * cs;
      let fz = R.zx * ss - R.zz * cs;
      const len = Math.sqrt(fx * fx + fz * fz);
      let Fx = 0;
      let Fz = 0;
      if (len < 0.2) {
        wh.dLat = 0;
        wh.dLon = 0;
      } else {
        fx /= len;
        fz /= len;
        const ux = -fz; // right of the wheel
        const uz = fx;
        const vLon = vcx * fx + vcz * fz;
        const vLat = vcx * ux + vcz * uz;
        const absLon = vLon < 0 ? -vLon : vLon;
        const mu = wh.gFriction;
        const sigma = _relaxation;
        // lateral: elastic patch with relaxation
        const kLat = (_corneringStiffness * N) / sigma;
        const cLat = (N * Math.sqrt(_corneringStiffness / (sigma * G)) * 0.7) / (1 + absLon * 0.5);
        wh.dLat += vLat * h;
        const relax = (absLon * h) / sigma;
        wh.dLat -= wh.dLat * (relax < 1 ? relax : 1);
        let Flat = -kLat * wh.dLat - cLat * vLat;
        const latMax = mu * N;
        if (Flat > latMax) {
          Flat = latMax;
          wh.dLat = kLat > 0 ? -Flat / kLat : 0;
        } else if (Flat < -latMax) {
          Flat = -latMax;
          wh.dLat = kLat > 0 ? -Flat / kLat : 0;
        }
        // longitudinal: rolling resistance + brakes on the same elastic patch
        const rollMu = wh.gPaved ? _rollMu : _rollMu * 4;
        const brk = wh.brake ? u.brake : 0;
        const bmu = mu * 0.75 < _brakeMu ? mu * 0.75 : _brakeMu;
        const lonMax = (rollMu + brk * bmu) * N;
        const kLon = kLat;
        wh.dLon += vLon * h;
        let Flon = -kLon * wh.dLon - cLat * vLon;
        if (Flon > lonMax) {
          Flon = lonMax;
          wh.dLon = kLon > 0 ? -Flon / kLon : 0;
        } else if (Flon < -lonMax) {
          Flon = -lonMax;
          wh.dLon = kLon > 0 ? -Flon / kLon : 0;
        }
        // friction circle
        const tot = Math.sqrt(Flat * Flat + Flon * Flon);
        if (tot > mu * N && tot > 0) {
          const k = (mu * N) / tot;
          Flat *= k;
          Flon *= k;
        }
        Fx = fx * Flon + ux * Flat;
        Fz = fz * Flon + uz * Flat;
      }
      fW.x += Fx;
      fW.y += N;
      fW.z += Fz;
      // torque of the wheel force about the CG: r × F
      tW.x += ry * Fz - rz * N;
      tW.y += rz * Fx - rx * Fz;
      tW.z += rx * N - ry * Fx;
    }

    // ---- hard points (airframe)
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      p.wasContact = p.contact;
      p.contact = false;
      const rx = R.xx * p.x + R.xy * p.y + R.xz * p.z;
      const ry = R.yx * p.x + R.yy * p.y + R.yz * p.z;
      const rz = R.zx * p.x + R.zy * p.y + R.zz * p.z;
      p.wx = cx + rx;
      p.wy = cy + ry;
      p.wz = cz + rz;
      sampleGround(p);
      const pen = p.gh - p.wy;
      p.agl = -pen;
      if (!(pen > 0)) continue;
      p.contact = true;
      result.anyPoint = true;
      if (p.gType === 'water') {
        result.waterContact = true;
        result.groundType = 'water';
        continue;
      }
      result.groundType ??= p.gType;
      if (pen > result.penMax) {
        result.penMax = pen;
        result.penX = p.wx;
        result.penZ = p.wz;
      }
      const vcx = vel.x + wy * rz - wz * ry;
      const vcy = vel.y + wz * rx - wx * rz;
      const vcz = vel.z + wx * ry - wy * rx;
      const vInto = -vcy;
      const hs = Math.sqrt(vcx * vcx + vcz * vcz);
      if (!p.wasContact && vInto > p.slam) result.crash ??= p.wingtip ? 'Wingtip struck the ground' : groundReason(p.gType);
      if (pen > p.maxPen) result.crash ??= p.wingtip ? 'Wingtip struck the ground' : groundReason(p.gType);
      if (p.belly && !u.gearDown && retractable && hs > 3) result.crash ??= 'Gear-up landing';
      if (p.prop && hs > 3 && pen > 0.05) result.crash ??= 'Prop strike';
      result.scraping = true;
      let N = kHp * pen + cHp * (vInto > 0 ? vInto : vInto * 0.3);
      if (N < 0) N = 0;
      const muS = 0.4;
      const fh = hs > 0.05 ? (muS * N) / (hs > 0.5 ? hs : 0.5) : 0;
      const Fx = -vcx * fh;
      const Fz = -vcz * fh;
      fW.x += Fx;
      fW.y += N;
      fW.z += Fz;
      tW.x += ry * Fz - rz * N;
      tW.y += rz * Fx - rx * Fz;
      tW.z += rx * N - ry * Fx;
    }
    return result;
  }

  /** Contacts idle (airborne, out of reach): nothing touches, the tail is far from the ground. */
  function idle() {
    result.anyWheel = false;
    result.mainsContact = false;
    result.noseContact = false;
    result.noseLoad = 0;
    result.anyPoint = false;
    result.scraping = false;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].contact = false;
      wheels[i].compression = 0;
    }
    for (let i = 0; i < points.length; i++) points[i].agl = 1e3;
  }

  function reset() {
    for (const w of wheels) {
      w.dLat = 0;
      w.dLon = 0;
      w.contact = false;
      w.compression = 0;
      w.load = 0;
      w.gValid = false;
      w.gPaved = false;
    }
    for (const p of points) {
      p.contact = false;
      p.wasContact = false;
      p.agl = 1e3;
      p.gValid = false;
      p.gPaved = false;
    }
  }

  return { wheels, points, tailPoint, compute, idle, reset, result };
}
