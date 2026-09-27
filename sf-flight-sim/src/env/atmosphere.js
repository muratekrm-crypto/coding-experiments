// Physically based atmosphere (Bruneton/Hillaire style single scattering + multiple-scattering LUT).
//
// CPU side (pure JS, no three.js): builds the small transmittance + multiple-scattering lookup tables
// that the GPU sky shader also uses (uploaded as DataTextures — identical data on both sides), and
// evaluates sky radiance / sun transmittance for the few directions the lights and fog colours need.
//
// Units: meters. Radiance is "per unit top-of-atmosphere sun irradiance" (E_sun = 1); the env system
// multiplies by its display scale. Three wavelengths ≈ 680 / 550 / 440 nm stand in for R, G, B.

export const EARTH = Object.freeze({
  Rg: 6360e3, // ground radius
  Rt: 6460e3, // top of atmosphere
  rayleighScattering: [5.802e-6, 13.558e-6, 33.1e-6],
  rayleighH: 8000,
  // Mie aerosols: Hillaire's Earth values × ~2 — Bay Area marine air is a little hazier than the
  // "clean" default and the horizon should be milky, not navy.
  mieScattering: 7.992e-6,
  mieExtinction: 8.88e-6,
  mieH: 1200,
  mieG: 0.78,
  ozoneAbsorption: [0.65e-6, 1.881e-6, 0.085e-6],
  ozoneCenter: 25000,
  ozoneHalfWidth: 15000,
  groundAlbedo: 0.12, // ocean + city + dry hills
});

export const TRANSMITTANCE_W = 128;
export const TRANSMITTANCE_H = 64;
export const MS_SIZE = 24;

const PI = Math.PI;
const INV_4PI = 1 / (4 * PI);

/** Rayleigh phase function (1/sr). */
export function rayleighPhase(cosTheta) {
  return (3 / (16 * PI)) * (1 + cosTheta * cosTheta);
}

/** Cornette-Shanks Mie phase function (1/sr) — a slightly better-behaved Henyey-Greenstein. */
export function miePhase(cosTheta, g) {
  const g2 = g * g;
  const k = 3 / (8 * PI);
  const num = (1 - g2) * (1 + cosTheta * cosTheta);
  const den = (2 + g2) * Math.pow(Math.max(1 + g2 - 2 * g * cosTheta, 1e-6), 1.5);
  return (k * num) / den;
}

/** Distance from radius r along direction cosine mu to the top-of-atmosphere sphere (r ≤ Rt). */
function distanceToTop(A, r, mu) {
  const disc = (A.Rt - r) * (A.Rt + r) + r * r * mu * mu;
  return Math.max(0, -r * mu + Math.sqrt(Math.max(disc, 0)));
}

/** Distance to the ground along mu, or −1 when the ray misses the planet. */
function distanceToGround(A, r, mu) {
  if (mu >= 0) return -1;
  const disc = r * r * mu * mu - (r - A.Rg) * (r + A.Rg);
  if (disc < 0) return -1;
  return Math.max(0, -r * mu - Math.sqrt(disc));
}

// ---- medium ----------------------------------------------------------------------------

/** Writes scattering (rayleigh rgb, mie) and extinction rgb at altitude h into `m`. */
function medium(A, h, m) {
  const dR = Math.exp(-Math.max(h, 0) / A.rayleighH);
  const dM = Math.exp(-Math.max(h, 0) / A.mieH);
  const dO = Math.max(0, 1 - Math.abs(h - A.ozoneCenter) / A.ozoneHalfWidth);
  m.r0 = A.rayleighScattering[0] * dR;
  m.r1 = A.rayleighScattering[1] * dR;
  m.r2 = A.rayleighScattering[2] * dR;
  m.m = A.mieScattering * dM;
  const me = A.mieExtinction * dM;
  m.e0 = m.r0 + me + A.ozoneAbsorption[0] * dO;
  m.e1 = m.r1 + me + A.ozoneAbsorption[1] * dO;
  m.e2 = m.r2 + me + A.ozoneAbsorption[2] * dO;
  return m;
}

