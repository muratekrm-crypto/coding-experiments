// Horses, mules, camels and oxen with animated gaits (the sculpted, skinned animals and the gait
// engine live in veh-beasts.js), their riders, and groups: cavalry charges, columns, caravans, herds.
import * as THREE from "../vendor/three.module.min.js";
import { POSES } from "./figures.js";
import { PROPS, M } from "./props.js";
import { rng, clamp, lerp, DEG, noise1 } from "./util.js";
import { pathAt } from "./vehicles.js";
import { Beast, seatOf } from "./veh-beasts.js";
import { travel, applyState, bakedFigure, Trail, stateToWorld, G } from "./veh-kit.js";

// ---------------------------------------------------------------- riding poses (usable by actors)
// Actors ride by attaching to an animal prop: { "attach": { "to": "<horseId>" }, "pose": "ride" }.
Object.assign(POSES, {
  ride: { hipsY: -0.47, hipL: [-52, 0, 24], hipR: [-52, 0, -24], knL: [74, 0, 0], knR: [74, 0, 0], anL: [-14, 0, 0], anR: [-14, 0, 0], spine: [2, 0, 0], shL: [-30, 0, 9], elL: [-64, 16, 0], shR: [-30, 0, -9], elR: [-64, -16, 0], head: [-2, 0, 0] },
  ride_trot: { hipsY: -0.45, hipL: [-50, 0, 24], hipR: [-50, 0, -24], knL: [70, 0, 0], knR: [70, 0, 0], anL: [-14, 0, 0], anR: [-14, 0, 0], spine: [10, 0, 0], chest: [4, 0, 0], shL: [-36, 0, 9], elL: [-58, 16, 0], shR: [-36, 0, -9], elR: [-58, -16, 0], head: [-10, 0, 0] },
  ride_gallop: { hipsY: -0.43, hipL: [-60, 0, 24], hipR: [-60, 0, -24], knL: [88, 0, 0], knR: [88, 0, 0], anL: [-18, 0, 0], anR: [-18, 0, 0], spine: [22, 0, 0], chest: [10, 0, 0], neck: [-6, 0, 0], head: [-20, 0, 0], shL: [-48, 0, 10], elL: [-50, 16, 0], shR: [-48, 0, -10], elR: [-50, -16, 0] },
  ride_charge: { hipsY: -0.42, hipL: [-62, 0, 24], hipR: [-62, 0, -24], knL: [92, 0, 0], knR: [92, 0, 0], anL: [-18, 0, 0], anR: [-18, 0, 0], spine: [26, 0, 0], chest: [14, 0, 0], neck: [-10, 0, 0], head: [-24, 0, 0], shL: [-46, 0, 10], elL: [-52, 16, 0], shR: [-100, 0, -8], elR: [-4, 0, 0] },
  ride_salute: { hipsY: -0.47, hipL: [-52, 0, 24], hipR: [-52, 0, -24], knL: [74, 0, 0], knR: [74, 0, 0], anL: [-14, 0, 0], anR: [-14, 0, 0], shL: [-30, 0, 9], elL: [-64, 16, 0], shR: [-55, 0, -70], elR: [-128, -15, 0], head: [-2, 0, 0] },
  ride_camel: { hipsY: -0.46, hipL: [-78, 0, 26], hipR: [-78, 0, -26], knL: [92, 0, 0], knR: [92, 0, 0], anL: [-6, 0, 0], anR: [-6, 0, 0], spine: [4, 0, 0], shL: [-34, 0, 10], elL: [-58, 16, 0], shR: [-26, 0, -10], elR: [-70, -16, 0], head: [-4, 0, 0] },
});

