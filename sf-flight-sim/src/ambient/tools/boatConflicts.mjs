#!/usr/bin/env node
// Boat schedule deconfliction (offline, re-runnable; also used by the unit test).
//   node src/ambient/tools/boatConflicts.mjs            scan routes.json over one hyper-period
//   node src/ambient/tools/boatConflicts.mjs --optimize  choose route slots, write them to routes.json
//
// All shuttle cycles divide HYPER (boatTraffic.js), so the fleet is periodic: a conflict-free scan
// of one hyper-period proves the schedule conflict-free forever. Hulls are 2-D oriented
// rectangles (+ padding), tested with the separating-axis theorem.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBoatTraffic, HYPER } from '../boatTraffic.js';
import { hash3 } from '../rng.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROUTES = resolve(here, '../data/routes.json');

/** Corners of a boat hull rectangle (pad m around the hull) into out[8]. */
export function hullRect(x, z, hdg, hull, pad, out, o = 0) {
  const h = (hdg * Math.PI) / 180;
  const fx = Math.sin(h);
  const fz = -Math.cos(h);
  const hl = hull.length / 2 + pad;
  const hb = hull.beam / 2 + pad;
  out[o] = x + fx * hl - fz * hb;
  out[o + 1] = z + fz * hl + fx * hb;
  out[o + 2] = x + fx * hl + fz * hb;
  out[o + 3] = z + fz * hl - fx * hb;
  out[o + 4] = x - fx * hl + fz * hb;
  out[o + 5] = z - fz * hl - fx * hb;
  out[o + 6] = x - fx * hl - fz * hb;
  out[o + 7] = z - fz * hl + fx * hb;
  return out;
}

/** true when two rectangles (corner arrays at offsets oa / ob) do not overlap. */
export function separated(a, oa, b, ob) {
  for (let pass = 0; pass < 2; pass++) {
    const P = pass ? b : a;
    const op = pass ? ob : oa;
    for (let i = 0; i < 2; i++) {
      const j = i + 1;
      const nx = P[op + j * 2 + 1] - P[op + i * 2 + 1];
      const nz = P[op + i * 2] - P[op + j * 2];
      let minA = Infinity;
      let maxA = -Infinity;
      let minB = Infinity;
      let maxB = -Infinity;
      for (let k = 0; k < 4; k++) {
        const pa = a[oa + k * 2] * nx + a[oa + k * 2 + 1] * nz;
        const pb = b[ob + k * 2] * nx + b[ob + k * 2 + 1] * nz;
        if (pa < minA) minA = pa;
        if (pa > maxA) maxA = pa;
        if (pb < minB) minB = pb;
        if (pb > maxB) maxB = pb;
      }
      if (maxA < minB || maxB < minA) return true;
    }
  }
  return false;
}

/** Pose tracks of every boat over one hyper-period: { x, z, hdg, vis } Float32Arrays (n steps). */
function tracks(tr, step) {
  const n = Math.round(HYPER / step);
  const o = {};
  return tr.boats.map((b) => {
    const x = new Float32Array(n);
    const z = new Float32Array(n);
    const h = new Float32Array(n);
    const v = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      tr.sample(b, i * step, o, { night: 0 });
      x[i] = o.x;
      z[i] = o.z;
      h[i] = o.hdg;
      v[i] = o.alpha > 0.05 ? 1 : 0;
    }
    return { b, x, z, h, v, n };
  });
}

function pairConflicts(A, shiftA, B, shiftB, step, pad, rects, stopAt = Infinity) {
  const n = A.n;
  let count = 0;
  const reach = (A.b.hull.length + B.b.hull.length) / 2 + 2 * pad;
  for (let i = 0; i < n; i++) {
    const ia = (i + shiftA) % n;
    const ib = (i + shiftB) % n;
    if (!A.v[ia] || !B.v[ib]) continue;
    if (Math.abs(A.x[ia] - B.x[ib]) > reach || Math.abs(A.z[ia] - B.z[ib]) > reach) continue;
    hullRect(A.x[ia], A.z[ia], A.h[ia], A.b.hull, pad, rects, 0);
    hullRect(B.x[ib], B.z[ib], B.h[ib], B.b.hull, pad, rects, 8);
    if (!separated(rects, 0, rects, 8)) {
      count++;
      if (count >= stopAt) return count;
    }
  }
  return count;
}