// ---- transmittance LUT (Bruneton's parameterisation) -------------------------------------

/** (r, mu) → LUT uv in [0,1]² (texel-centre aware). Shared with the GLSL version. */
export function transmittanceUV(A, r, mu, out) {
  const H = Math.sqrt(A.Rt * A.Rt - A.Rg * A.Rg);
  const rho = Math.sqrt(Math.max(0, (r - A.Rg) * (r + A.Rg)));
  const d = distanceToTop(A, r, mu);
  const dMin = A.Rt - r;
  const dMax = rho + H;
  const xMu = dMax > dMin ? (d - dMin) / (dMax - dMin) : 0;
  const xR = rho / H;
  out.u = 0.5 / TRANSMITTANCE_W + xMu * (1 - 1 / TRANSMITTANCE_W);
  out.v = 0.5 / TRANSMITTANCE_H + xR * (1 - 1 / TRANSMITTANCE_H);
  return out;
}

function transmittanceRMuFromUV(A, u, v, out) {
  const xMu = (u - 0.5 / TRANSMITTANCE_W) / (1 - 1 / TRANSMITTANCE_W);
  const xR = (v - 0.5 / TRANSMITTANCE_H) / (1 - 1 / TRANSMITTANCE_H);
  const H = Math.sqrt(A.Rt * A.Rt - A.Rg * A.Rg);
  const rho = H * xR;
  const r = Math.sqrt(rho * rho + A.Rg * A.Rg);
  const dMin = A.Rt - r;
  const dMax = rho + H;
  const d = dMin + xMu * (dMax - dMin);
  let mu = d === 0 ? 1 : (H * H - rho * rho - d * d) / (2 * r * d);
  mu = Math.max(-1, Math.min(1, mu));
  out.r = r;
  out.mu = mu;
  return out;
}

/** Numerically integrated transmittance from (r, mu) to the top of the atmosphere. */
export function integrateTransmittance(A, r, mu, steps = 40, out = [0, 0, 0]) {
  const d = distanceToTop(A, r, mu);
  const dt = d / steps;
  let o0 = 0;
  let o1 = 0;
  let o2 = 0;
  const m = {};
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) * dt;
    const ri = Math.sqrt(r * r + 2 * r * mu * t + t * t);
    medium(A, ri - A.Rg, m);
    o0 += m.e0 * dt;
    o1 += m.e1 * dt;
    o2 += m.e2 * dt;
  }
  out[0] = Math.exp(-o0);
  out[1] = Math.exp(-o1);
  out[2] = Math.exp(-o2);
  return out;
}

function bilinear(data, w, h, u, v, out) {
  const x = Math.min(Math.max(u * w - 0.5, 0), w - 1);
  const y = Math.min(Math.max(v * h - 0.5, 0), h - 1);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, w - 1);
  const y1 = Math.min(y0 + 1, h - 1);
  const fx = x - x0;
  const fy = y - y0;
  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;
  for (let c = 0; c < 3; c++) {
    const a = data[i00 + c] + (data[i10 + c] - data[i00 + c]) * fx;
    const b = data[i01 + c] + (data[i11 + c] - data[i01 + c]) * fx;
    out[c] = a + (b - a) * fy;
  }
  return out;
}

/**
 * Creates the CPU atmosphere: LUTs (RGBA Float32Arrays, alpha unused) + evaluation helpers.
 * Building the LUTs costs ~30–60 ms of main-thread time (done once).
 */