// Rider looks (Figure specs) for baked riders.
export const RIDERS = {
  british: { coat: "#6f6446", skirt: "tunic", belt: true, hat: "peaked", hatColor: "#6f6446", puttees: "#6a5e42", mustache: "toothbrush", bandolier: true },
  anzac: { coat: "#6f6446", skirt: "tunic", belt: true, hat: "slouch", puttees: "#6a5e42", mustache: "none", bandolier: true },
  german: { coat: "#5f6358", skirt: "tunic", belt: true, hat: "pickelhaube", hatColor: "#6a6e62", tallBoots: true, mustache: "full" },
  uhlan: { coat: "#5f6358", skirt: "tunic", belt: true, hat: "pickelhaube", hatColor: "#4a4c46", tallBoots: true, mustache: "full" },
  cossack: { coat: "#3a3a36", skirt: "greatcoat", belt: true, hat: "papakha", hatColor: "#2a2622", tallBoots: true, beard: "short", mustache: "full" },
  russian: { coat: "#6d6a4c", skirt: "tunic", belt: true, hat: "peaked", hatColor: "#6d6a4c", tallBoots: true, mustache: "full" },
  french: { coat: "#2b3450", trousers: "#8a1e1e", skirt: "tunic", belt: true, hat: "adrian", hatColor: "#6a7078", tallBoots: true, mustache: "full" },
  austrian: { coat: "#3a4a6a", trousers: "#8a1e1e", skirt: "tunic", belt: true, hat: "kepi", hatColor: "#3a4a6a", tallBoots: true, mustache: "full" },
  ottoman: { coat: "#75694a", skirt: "tunic", belt: true, hat: "kalpak", tallBoots: true, mustache: "full" },
  officer: { coat: "#5f6358", skirt: "tunic", belt: true, hat: "peaked", hatColor: "#5f6358", tallBoots: true, mustache: "full", epaulettes: true },
  arab: { coat: "#c8bea8", skirt: "tunic", trousers: "#b8ae98", hat: "keffiyeh", beard: "short", mustache: "full", skin: 0xb08a6c, bandolier: true, cape: "#4a3a2c" },
  bedouin: { coat: "#4a3a2c", skirt: "tunic", trousers: "#3a2e24", hat: "keffiyeh", hatColor: "#c8b8a0", beard: "full", skin: 0xb08a6c, bandolier: true, cape: "#2a221a" },
  peasant: { coat: "#4a3a2a", skirt: "jacket", hat: "flatcap", beard: "short", mustache: "full" },
};
function riderLook(r, weapon) {
  const look = typeof r === "object" ? { ...r } : { ...(RIDERS[r] || RIDERS.british) };
  if (weapon === "sword" || weapon === "sabre") look.right = "sword";
  if (weapon === "rifle") look.right = "rifle";
  return look;
}
function lanceMesh(pennant = 0x8a1e1e) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(G.cyl(0.014, 0.018, 3.2, 6), M("lanceshaft", { color: 0x4a3a28, roughness: 0.6, lineW: 0.5 }));
  shaft.position.y = 1.2; g.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.22, 6), M("lancetip", { color: 0x9a9c9c, roughness: 0.3, metalness: 0.8 }));
  tip.position.y = 2.9; g.add(tip);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), M("lanceflag" + pennant, { color: pennant, roughness: 0.9, side: THREE.DoubleSide }));
  flag.position.set(0, 2.62, 0.17); flag.rotation.y = Math.PI / 2; g.add(flag);
  return g;
}
// Baked rider in the saddle of a Beast (static pose; the body follows the animal's back).
function mountRider(beast, r, o = {}) {
  const pose = o.pose || (beast.kind === "camel" ? "ride_camel" : o.gallop ? (o.weapon === "sword" || o.weapon === "sabre" ? "ride_charge" : "ride_gallop") : "ride");
  const fig = bakedFigure(riderLook(r, o.weapon), pose, o.lod || "mid");
  beast.saddle.add(fig);
  if (o.weapon === "lance") {
    const l = lanceMesh(o.pennant);
    l.position.set(-0.32, 0.9, 0.2);
    l.rotation.x = o.gallop ? 68 * DEG : 8 * DEG;
    beast.saddle.add(l);
  }
  return fig;
}

