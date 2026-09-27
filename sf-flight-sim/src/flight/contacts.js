// Ground contact: tricycle spring-damper struts with tyre friction, and hard points (tail, belly,
// wingtips, engines, prop, nose…) that scrape or crash.
//
// Struts: config wheels are the tyre contact points AT REST; the extended strut sits `compression`
// lower. Spring rates come from the static load split (moment balance) so the aircraft rests
// exactly at the configured gearHeight. Normal force N = k·s + c·ṡ (more damping on rebound) plus a
// bump stop past the stroke.
//
// Tyres use a "bristle" model per wheel and direction: a tiny elastic deflection that is clamped to
// the available friction force, i.e. static friction up to the cap and Coulomb sliding beyond it.
// This gives exactly zero creep at rest, while rolling it reduces to rolling resistance + brake force
// (longitudinal, anti-skid limited to μN) and a relaxation-length cornering force (lateral).
import { G0 } from './atmosphere.js';

const PAVED = { runway: true, taxiway: true, apron: true };

/** English crash sentence for water contact at world x. */
export function waterReason(x) {
  return x > -14000 ? 'Ditched in the Bay' : 'Ditched in the Pacific';
}

export function createContacts(cfg) {
  const G = cfg.gear;
  const W = G.wheels;
  const n = W.length;
  const m = cfg.mass;
  const weight = m * G0;

  // static load split: steerable (nose) wheels vs the rest, moment balance about the CG in z
  let noseZ = 0;
  let nNose = 0;
  let mainZ = 0;
  let nMain = 0;
  for (const w of W) {
    if (w.steerable) (noseZ += w.z), nNose++;
    else (mainZ += w.z), nMain++;
  }
  noseZ /= Math.max(nNose, 1);
  mainZ /= Math.max(nMain, 1);
  const noseShare = nNose ? mainZ / (mainZ - noseZ) : 0;

  const bx = new Float64Array(n);
  const by = new Float64Array(n); // extended contact point (body y)
  const bz = new Float64Array(n);
  const k = new Float64Array(n);
  const c = new Float64Array(n);
  const stroke = new Float64Array(n);
  const steer = new Uint8Array(n);
  const brakes = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const w = W[i];
    const load = w.steerable ? (weight * noseShare) / nNose : (weight * (1 - noseShare)) / nMain;
    const s0 = w.compression ?? 0.1;
    bx[i] = w.x;
    by[i] = w.y - s0;
    bz[i] = w.z;
    k[i] = load / s0;
    c[i] = 2 * G.damping * Math.sqrt(k[i] * (load / G0));
    stroke[i] = w.stroke ?? s0 * 2.5;
    steer[i] = w.steerable ? 1 : 0;
    brakes[i] = w.brakes ? 1 : 0;
  }
  const staticComp = W.map((w) => w.compression ?? 0.1);

  // per-wheel state
  const inContact = new Uint8Array(n);
  const comp = new Float64Array(n);
  const dLong = new Float64Array(n);
  const dLat = new Float64Array(n);

  const HP = cfg.hardPoints;
  const hpScrapeK = weight / 0.05;
  const hpScrapeC = 0.4 * Math.sqrt(hpScrapeK * m);

  // reach of every contact point from the CG: contacts are only evaluated below this height
  let reach = 0;
  for (const w of W) reach = Math.max(reach, Math.hypot(w.x, w.y, w.z) + (w.compression ?? 0.1));
  for (const p of HP) reach = Math.max(reach, Math.hypot(p.x, p.y, p.z));

  const gnd = { height: 0.5, type: 'ground', friction: 0.8 };

  // scratch for addForce: the force/offset go through a struct, not 6 double arguments (which
  // V8 would box on every non-inlined call)
  const F = { ox: 0.5, oy: 0.5, oz: 0.5, fx: 0.5, fy: 0.5, fz: 0.5 };

  /** Adds the world force (F.fx, F.fy, F.fz) acting at world offset (F.ox, F.oy, F.oz) from the CG. */
  function addForce(S) {
    const ox = F.ox;
    const oy = F.oy;
    const oz = F.oz;
    const fx = F.fx;
    const fy = F.fy;
    const fz = F.fz;
    S.Fx += fx;
    S.Fy += fy;
    S.Fz += fz;
    const tx = oy * fz - oz * fy;
    const ty = oz * fx - ox * fz;
    const tz = ox * fy - oy * fx;
    const R = S.R;
    S.Mx += R[0] * tx + R[3] * ty + R[6] * tz;
    S.My += R[1] * tx + R[4] * ty + R[7] * tz;
    S.Mz += R[2] * tx + R[5] * ty + R[8] * tz;
  }

  const api = {
    reach: reach + 3,
    count: n,
    comp,
    inContact,
    noseShare,
    staticComp,

    /** onGround: start with every strut at its static compression (resting on the ground). */
    reset(onGround) {
      for (let i = 0; i < n; i++) {
        inContact[i] = onGround ? 1 : 0;
        comp[i] = onGround ? staticComp[i] : 0;
        dLong[i] = 0;
        dLat[i] = 0;
      }
    },

    /** No contact possible (high above ground). */
    clear(S) {
      for (let i = 0; i < n; i++) {
        inContact[i] = 0;
        comp[i] = 0;
        dLong[i] = 0;
        dLat[i] = 0;
      }
      S.wowAny = false;
      S.wowNose = false;
      S.wowMain = false;
      S.scraping = false;
    },

    /**
     * Wheel and hard-point contact forces for one substep. Sets S.wowAny/wowNose/wowMain,
     * S.scraping, S.contactType and calls S.crash(reason) on a crash.
     */
    apply(S, h = S.h) {
      const world = S.world;
      const R = S.R;
      const pos = S.pos;
      const vel = S.vel;
      const wwx = S.wwx;
      const wwy = S.wwy;
      const wwz = S.wwz;
      S.wowAny = false;
      S.wowNose = false;
      S.wowMain = false;
      S.scraping = false;
      S.contactType = null;
      const gearOk = S.gearPos >= 0.999;
      const maxSink = cfg.maxSinkRate ?? 4;

      for (let i = 0; i < n; i++) {
        if (!gearOk) {
          inContact[i] = 0;
          comp[i] = 0;
          continue;
        }
        const ox = R[0] * bx[i] + R[1] * by[i] + R[2] * bz[i];
        const oy = R[3] * bx[i] + R[4] * by[i] + R[5] * bz[i];
        const oz = R[6] * bx[i] + R[7] * by[i] + R[8] * bz[i];
        const px = pos.x + ox;
        const pz = pos.z + oz;
        const g = world ? world.groundAt(px, pz, gnd) : null;
        const gh = g ? g.height : 0;
        const s = gh - (pos.y + oy);
        if (s <= 0) {
          inContact[i] = 0;
          comp[i] = 0;
          dLong[i] = 0;
          dLat[i] = 0;
          continue;
        }
        const type = g ? g.type : 'ground';
        if (type === 'water') return S.crash(waterReason(px));
        const vcx = vel.x + (wwy * oz - wwz * oy);
        const vcy = vel.y + (wwz * ox - wwx * oz);
        const vcz = vel.z + (wwx * oy - wwy * ox);
        if (!inContact[i] && -vcy > maxSink) return S.crash('Hard landing');
        inContact[i] = 1;
        comp[i] = s;
        const sdot = -vcy;
        let N = k[i] * s + (sdot > 0 ? c[i] : 1.6 * c[i]) * sdot;
        if (s > stroke[i]) {
          const over = s - stroke[i];
          N += 20 * k[i] * over + 4 * c[i] * (sdot > 0 ? sdot : 0);
          if (over > 0.35 * stroke[i] && sdot > 1.5) return S.crash('Hard landing');
        }
        if (N <= 0) continue;

        // tyre axes: wheel forward (steered for the nose wheel) flattened onto the ground
        let fbx = 0;
        let fbz = -1;
        if (steer[i]) {
          fbx = Math.sin(S.steerAngle);
          fbz = -Math.cos(S.steerAngle);
        }
        let ex = R[0] * fbx + R[2] * fbz;
        let ez = R[6] * fbx + R[8] * fbz;
        const el = Math.sqrt(ex * ex + ez * ez);
        if (el < 1e-6) continue;
        ex /= el;
        ez /= el;
        const lx = -ez; // lateral axis (to the right of the wheel)
        const lz = ex;
        const vLong = vcx * ex + vcz * ez;
        const vLat = vcx * lx + vcz * lz;
        const vAbs = vLong < 0 ? -vLong : vLong;

        const paved = PAVED[type] === true;
        const mu = paved ? (g?.friction ?? 0.8) : Math.min(g?.friction ?? 0.55, 0.55);
        const rr = paved ? G.rollingResistance : 0.06;
        const bk = paved ? G.breakaway : 0.09;
        const muStat = rr + (bk - rr) * Math.max(0, 1 - vAbs / 0.5);
        const brake = brakes[i] ? S.brakeEff : 0;
        let capL = N * (muStat + brake * Math.min(G.brakeMu, mu));
        if (capL > mu * N) capL = mu * N;

        // longitudinal bristle: static friction up to capL, Coulomb beyond
        const kB = 40 * N;
        const cB = 1.4 * Math.sqrt(kB * (N / G0));
        dLong[i] += vLong * h;
        let Fl = -kB * dLong[i];
        if (Fl > capL || Fl < -capL) {
          Fl = Fl > 0 ? capL : -capL;
          dLong[i] = -Fl / kB;
        }
        Fl -= cB * vLong;
        if (Fl > capL) Fl = capL;
        else if (Fl < -capL) Fl = -capL;

        // lateral bristle with relaxation length (cornering stiffness ≈ cornering·N per rad)
        const kL = (G.cornering * N) / G.relaxation;
        // bristle damping is only needed near standstill; rolling, the relaxation lag damps it
        const cL = 1.4 * Math.sqrt(kL * (N / G0)) * Math.max(0, 1 - vAbs / 5);
        dLat[i] = (dLat[i] + vLat * h) / (1 + (vAbs * h) / G.relaxation);
        let Ft = -kL * dLat[i] - cL * vLat;
        const capT = mu * N;
        const tot = Math.sqrt(Fl * Fl + Ft * Ft);
        if (tot > capT) {
          const f = capT / tot;
          Fl *= f;
          Ft *= f;
          dLat[i] = -Ft / kL;
        }
        F.ox = ox;
        F.oy = oy;
        F.oz = oz;
        F.fx = Fl * ex + Ft * lx;
        F.fy = N;
        F.fz = Fl * ez + Ft * lz;
        addForce(S);
        S.wowAny = true;
        if (steer[i]) S.wowNose = true;
        else S.wowMain = true;
        S.contactType = type;
      }

      // hard points
      for (let j = 0; j < HP.length; j++) {
        const p = HP[j];
        const ox = R[0] * p.x + R[1] * p.y + R[2] * p.z;
        const oy = R[3] * p.x + R[4] * p.y + R[5] * p.z;
        const oz = R[6] * p.x + R[7] * p.y + R[8] * p.z;
        const px = pos.x + ox;
        const pz = pos.z + oz;
        const g = world ? world.groundAt(px, pz, gnd) : null;
        const gh = g ? g.height : 0;
        const d = gh - (pos.y + oy);
        if (d <= 0) continue;
        const type = g ? g.type : 'ground';
        if (type === 'water') return S.crash(waterReason(px));
        const vcx = vel.x + (wwy * oz - wwz * oy);
        const vcy = vel.y + (wwz * ox - wwx * oz);
        const vcz = vel.z + (wwx * oy - wwy * ox);
        const vn = -vcy;
        const vh = Math.sqrt(vcx * vcx + vcz * vcz);
        const kind = p.kind;
        // with the gear not down and locked, any fuselage/engine contact is a belly landing
        if (!gearOk && kind !== 'wingtip' && vh > 3) return S.crash('Gear-up landing');
        if (kind === 'crash') return S.crash(vh < 3 && vn < 1.5 ? 'Tipped over' : p.reason ?? 'Crashed into terrain');
        if (kind === 'belly') {
          if (!gearOk) return S.crash('Gear-up landing');
          if (vn > 3) return S.crash('Hard landing');
        } else if (kind === 'wingtip') {
          if (vh > 15 || vn > 3) return S.crash('Wingtip struck the ground');
        } else if (vn > (p.maxImpact ?? 6) || (p.maxSpeed && vh > p.maxSpeed)) {
          return S.crash(p.reason ?? 'Crashed into terrain');
        }
        // scrape: stiff penalty contact + sliding friction
        let N = hpScrapeK * d + hpScrapeC * vn;
        if (N < 0) N = 0;
        const fr = (0.4 * N) / (vh + 0.3);
        F.ox = ox;
        F.oy = oy;
        F.oz = oz;
        F.fx = -fr * vcx;
        F.fy = N;
        F.fz = -fr * vcz;
        addForce(S);
        S.scraping = true;
        if (!S.contactType) S.contactType = type;
      }
    },
  };
  return api;
}