export function createAtmosphere(params = EARTH) {
  const A = { ...params };
  const uv = { u: 0, v: 0 };
  const rm = { r: 0, mu: 0 };
  const m = {};
  const tmp = [0, 0, 0];

  // --- transmittance LUT
  const trans = new Float32Array(TRANSMITTANCE_W * TRANSMITTANCE_H * 4);
  {
    const STEPS = 32;
    for (let j = 0; j < TRANSMITTANCE_H; j++) {
      for (let i = 0; i < TRANSMITTANCE_W; i++) {
        transmittanceRMuFromUV(A, (i + 0.5) / TRANSMITTANCE_W, (j + 0.5) / TRANSMITTANCE_H, rm);
        integrateTransmittance(A, rm.r, rm.mu, STEPS, tmp);
        const o = (j * TRANSMITTANCE_W + i) * 4;
        trans[o] = tmp[0];
        trans[o + 1] = tmp[1];
        trans[o + 2] = tmp[2];
        trans[o + 3] = 1;
      }
    }
  }

  const Hh = Math.sqrt(A.Rt * A.Rt - A.Rg * A.Rg);
  const Rg = A.Rg;
  const Rt = A.Rt;
  const TW = TRANSMITTANCE_W;
  const TH = TRANSMITTANCE_H;

  /**
   * Inline transmittance lookup (hot path): r, mu, rho = sqrt(r² − Rg²). Writes into out[0..2].
   * Returns 0 in the planet's shadow.
   */
  function transLookup(r, mu, rho, out) {
    if (mu < 0 && r * r * mu * mu - rho * rho >= 0) {
      out[0] = out[1] = out[2] = 0;
      return;
    }
    const d = Math.max(0, -r * mu + Math.sqrt(Math.max((Rt - r) * (Rt + r) + r * r * mu * mu, 0)));
    const dMin = Rt - r;
    const dMax = rho + Hh;
    const xMu = dMax > dMin ? (d - dMin) / (dMax - dMin) : 0;
    const x = Math.min(Math.max(xMu * (TW - 1), 0), TW - 1);
    const y = Math.min(Math.max((rho / Hh) * (TH - 1), 0), TH - 1);
    const x0 = x | 0;
    const y0 = y | 0;
    const x1 = x0 < TW - 1 ? x0 + 1 : x0;
    const y1 = y0 < TH - 1 ? y0 + 1 : y0;
    const fx = x - x0;
    const fy = y - y0;
    const i00 = (y0 * TW + x0) * 4;
    const i10 = (y0 * TW + x1) * 4;
    const i01 = (y1 * TW + x0) * 4;
    const i11 = (y1 * TW + x1) * 4;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    out[0] = trans[i00] * w00 + trans[i10] * w10 + trans[i01] * w01 + trans[i11] * w11;
    out[1] = trans[i00 + 1] * w00 + trans[i10 + 1] * w10 + trans[i01 + 1] * w01 + trans[i11 + 1] * w11;
    out[2] = trans[i00 + 2] * w00 + trans[i10 + 2] * w10 + trans[i01 + 2] * w01 + trans[i11 + 2] * w11;
  }

  /** Transmittance to the top of the atmosphere from (r, mu) — 0 when the ray hits the ground. */
  function transmittance(r, mu, out = [0, 0, 0]) {
    const rr = Math.min(Math.max(r, Rg), Rt);
    transLookup(rr, mu, Math.sqrt(Math.max(0, (rr - Rg) * (rr + Rg))), out);
    return out;
  }

  // --- multiple scattering LUT (Hillaire 2020, eq. 5–10): Psi_ms(h, mu_s)
  // The medium along each (altitude, direction) ray does not depend on the sun angle, so it is
  // evaluated once and reused for every mu_s column (32× fewer exp() calls).
  const ms = new Float32Array(MS_SIZE * MS_SIZE * 4);
  {
    const SQRT_DIRS = 8;
    const STEPS = 16;
    const acc = new Float64Array(MS_SIZE * 6); // per mu_s column: L rgb, F rgb
    const sR = new Float64Array(STEPS); // sample radius
    const sRho = new Float64Array(STEPS);
    const sUy = new Float64Array(STEPS); // unit up of the sample (y, z components; x unused by the sun)
    const sUz = new Float64Array(STEPS);
    const sW = new Float64Array(STEPS * 3); // T_before * (1 - exp(-e dt)) / e
    const sSc = new Float64Array(STEPS * 3); // scattering
    const Ts = [0, 0, 0];
    for (let j = 0; j < MS_SIZE; j++) {
      const h = Math.max(((j + 0.5) / MS_SIZE) * (Rt - Rg), 1);
      const r = Rg + h;
      acc.fill(0);
      for (let a = 0; a < SQRT_DIRS; a++) {
        for (let b = 0; b < SQRT_DIRS; b++) {
          const theta = (2 * PI * (a + 0.5)) / SQRT_DIRS;
          const phi = Math.acos(1 - (2 * (b + 0.5)) / SQRT_DIRS);
          const vz = Math.sin(theta) * Math.sin(phi);
          const vy = Math.cos(phi);
          const tG = distanceToGround(A, r, vy);
          const tMax = tG >= 0 ? tG : distanceToTop(A, r, vy);
          const dt = tMax / STEPS;
          let T0 = 1;
          let T1 = 1;
          let T2 = 1;
          for (let s = 0; s < STEPS; s++) {
            const t = (s + 0.3) * dt;
            const px = Math.cos(theta) * Math.sin(phi) * t;
            const py = r + vy * t;
            const pz = vz * t;
            const pr = Math.sqrt(px * px + py * py + pz * pz);
            medium(A, pr - Rg, m);
            sR[s] = pr;
            sRho[s] = Math.sqrt(Math.max(0, (pr - Rg) * (pr + Rg)));
            sUy[s] = py / pr;
            sUz[s] = pz / pr;
            const ex0 = Math.exp(-m.e0 * dt);
            const ex1 = Math.exp(-m.e1 * dt);
            const ex2 = Math.exp(-m.e2 * dt);
            sW[s * 3] = (T0 * (1 - ex0)) / m.e0;
            sW[s * 3 + 1] = (T1 * (1 - ex1)) / m.e1;
            sW[s * 3 + 2] = (T2 * (1 - ex2)) / m.e2;
            sSc[s * 3] = m.r0 + m.m;
            sSc[s * 3 + 1] = m.r1 + m.m;
            sSc[s * 3 + 2] = m.r2 + m.m;
            T0 *= ex0;
            T1 *= ex1;
            T2 *= ex2;
          }
          let gr = 0;
          let gRho = 0;
          let gUy = 0;
          let gUz = 0;
          if (tG >= 0) {
            const gx = Math.cos(theta) * Math.sin(phi) * tG;
            const gy = r + vy * tG;
            const gz = vz * tG;
            gr = Math.sqrt(gx * gx + gy * gy + gz * gz);
            gRho = Math.sqrt(Math.max(0, (gr - Rg) * (gr + Rg)));
            gUy = gy / gr;
            gUz = gz / gr;
          }
          for (let i = 0; i < MS_SIZE; i++) {
            const mus = -1 + (2 * (i + 0.5)) / MS_SIZE;
            const sy = mus;
            const sz = Math.sqrt(Math.max(0, 1 - mus * mus));
            let L0 = 0;
            let L1 = 0;
            let L2 = 0;
            let F0 = 0;
            let F1 = 0;
            let F2 = 0;
            for (let s = 0; s < STEPS; s++) {
              transLookup(sR[s], sUy[s] * sy + sUz[s] * sz, sRho[s], Ts);
              const w0 = sW[s * 3] * sSc[s * 3];
              const w1 = sW[s * 3 + 1] * sSc[s * 3 + 1];
              const w2 = sW[s * 3 + 2] * sSc[s * 3 + 2];
              L0 += w0 * INV_4PI * Ts[0];
              L1 += w1 * INV_4PI * Ts[1];
              L2 += w2 * INV_4PI * Ts[2];
              F0 += w0;
              F1 += w1;
              F2 += w2;
            }
            if (tG >= 0) {
              const gmus = gUy * sy + gUz * sz;
              transLookup(gr, gmus, gRho, Ts);
              const k = (Math.max(gmus, 0) * A.groundAlbedo) / PI;
              L0 += T0 * Ts[0] * k;
              L1 += T1 * Ts[1] * k;
              L2 += T2 * Ts[2] * k;
            }
            const o = i * 6;
            acc[o] += L0;
            acc[o + 1] += L1;
            acc[o + 2] += L2;
            acc[o + 3] += F0;
            acc[o + 4] += F1;
            acc[o + 5] += F2;
          }
        }
      }
      const w = ((4 * PI) / (SQRT_DIRS * SQRT_DIRS)) * INV_4PI;
      for (let i = 0; i < MS_SIZE; i++) {
        const o = (j * MS_SIZE + i) * 4;
        const q = i * 6;
        // L_2ndorder / (1 − f_ms) with the isotropic phase applied (eq. 5, 7, 10)
        ms[o] = (acc[q] * w) / (1 - acc[q + 3] * w);
        ms[o + 1] = (acc[q + 1] * w) / (1 - acc[q + 4] * w);
        ms[o + 2] = (acc[q + 2] * w) / (1 - acc[q + 5] * w);
        ms[o + 3] = 1;
      }
    }
  }

  function multiScattering(r, mus, out = [0, 0, 0]) {
    const u = Math.min(Math.max(mus * 0.5 + 0.5, 0), 1);
    const v = Math.min(Math.max((r - A.Rg) / (A.Rt - A.Rg), 0), 1);
    return bilinear(ms, MS_SIZE, MS_SIZE, u, v, out);
  }

  const Tsun = [0, 0, 0];
  const Ms = [0, 0, 0];

  /**
   * Single + multiple scattered sky radiance seen from altitude h (m) in direction v (unit, world
   * frame, y up) with the sun toward s (unit). Returns radiance per unit sun irradiance in `out`
   * and the view transmittance in `outT` (optional). Ground (if hit) is not included.
   */
  function skyRadiance(h, vx, vy, vz, sx, sy, sz, steps = 32, out = [0, 0, 0], outT = null) {
    const r = A.Rg + Math.max(h, 0.5);
    const tG = distanceToGround(A, r, vy);
    const tMax = tG >= 0 ? tG : distanceToTop(A, r, vy);
    const nu = vx * sx + vy * sy + vz * sz;
    const pR = rayleighPhase(nu);
    const pM = miePhase(nu, A.mieG);
    let L0 = 0;
    let L1 = 0;
    let L2 = 0;
    let T0 = 1;
    let T1 = 1;
    let T2 = 1;
    let tPrev = 0;
    for (let i = 0; i < steps; i++) {
      // quadratic sample distribution: dense near the viewer where the air is thick
      const a = (i + 1) / steps;
      const t1 = tMax * a * a;
      const dt = t1 - tPrev;
      const t = tPrev + 0.3 * dt;
      tPrev = t1;
      const px = vx * t;
      const py = r + vy * t;
      const pz = vz * t;
      const pr = Math.sqrt(px * px + py * py + pz * pz);
      const pmus = (px * sx + py * sy + pz * sz) / pr;
      medium(A, pr - A.Rg, m);
      transmittance(pr, pmus, Tsun); // 0 inside the planet's shadow
      multiScattering(pr, pmus, Ms);
      const s0 = Tsun[0] * (m.r0 * pR + m.m * pM) + Ms[0] * (m.r0 + m.m);
      const s1 = Tsun[1] * (m.r1 * pR + m.m * pM) + Ms[1] * (m.r1 + m.m);
      const s2 = Tsun[2] * (m.r2 * pR + m.m * pM) + Ms[2] * (m.r2 + m.m);
      const ex0 = Math.exp(-m.e0 * dt);
      const ex1 = Math.exp(-m.e1 * dt);
      const ex2 = Math.exp(-m.e2 * dt);
      L0 += (T0 * s0 * (1 - ex0)) / m.e0;
      L1 += (T1 * s1 * (1 - ex1)) / m.e1;
      L2 += (T2 * s2 * (1 - ex2)) / m.e2;
      T0 *= ex0;
      T1 *= ex1;
      T2 *= ex2;
    }
    out[0] = L0;
    out[1] = L1;
    out[2] = L2;
    if (outT) {
      outT[0] = T0;
      outT[1] = T1;
      outT[2] = T2;
    }
    return out;
  }

  /** Sun transmittance (rgb) reaching altitude h for a sun with vertical component sy. */
  function sunTransmittance(h, sy, out = [0, 0, 0]) {
    return transmittance(A.Rg + Math.max(h, 0.5), sy, out);
  }

  const L = [0, 0, 0];
  /**
   * Diffuse irradiance on an upward-facing surface at altitude h from the sky dome (sun excluded),
   * per unit sun irradiance. Also returns the zenith radiance in `zenith` when given.
   */
  function skyIrradiance(h, sx, sy, sz, out = [0, 0, 0], rings = 6, segs = 12) {
    out[0] = out[1] = out[2] = 0;
    for (let i = 0; i < rings; i++) {
      // cosine-weighted rings: mu = sqrt((i+0.5)/rings) → equal irradiance weight per ring
      const mu = Math.sqrt((i + 0.5) / rings);
      const st = Math.sqrt(1 - mu * mu);
      for (let j = 0; j < segs; j++) {
        const ph = (2 * PI * (j + 0.5)) / segs;
        skyRadiance(h, st * Math.cos(ph), mu, st * Math.sin(ph), sx, sy, sz, 16, L);
        out[0] += L[0];
        out[1] += L[1];
        out[2] += L[2];
      }
    }
    const w = PI / (rings * segs); // ∫ L cosθ dω with cosine-weighted samples = π · mean(L)
    out[0] *= w;
    out[1] *= w;
    out[2] *= w;
    return out;
  }

  return {
    params: A,
    transmittanceData: trans,
    msData: ms,
    transmittance,
    multiScattering,
    skyRadiance,
    sunTransmittance,
    skyIrradiance,
    rayleighPhase,
    miePhase: (c) => miePhase(c, A.mieG),
  };
}