// ---------------------------------------------------------------- single animals
// Common options for PROPS.horse / mule / camel / ox:
//   at, face | path, speed (m/s), start, accel, round (corner radius), loop, ground (default true), tilt
//   gait: "walk" | "trot" | "canter" | "gallop" (camels: "walk" | "pace" | "gallop"; oxen: "walk");
//         default chosen from speed. coat: "bay" | "darkbay" | "chestnut" | "black" | "grey" | "dun" |
//         "mule" | "camel" | "camelDark" | "ox" | "oxDark" | "buffalo" | hex body colour (color = alias)
//   tack: "riding" | "draught" | "pack" | "camel" | "yoke" | "none"; blanket (saddle cloth colour)
//   rider: true | RIDERS key ("british", "anzac", "german", "uhlan", "cossack", "french", "austrian",
//          "ottoman", "officer", "arab", "bedouin", "peasant") | Figure look → baked rider
//   riderPose (default "ride", "ride_charge"/"ride_gallop" at the gallop, "ride_camel"), weapon ("sword" | "lance" | "rifle")
//   head: "up" | "down" (grazing); phase (stride phase offset); dust (trail of dust); scale
//   inPlace: animate the gait at `speed` without moving (look development)
// Actors can ride instead of baked riders: { attach: { to: id }, pose: "ride" } (seat is [0, 0, 0]).
function animalProp(kind, p, ctx) {
  const tack = p.tack === "none" ? null : p.tack ?? (kind === "camel" ? "camel" : kind === "mule" ? "pack" : kind === "ox" || kind === "buffalo" ? null : "riding");
  const beast = new Beast(kind, { coat: p.coat ?? p.color, tack, blanket: p.blanket, seed: p.phase ?? p.seed ?? 0, head: p.head, scale: p.scale, lod: p.lod === "far" ? 1 : 0 });
  const root = new THREE.Group();
  root.add(beast.object);
  const gallop = p.gait === "gallop" || (p.speed ?? 0) > 8;
  if (p.rider) mountRider(beast, p.rider === true ? (kind === "camel" ? "arab" : "british") : p.rider, { pose: p.riderPose, weapon: p.weapon, gallop });
  const state = travel(p, ctx, { length: 2.0, width: 0.6, round: 3 });
  applyState(root, state(0));
  let trail = null;
  if (p.dust) { trail = new Trail({ n: 30, life: 3, rise: 0.4, spread: 1.6, grow: 1.5, size0: 120, size1: 520, color0: 0x8a7a62, color1: 0xb0a288, opacity: 0.32, seed: 5 + (p.phase ?? 0) }); root.add(trail.points); }
  return {
    object: root, seatParent: beast.saddle, seat: [0, 0, 0], beast, focus: [0, kind === "camel" ? 2.0 : 1.6, 0.4],
    update(t, c) {
      const s = state(t);
      applyState(root, s);
      // inPlace: animate the gait at `speed` without moving (look development)
      if (p.inPlace) beast.update(t, { dist: (p.speed ?? 0) * t, v: p.speed ?? 0, speed: p.speed ?? 0, gait: p.gait });
      else beast.update(t, { dist: s.dist, v: s.v, speed: p.speed ?? 0, gait: p.gait });
      if (trail) trail.update(t, c, (tb) => { const st = state(tb, true); return st.moving ? stateToWorld(st, [0, 0.2, -0.8]) : null; });
    },
  };
}
PROPS.horse = (p, ctx) => animalProp(p.kind || "horse", p, ctx);
PROPS.mule = (p, ctx) => animalProp("mule", p, ctx);
PROPS.camel = (p, ctx) => animalProp("camel", p, ctx);
PROPS.ox = (p, ctx) => animalProp(p.buffalo ? "buffalo" : "ox", p, ctx);