/**
 * Lists overlap episodes over one hyper-period.
 * @returns {{a:string,b:string,t:number,x:number,z:number}[]}
 */
export function scanConflicts(routes, { seed = 20260927, step = 2, pad = 3 } = {}) {
  const tr = createBoatTraffic(routes, { seed });
  const T = tracks(tr, step);
  const rects = new Float64Array(16);
  const out = [];
  for (let i = 0; i < T.length; i++) {
    for (let j = i + 1; j < T.length; j++) {
      const A = T[i];
      const B = T[j];
      const reach = (A.b.hull.length + B.b.hull.length) / 2 + 2 * pad;
      let inside = false;
      for (let k = 0; k < A.n; k++) {
        let hit = false;
        if (A.v[k] && B.v[k] && Math.abs(A.x[k] - B.x[k]) <= reach && Math.abs(A.z[k] - B.z[k]) <= reach) {
          hullRect(A.x[k], A.z[k], A.h[k], A.b.hull, pad, rects, 0);
          hullRect(B.x[k], B.z[k], B.h[k], B.b.hull, pad, rects, 8);
          hit = !separated(rects, 0, rects, 8);
        }
        if (hit && !inside) out.push({ a: A.b.id, b: B.b.id, t: k * step, x: Math.round(A.x[k]), z: Math.round(A.z[k]) });
        inside = hit;
      }
    }
  }
  return out;
}

/**
 * Greedy slot assignment: routes in priority order (ships, then the longest ferry routes …) each
 * take the first time slot (30 s grid, hash-rotated start) that keeps them clear of every boat
 * already placed. Writes `slot` into routes (in place).
 */
export function optimizeSlots(routes, { seed = 20260927, step = 3, pad = 8, grid = 30 } = {}) {
  for (const r of Object.values(routes.routes)) if (!r.loop && r.kind !== 'anchored') r.slot = 0;
  const tr = createBoatTraffic(routes, { seed });
  const T = tracks(tr, step);
  const n = T[0].n;
  const rects = new Float64Array(16);
  const prio = { ship: 0, ferry: 1, tour: 2, tug: 3 };
  const shuttles = tr.routes.filter((r) => !r.loop && r.kind !== 'anchored');
  shuttles.sort((a, b) => prio[a.kind] - prio[b.kind] || b.track.length - a.track.length || (a.id < b.id ? -1 : 1));
  const placed = T.filter((t) => t.b.route.loop || t.b.kind === 'anchored').map((t) => ({ t, shift: 0 }));
  const report = [];
  for (const r of shuttles) {
    const mine = T.filter((t) => t.b.route === r);
    const slots = Math.max(1, Math.floor(r.period / grid));
    const start = Math.floor(hash3(seed, r.id.length, r.track.length | 0) * slots);
    let best = null;
    for (let k = 0; k < slots; k++) {
      const slot = ((start + k) % slots) * grid;
      // boat offsets are slot + j·P/n; sampling T + offset ⇒ shift the base tracks by `slot`
      const shift = Math.round(slot / step) % n;
      let c = 0;
      for (const m of mine) {
        for (const p of placed) {
          c += pairConflicts(m, shift, p.t, p.shift, step, pad, rects, best ? best.c : Infinity);
          if (best && c >= best.c) break;
        }
        if (best && c >= best.c) break;
      }
      if (!best || c < best.c) best = { slot, shift, c };
      if (c === 0) break;
    }
    routes.routes[r.id].slot = best.slot;
    for (const m of mine) placed.push({ t: m, shift: best.shift });
    report.push(`${r.id}: slot ${best.slot} s (period ${r.period.toFixed(0)} s, ${best.c} conflict samples)`);
  }
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const routes = JSON.parse(readFileSync(ROUTES));
  const t = Date.now();
  if (process.argv.includes('--optimize')) {
    for (const line of optimizeSlots(routes)) console.log(line);
    writeFileSync(ROUTES, JSON.stringify(routes));
    console.log(`slots written to ${ROUTES} (${Date.now() - t} ms)`);
  }
  const c = scanConflicts(routes);
  for (const e of c) console.log(`${e.t}s  ${e.a} × ${e.b}  at ${e.x},${e.z}`);
  console.log(`${c.length} conflicts in one hyper-period (${HYPER} s) — ${Date.now() - t} ms`);
}