/**
 * Least-squares fit of the horizon ring radiance L(ψ) ≈ a + b·P_R(ψ) + c·P_M(ψ) per channel
 * (ψ = angle between view and sun). The fog shader evaluates this cheaply for aerial perspective,
 * so distant terrain fades into exactly the sky colour at the horizon.
 * @param samples [{cosTheta, rgb:[r,g,b]}]
 * @returns {{a:number[], b:number[], c:number[]}}
 */
export function fitHorizon(samples, g) {
  // normal equations for 3 unknowns
  const M = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const rhs = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (const s of samples) {
    const f = [1, rayleighPhase(s.cosTheta) * 10, miePhase(s.cosTheta, g)];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) M[i][j] += f[i] * f[j];
      for (let c = 0; c < 3; c++) rhs[i][c] += f[i] * s.rgb[c];
    }
  }
  // tiny ridge so degenerate sample sets stay stable
  for (let i = 0; i < 3; i++) M[i][i] += 1e-9;
  const sol = solve3(M, rhs);
  // phase functions were scaled by 10 for conditioning; undo for the shader
  return {
    a: sol[0],
    b: sol[1].map((v) => v * 10),
    c: sol[2],
  };
}

function solve3(M, R) {
  // Cramer's rule on 3×3 with 3 right-hand columns
  const det = (m) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(M);
  const out = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let c = 0; c < 3; c++) {
    for (let k = 0; k < 3; k++) {
      const Mk = M.map((row, i) => row.map((v, j) => (j === k ? R[i][c] : v)));
      out[k][c] = det(Mk) / d;
    }
  }
  return out;
}