// ---------------------------------------------------------------- groups: cavalry, columns, caravans, herds
function offsetPath(pts, off) {
  if (!off) return pts;
  const P = pts.map((q) => (q.length === 2 ? [q[0], q[1]] : [q[0], q[2]]));
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    // left of travel (local +X) = (dz, -dx) rotated: heading h → left = (cos h, -sin h) with (sin h, cos h) = (dx, dz)
    out.push([P[i][0] + dz * off, P[i][1] - dx * off]);
  }
  return out;
}
// Group of mounted riders or loose animals moving together. Options:
//   n (12), animal ("horse" | "camel" | "mule" | "ox"), rider (RIDERS key / look / array of them, false = riderless herd)
//   formation: "loose" (default; spread × depth box), "line" (abreast, ranks deep), "column" (files wide), "wedge"
//   spread (30), depth (12), spacing ([lateral, longitudinal] metres), files, ranks
//   path, speed, start, accel, round, loop, gait, weapon ("sword" | "lance" | "rifle"), pennant (lance flag colour)
//   coats (array of coat keys), jitter (0..1 random placement noise, default 0.35), dust (true / false), seed
//   lod: "far" (default for n > 4: coarse animals and riders, ~15k triangles per horse and rider) | "mid"
//   (single animals: lod "far" | default detailed)
PROPS.cavalry = (p, ctx) => {
  const g = new THREE.Group();
  const r = rng(p.seed ?? 9);
  const n = p.n ?? 12;
  const kind = p.animal ?? "horse";
  const riders = p.rider === false ? null : Array.isArray(p.rider) ? p.rider : [p.rider ?? (kind === "camel" ? "arab" : "british")];
  const coats = p.coats || (kind === "horse" ? ["bay", "darkbay", "chestnut", "bay", "black", "darkbay", "grey"] : kind === "camel" ? ["camel", "camelDark", "camel"] : kind === "ox" ? ["ox", "oxDark"] : [undefined]);
  const form = p.formation || "loose";
  const [sx, sz] = p.spacing || (form === "column" ? [1.6, 3.4] : form === "line" ? [2.2, 4] : [2.6, 3.6]);
  const jit = p.jitter ?? 0.35;
  const offs = [];
  for (let i = 0; i < n; i++) {
    let ox, oz;
    if (form === "line") { const per = Math.ceil(n / (p.ranks ?? 1)); const row = Math.floor(i / per), col = i % per; ox = (col - (per - 1) / 2) * sx; oz = -row * sz; }
    else if (form === "column") { const files = p.files ?? 2; const row = Math.floor(i / files), col = i % files; ox = (col - (files - 1) / 2) * sx; oz = -row * sz; }
    else if (form === "wedge") { const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), col = i - (row * (row + 1)) / 2; ox = (col - row / 2) * sx; oz = -row * sz; }
    else { ox = (r() - 0.5) * (p.spread ?? 30); oz = (r() - 0.5) * (p.depth ?? 12); }
    ox += (r() - 0.5) * sx * jit; oz += (r() - 0.5) * sz * jit;
    offs.push([ox, oz]);
  }
  const basePath = p.path || [[0, 0], [0, 100]];
  const items = [];
  const gallop = p.gait === "gallop" || (p.speed ?? 0) > 8;
  for (let i = 0; i < n; i++) {
    const [ox, oz] = offs[i];
    const mp = { ...p, path: offsetPath(basePath, ox), speed: (p.speed ?? 5) * (1 + (r() - 0.5) * 0.03), offset: oz, phase: r() * 7, loop: p.loop };
    const tack = p.tack ?? (riders ? (kind === "camel" ? "camel" : "riding") : kind === "mule" ? "pack" : kind === "camel" ? "camel" : null);
    const far = (p.lod ?? (n > 4 ? "far" : "mid")) === "far";
    const beast = new Beast(kind, { coat: coats[i % coats.length], tack: tack === "none" ? null : tack, blanket: p.blanket, seed: i * 3 + 1, head: p.head, lod: far ? 1 : 0 });
    const root = new THREE.Group(); root.add(beast.object);
    if (riders) mountRider(beast, riders[i % riders.length], { weapon: p.weapon, gallop, pose: p.riderPose, pennant: p.pennant, lod: far ? "far" : "mid" });
    const state = travel(mp, ctx, { length: 2, width: 0.6, round: p.round ?? 6 });
    applyState(root, state(0));
    g.add(root);
    items.push({ beast, root, state, mp });
  }
  let trail = null;
  const dusty = p.dust ?? (ctx?.set?.grade === "desert");
  if (dusty) { trail = new Trail({ n: Math.min(160, 30 + n * 5), life: 4.5, rise: 0.8, spread: 3, grow: 1.6, size0: 260, size1: 1300, color0: 0x9a8a6c, color1: 0xc0b294, opacity: 0.3, wind: [0.6, 0, 0.2], seed: 21 }); g.add(trail.points); }
  // the group's reference point (for cameras): the first rider
  const focus = new THREE.Group(); g.add(focus);
  return {
    object: g, focus: [0, 1.8, 0], items,
    update(t, c) {
      for (const it of items) {
        const s = it.state(t);
        applyState(it.root, s);
        it.beast.update(t, { dist: s.dist + it.mp.phase, v: s.v, speed: it.mp.speed, gait: p.gait });
      }
      if (items.length) focus.position.copy(items[0].root.position);
      if (trail) trail.update(t, c, (tb) => {
        const k = Math.floor(Math.abs(Math.sin(tb * 12.9898) * 43758.5453) % items.length);
        const st = items[k].state(tb, true);
        return st.moving ? stateToWorld(st, [0, 0.2, -1.0]) : null;
      });
    },
  };
};
PROPS.caravan = (p, ctx) => PROPS.cavalry({ animal: "camel", formation: "column", files: 1, spacing: [1.4, 4.2], jitter: 0.15, speed: 1.4, ...p }, ctx);
PROPS.herd = (p, ctx) => PROPS.cavalry({ rider: false, jitter: 0.8, ...p }, ctx);

export { pathAt };
