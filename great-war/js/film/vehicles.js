// Vehicles hub: the path-motion helpers shared by every moving prop (pathAt, movable) and the
// vehicle modules — cars and lorries (veh-cars.js), horse-drawn vehicles (veh-horse.js), railways
// (veh-rail.js), armour (veh-armour.js), aircraft and airships (veh-air.js). (Ships: naval.js;
// horses, camels and cavalry: animals.js; shared kit: veh-kit.js.)
import * as THREE from "../vendor/three.module.min.js";
import "./veh-cars.js";
import { horseCarriage } from "./veh-horse.js";
import "./veh-rail.js";
import "./veh-armour.js";
import "./veh-air.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, box, ellipsoid, merge, cached, tube } from "./figures.js";
import { PROPS, M, mesh, place, textTexture } from "./props.js";
import { clamp, lerp, ease, smoothstep, DEG, rng, noise1, catmull } from "./util.js";

// ---------------------------------------------------------------- path motion helper
// p.path: [[x,z],...] or [[x,y,z],...]; p.speed m/s; p.start time. Returns {x,y,z,heading}
export function pathAt(p, t) {
  const pts = p.path;
  if (!pts || pts.length < 2) return null;
  const P = pts.map((q) => (q.length === 2 ? [q[0], p.y ?? 0, q[1]] : q));
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
  const len = cum[cum.length - 1];
  const t0 = p.start ?? 0;
  let d = Math.max(0, (t - t0) * (p.speed ?? 5));
  if (p.loop) d = d % len; else d = Math.min(d, len);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i++;
  const k = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
  const a = P[i - 1], b = P[i];
  return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), z: lerp(a[2], b[2], k), heading: Math.atan2(b[0] - a[0], b[2] - a[2]), moving: d < len };
}
export function movable(obj, p, extra) {
  return (t, ctx) => {
    const q = pathAt(p, t);
    if (q) { obj.position.set(q.x, q.y, q.z); obj.rotation.y = q.heading + (p.headingOffset ?? 0); }
    extra && extra(t, ctx, q);
  };
}

// ---------------------------------------------------------------- carriage: horse-drawn, or a railway carriage
// when rail options are given (rail: true, sign, length, or a railway kind) — see veh-horse.js / railcar.
const RAIL_KINDS = new Set(["passenger", "saloon", "dining", "sleeper", "imperial", "van", "open", "flat", "tank", "armoured", "brake"]);
PROPS.carriage = (p, ctx) => (p.rail || p.sign || p.length || RAIL_KINDS.has(p.kind) ? PROPS.railcar(p, ctx) : horseCarriage(p, ctx));
