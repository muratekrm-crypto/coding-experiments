// Horse- and ox-drawn vehicles: closed carriage (brougham), open landau, hearse, farm carts and
// peasant wagons, ox-carts, handcarts, the army general-service wagon, a field gun with limber and
// six-horse team, and the field kitchen. Teams walk / trot / gallop along the vehicle's path.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial, inkMaterial } from "./ink.js";
import { lathe, cached } from "./figures.js";
import { PROPS, M } from "./props.js";
import { Beast } from "./veh-beasts.js";
import {
  VM, Parts, built, G, sideSlab, planSlab, faceSlab, loft, section, sweep, wheel, labelPlane,
  travel, applyState, stateToWorld, Trail, lamps, bakedFigure, CREW, jitter, DEG, lerp, rng,
} from "./veh-kit.js";
import { moulding } from "./veh-cars.js";

// ---------------------------------------------------------------- team + vehicle motion
// A vehicle whose front hitch is at local z = hitchZ, pulled by `pairs` pairs (or a single animal
// in shafts). Every animal follows the path on its own, ahead of the vehicle by its offset.
function team(p, ctx, o) {
  const kind = o.animal || "draught";
  const g = new THREE.Group();
  const members = [];
  const pairs = o.pairs ?? 1;
  const single = !!o.single;
  const gap = kind === "ox" || kind === "buffalo" ? 2.5 : 2.85;
  const coats = o.coats || (kind === "ox" ? ["ox", "oxDark"] : kind === "buffalo" ? ["buffalo"] : ["bay", "darkbay", "chestnut", "grey", "bay", "black"]);
  const lateral = o.lateral ?? (kind === "ox" || kind === "buffalo" ? 0.6 : 0.62);
  const tack = o.tack ?? (kind === "ox" || kind === "buffalo" ? null : "draught");
  for (let k = 0; k < pairs; k++) {
    for (const side of single ? [0] : [1, -1]) {
      const off = o.hitchZ + (o.first ?? 1.35) + k * gap;
      const beast = new Beast(kind, { coat: o.coat ?? coats[(k * 2 + (side > 0 ? 0 : 1)) % coats.length], tack, seed: k * 5 + (side > 0 ? 1 : 2) + (o.seed ?? 0), head: o.head, blanket: o.blanket, lod: pairs > 1 ? 1 : 0 });
      const root = new THREE.Group(); root.add(beast.object);
      // postilion driver on the near (left) animal of each pair
      if (o.postilions && side > 0) { const d = bakedFigure(o.postilions, "ride", "far"); beast.saddle.add(d); }
      if (o.plumes) {
        const pl = new THREE.Mesh(cached("plume", () => { const g2 = new THREE.SphereGeometry(0.1, 8, 6); g2.scale(0.8, 1.8, 0.8); return g2; }), M("plume", { color: 0x0e0e10, roughness: 0.9, hatch: 1.6 }));
        pl.position.set(0, 0.2, 0.04);
        beast.bones.head.add(pl);
      }
      const mp = { ...p, offset: off, path: p.path ? offsetPath(p.path, side * lateral) : null, at: p.at };
      const state = p.path ? travel(mp, ctx, { length: 2, width: 0.6, round: o.round ?? 4 }) : null;
      if (!p.path) {
        // parked: place relative to the vehicle
        root.position.set(side * lateral, 0, off);
      }
      g.add(root);
      members.push({ beast, root, state, side, off, phase: k * 0.37 + (side > 0 ? 0 : 0.21) });
    }
  }
  return { g, members, parked: !p.path };
}
function offsetPath(pts, off) {
  if (!off) return pts;
  const P = pts.map((q) => (q.length === 2 ? [q[0], q[1]] : [q[0], q[2]]));
  return P.map((pt, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    return [pt[0] + dz * off, pt[1] - dx * off];
  });
}
// Wraps body + wheels + team into a prop with motion. o: { body (Group), wheels: [{g, r}], hitchZ, length, team opts, driver... }
function horseDrawn(p, ctx, o) {
  const outer = new THREE.Group();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(o.body);
  outer.add(root);
  const state = travel(p, ctx, { length: o.length ?? 3, width: o.width ?? 1.4, round: 4 });
  const tm = o.team ? team(p, ctx, { ...o.team, hitchZ: o.hitchZ }) : null;
  if (tm) (tm.parked ? root : outer).add(tm.g);
  // pole / shafts in vehicle space
  if (tm && o.pole !== false) {
    const P = new Parts();
    const len = (o.team.first ?? 1.35) + (o.team.pairs ?? 1) * 2.85 - 1.1;
    if (o.team.single) for (const sx of [1, -1]) P.add(VM.wood(0x4a3424, 6), G.box(0.05, 0.06, len + 0.4), [sx * 0.34, 1.0, o.hitchZ + len / 2 - 0.1], [-4, 0, 0]);
    else P.add(VM.wood(0x4a3424, 6), G.box(0.07, 0.07, len), [0, 0.92, o.hitchZ + len / 2], [-2, 0, 0]);
    P.add(VM.wood(0x4a3424, 6), G.box(1.4, 0.06, 0.08), [0, 0.9, o.hitchZ + 0.05]);
    body.add(built(null, () => P));
  }
  const wheels = o.wheels || [];
  if (o.driver) { const d = bakedFigure(o.driver, o.driverPose || "sit_car"); d.position.set(...o.driverSeat); body.add(d); }
  let trail = null;
  if (o.smoke) { trail = new Trail(o.smoke); outer.add(trail.points); }
  const s0 = state(0);
  applyState(root, s0);
  return {
    object: outer, seatParent: body, focus: o.focus || [0, 1.5, 0], seats: o.seats,
    update(t, c) {
      const s = state(t);
      applyState(root, s);
      for (const w of wheels) w.g.rotation.x = s.dist / w.r;
      body.position.y = s.moving ? Math.abs(Math.sin(s.dist * 2.1)) * 0.012 : 0;
      body.rotation.z = s.moving ? Math.sin(s.dist * 1.3) * 0.006 : 0;
      if (tm) for (const m of tm.members) {
        if (m.state) {
          const ms = m.state(t);
          applyState(m.root, ms);
          m.beast.update(t, { dist: ms.dist + m.phase, v: ms.v, speed: p.speed ?? 0, gait: p.gait });
        } else m.beast.update(t, { dist: 0, v: 0, speed: 0 });
      }
      if (o.update) o.update(t, s, c);
      if (trail) trail.update(t, c, (tb) => stateToWorld(state(tb, true), o.smokeAt));
    },
  };
}

// ---------------------------------------------------------------- closed carriage / landau / hearse
function carriageParts(o) {
  const col = o.color ?? 0x1a1414, paint = VM.gloss(col), black = VM.gloss(0x0e0e0e), trimM = VM.gloss(o.trim ?? 0x3a2a1a);
  const leather = VM.leather(0x141210), brass = VM.brass(), iron = VM.iron(0x1a1a1a), glass = VM.glass();
  const lit = !!o.lit;
  const P = new Parts();
  const style = o.style || "brougham";
  const W = 1.26, hw = W / 2;
  // perch and springs
  P.add(iron, G.box(0.1, 0.08, 2.2), [0, 0.72, 0.05]);
  for (const z of [-0.9, 0.95]) for (const sx of [1, -1]) {
    const spring = cached("ellspring", () => { const g = new THREE.TorusGeometry(0.34, 0.025, 4, 18); g.scale(1, 0.22, 1); return g; });
    P.add(iron, spring, [sx * 0.52, 0.72, z], [0, 90, 0]);
  }
  if (style === "brougham" || style === "hearse") {
    // body: side profile with the brougham's curved lower front; roof; door and window
    const z0 = -1.0, z1 = style === "hearse" ? 1.1 : 0.42, y0 = 0.62, y1 = style === "hearse" ? 2.02 : 1.92;
    const prof = style === "hearse"
      ? [[z0, y0 + 0.1], [z0, y1], [z1, y1], [z1, y0 + 0.1], [z1 - 0.1, y0], [z0 + 0.1, y0]]
      : [[z0 + 0.08, y0], [z0, y0 + 0.2], [z0, y1 - 0.08], [z0 + 0.1, y1], [z1 - 0.05, y1], [z1, y1 - 0.12], [z1, 1.28], [z1 + 0.18, 1.12], [z1 + 0.26, 0.86], [z1 + 0.12, 0.66], [z1 - 0.2, y0]];
    const bodyW = style === "hearse" ? W : W;
    P.add(paint, sideSlab(prof, bodyW - 0.02, { bevel: 0.015 }));
    P.add(black, G.box(bodyW + 0.1, 0.07, z1 - z0 + 0.14, 0.03), [0, y1 + 0.03, (z0 + z1) / 2]);
    // roof rail, mouldings
    for (const sx of [1, -1]) P.add(black, G.box(0.02, 0.03, z1 - z0), [sx * (bodyW / 2 + 0.004), y1 - 0.12, (z0 + z1) / 2]);
    if (style === "brougham") {
      // door with drop window, a painted crest, brass handle; front quarter light
      for (const sx of [1, -1]) {
        const x = sx * (hw + 0.004);
        P.add(black, G.box(0.012, 1.08, 0.012), [x, 1.24, -0.62]);
        P.add(black, G.box(0.012, 1.08, 0.012), [x, 1.24, 0.08]);
        P.add(lit ? glowMaterial(0xffc27a, 1.2) : glass, G.box(0.012, 0.42, 0.5), [x, 1.56, -0.27]);
        P.add(trimM, G.box(0.014, 0.46, 0.54), [sx * (hw - 0.002), 1.56, -0.27]);
        P.add(lit ? glowMaterial(0xffc27a, 1.2) : glass, G.box(0.012, 0.36, 0.22), [x, 1.58, 0.26]);
        P.add(brass, G.box(0.03, 0.02, 0.07, 0.005), [sx * (hw + 0.02), 1.26, -0.52]);
        P.add(M("crest", { color: 0x6a5a2a, roughness: 0.4, metalness: 0.4 }), G.cylX(0.07, 0.012, 16), [sx * (hw + 0.006), 1.02, -0.27]);
        // step
        P.add(iron, G.box(0.22, 0.02, 0.18), [sx * (hw + 0.14), 0.42, -0.28]);
        P.add(iron, G.box(0.02, 0.3, 0.02), [sx * (hw + 0.05), 0.55, -0.28]);
      }
      P.add(lit ? glowMaterial(0xffc27a, 1.2) : glass, G.box(W - 0.3, 0.42, 0.012), [0, 1.56, z1 + 0.004]);
      P.add(lit ? glowMaterial(0xffc27a, 1.0) : glass, G.box(W - 0.3, 0.36, 0.012), [0, 1.56, z0 - 0.004]);
    } else {
      // hearse: glass sides, carved corner posts, coffin inside, plumes on the roof
      for (const sx of [1, -1]) {
        P.add(M("hearseglass", { color: 0x1a2024, roughness: 0.05, metalness: 0.7, rim: 1 }), G.box(0.01, 0.9, 1.9), [sx * (hw + 0.004), 1.4, 0.05]);
        for (const z of [-1.0, -0.36, 0.42, 1.1]) P.add(black, G.box(0.06, 1.12, 0.06, 0.01), [sx * (hw + 0.01), 1.36, z]);
        P.add(M("hearsegilt", { color: 0x5a4a28, roughness: 0.35, metalness: 0.6 }), G.box(0.02, 0.06, 2.1), [sx * (hw + 0.02), 1.88, 0.05]);
      }
      P.add(M("coffin", { color: 0x2a1a12, roughness: 0.3, metalness: 0.1 }), G.box(0.7, 0.5, 1.9, 0.04), [0, 1.18, 0.05]);
      P.add(M("pall", { color: o.pall ?? 0x141414, roughness: 0.9, hatch: 1.2 }), G.box(0.78, 0.08, 1.96, 0.03), [0, 1.44, 0.05]);
      for (const sx of [1, -1]) for (const z of [-0.95, 1.05]) {
        P.add(black, G.cyl(0.03, 0.04, 0.2, 8), [sx * (hw - 0.05), y1 + 0.15, z]);
        const plume = cached("hearseplume", () => { const g = new THREE.SphereGeometry(0.16, 10, 8); g.scale(0.9, 1.9, 0.9); return g; });
        P.add(M("plume", { color: 0x0e0e10, roughness: 0.9, hatch: 1.6 }), plume, [sx * (hw - 0.05), y1 + 0.5, z]);
      }
      P.add(black, G.box(0.5, 0.35, 0.5, 0.05), [0, y1 + 0.2, 0.05]);
    }
    // coachman's box: raised seat on an iron frame over the front wheels; dash board
    const bz = style === "hearse" ? 1.45 : 1.05;
    P.add(iron, G.box(0.9, 0.05, 0.7), [0, 1.12, bz]);
    P.add(black, G.box(1.0, 0.16, 0.55, 0.03), [0, 1.52, bz - 0.02]);
    P.add(M("hammercloth" + (o.cloth ?? 0x2a1a1a), { color: o.cloth ?? 0x2a1a1a, roughness: 0.9, hatch: 1.3 }), G.box(1.02, 0.42, 0.62, 0.02), [0, 1.32, bz]);
    P.add(black, G.box(0.9, 0.5, 0.03), [0, 1.3, bz + 0.62], [-20, 0, 0]);
    for (const sx of [1, -1]) P.add(iron, G.box(0.03, 0.5, 0.03), [sx * 0.42, 1.0, bz + 0.3]);
    // carriage lamps either side of the front
    for (const sx of [1, -1]) {
      P.add(black, G.box(0.13, 0.22, 0.13, 0.01), [sx * (hw + 0.1), 1.72, z1 + 0.05]);
      P.add(brass, G.cyl(0.03, 0.06, 0.08, 8), [sx * (hw + 0.1), 1.87, z1 + 0.05]);
      P.add(iron, G.box(0.1, 0.03, 0.03), [sx * (hw + 0.04), 1.62, z1 + 0.05]);
    }
  } else if (style === "landau") {
    // open landau: boat-shaped lower body, two facing seats, folded hoods fore and aft
    const prof = [[-1.0, 0.7], [-1.05, 1.1], [-0.95, 1.32], [-0.6, 1.28], [0.3, 1.28], [0.62, 1.34], [0.72, 1.12], [0.66, 0.72], [0.4, 0.58], [-0.7, 0.58]];
    P.add(paint, sideSlab(prof, W, { bevel: 0.02 }));
    const seatM = VM.leather(o.leather ?? 0x3a2418);
    P.add(seatM, G.box(W - 0.16, 0.16, 0.5, 0.05), [0, 1.0, -0.6]);
    P.add(seatM, G.box(W - 0.16, 0.16, 0.45, 0.05), [0, 1.0, 0.38]);
    P.add(M("vhoodcloth", { color: 0x121212, roughness: 0.6 }), G.box(W + 0.04, 0.3, 0.36, 0.13), [0, 1.42, -0.96], [-20, 0, 0]);
    P.add(M("vhoodcloth", { color: 0x121212, roughness: 0.6 }), G.box(W + 0.04, 0.26, 0.32, 0.12), [0, 1.4, 0.66], [20, 0, 0]);
    for (const sx of [1, -1]) moulding(P, brass, [[sx * (hw + 0.01), 1.18, -0.95], [sx * (hw + 0.02), 1.22, -0.8], [sx * (hw + 0.02), 1.2, -0.62]], 0.012);
    const bz = 1.05;
    P.add(iron, G.box(0.9, 0.05, 0.7), [0, 1.12, bz]);
    P.add(black, G.box(1.0, 0.16, 0.55, 0.03), [0, 1.52, bz - 0.02]);
    P.add(black, G.box(1.0, 0.4, 0.6, 0.02), [0, 1.32, bz]);
    P.add(black, G.box(0.9, 0.5, 0.03), [0, 1.3, bz + 0.62], [-20, 0, 0]);
  }
  return P;
}
// Horse-drawn carriage. Options:
//   style: "brougham" (closed, default) | "landau" (open) | "hearse" (glass hearse with plumes and coffin)
//   horses: 1 | 2 | 4 | 6 (pairs; default 2, hearse 4); coat (all horses), gait ("walk" | "trot"), color, trim, cloth, pall
//   lit: lamps and windows glowing (night); driver: CREW key / look (default coachman in top hat; false = none)
//   plumes (black plumes on the horses' heads; hearse default); motion: at, face | path, speed, start, accel, round, loop
//   Seats (attach, pose "sit"): inside [0.3, 0.52, -0.3] and [-0.3, 0.52, -0.3] facing forward (brougham);
//   box (coachman) [0, 1.03, 1.05]. Railway carriages: use PROPS.railcar (or pass sign / length / rail).
function horseCarriage(p, ctx) {
  const style = p.style || "brougham";
  const key = "carriage:" + JSON.stringify([style, p.color, p.trim, p.cloth, p.pall, !!p.lit]);
  const g = new THREE.Group();
  g.add(built(key, () => carriageParts(p)));
  const wm = { tyre: VM.iron(0x1a1a1a), rim: VM.gloss(0x141414), spokes: VM.gloss(p.wheelColor ?? 0x1a1414), hub: VM.brass() };
  const wheels = [];
  for (const [x, z, r] of [[0.72, -0.72, 0.58], [-0.72, -0.72, 0.58], [0.66, 1.0, 0.44], [-0.66, 1.0, 0.44]]) {
    const w = wheel({ r, w: 0.07, kind: "wood", spokes: r > 0.5 ? 14 : 12, tyre: "iron", felloe: 0.045, hub: 0.07 }, wm);
    w.position.set(x, r, z); g.add(w); wheels.push({ g: w, r });
  }
  const lit = !!p.lit;
  if (lit && style !== "landau") {
    for (const sx of [1, -1]) {
      const lz = style === "hearse" ? 1.15 : 0.47;
      const glow = new THREE.Mesh(G.box(0.1, 0.16, 0.1), glowMaterial(0xffc070, 5));
      glow.position.set(sx * 0.73, 1.72, lz); glow.layers.set(1); g.add(glow);
    }
    const pl = new THREE.PointLight(0xffb060, 3, 9, 1.6); pl.position.set(0, 1.8, 0.6); g.add(pl);
  }
  const horses = p.horses ?? (style === "hearse" ? 4 : 2);
  const drv = p.driver === false ? null : typeof p.driver === "object" ? p.driver : CREW[p.driver] || CREW.coachman;
  return horseDrawn(p, ctx, {
    body: g, wheels, hitchZ: 1.45, length: 3, width: 1.5,
    team: { pairs: horses === 1 ? 1 : Math.ceil(horses / 2), single: horses === 1, coat: p.coat ?? (style === "hearse" ? "black" : undefined), plumes: p.plumes ?? style === "hearse", head: "up", seed: p.seed ?? 3, first: 1.9 },
    driver: drv, driverSeat: [0, 1.03, style === "hearse" ? 1.43 : 1.03], focus: [0, 1.4, 0],
    seats: { inL: [0.3, 0.52, -0.3], inR: [-0.3, 0.52, -0.3], box: [0, 1.03, 1.05] },
  });
}
PROPS.hearse = (p, ctx) => horseCarriage({ ...p, style: "hearse" }, ctx);
PROPS.landau = (p, ctx) => horseCarriage({ ...p, style: "landau" }, ctx);
export { horseCarriage };

// ---------------------------------------------------------------- carts and wagons
function cartParts(o) {
  const P = new Parts();
  const wood = VM.wood(o.woodColor ?? 0x5a4a36, 4), dark = VM.wood(0x3a2e22, 6), iron = VM.iron(0x222222);
  const kind = o.kind || "farm";
  if (kind === "farm" || kind === "ox") {
    // two-wheeled tip cart: bed and slatted sides
    const L = kind === "ox" ? 2.6 : 2.2, W = kind === "ox" ? 1.3 : 1.35, y0 = kind === "ox" ? 0.95 : 0.9;
    P.add(wood, G.box(W, 0.07, L), [0, y0, -0.2]);
    for (const sx of [1, -1]) {
      for (const y of [0.22, 0.46]) P.add(wood, G.box(0.05, 0.12, L), [sx * W / 2, y0 + y, -0.2]);
      for (let i = 0; i < 5; i++) P.add(dark, G.box(0.06, 0.55, 0.06), [sx * (W / 2 + 0.02), y0 + 0.26, -0.2 - L / 2 + 0.1 + i * (L - 0.2) / 4]);
    }
    P.add(wood, G.box(W, 0.5, 0.05), [0, y0 + 0.28, -0.2 - L / 2]);
    P.add(wood, G.box(W, 0.4, 0.05), [0, y0 + 0.24, -0.2 + L / 2]);
    P.add(iron, G.cylX(0.04, W + 0.4, 8), [0, kind === "ox" ? 0.62 : 0.72, -0.3]);
    if (kind === "ox") {
      // single draught pole to the yoke across the oxen's necks
      P.add(dark, G.box(0.1, 0.1, 3.4), [0, 0.95, 2.2], [-4, 0, 0]);
      P.add(dark, G.box(1.6, 0.12, 0.14, 0.02), [0, 1.2, 3.72]);
      for (const sx of [1, -1]) for (const dz of [-0.12, 0.12]) P.add(dark, G.box(0.04, 0.4, 0.04), [sx * 0.52, 1.02, 3.72 + dz]);
    }
  } else if (kind === "wagon" || kind === "peasant") {
    // four-wheeled ladder-sided peasant wagon (eastern Europe) / box wagon
    const L = 3.2;
    P.add(dark, G.box(0.12, 0.1, L + 0.4), [0, 0.72, 0]);
    P.add(wood, G.box(0.9, 0.06, L), [0, 0.88, 0]);
    for (const sx of [1, -1]) {
      // ladder sides flaring outward
      P.add(dark, G.box(0.06, 0.06, L + 0.2), [sx * 0.62, 1.42, 0], [0, 0, sx * -18]);
      P.add(dark, G.box(0.05, 0.05, L), [sx * 0.46, 0.94, 0]);
      for (let i = 0; i < 11; i++) P.add(dark, G.box(0.03, 0.56, 0.03), [sx * 0.54, 1.18, -L / 2 + 0.1 + i * (L - 0.2) / 10], [0, 0, sx * -18]);
    }
    P.add(dark, G.box(0.07, 0.07, 2.6), [0, 0.8, L / 2 + 1.3], [-3, 0, 0]);
  } else if (kind === "gs") {
    // British GS wagon: deep box body, canvas tilt, brake
    const L = 3.3, W = 1.5;
    P.add(dark, G.box(0.14, 0.12, L + 0.3), [0, 0.86, 0]);
    P.add(wood, G.box(W, 0.07, L), [0, 1.1, 0]);
    for (const sx of [1, -1]) P.add(wood, G.box(0.05, 0.62, L), [sx * W / 2, 1.42, 0]);
    P.add(wood, G.box(W, 0.62, 0.05), [0, 1.42, -L / 2]);
    P.add(wood, G.box(W, 0.62, 0.05), [0, 1.42, L / 2]);
    for (const sx of [1, -1]) for (let i = 0; i < 6; i++) P.add(iron, G.box(0.02, 0.64, 0.05), [sx * (W / 2 + 0.03), 1.42, -L / 2 + 0.2 + i * (L - 0.4) / 5]);
    if (o.tilt !== false) {
      const rings = [];
      for (let i = 0; i <= 6; i++) {
        const z = lerp(-L / 2, L / 2, i / 6), ring = [[-(W / 2 + 0.01), 1.7, z]];
        for (let k = 0; k <= 14; k++) { const a = Math.PI * (1 - k / 14); ring.push([Math.cos(a) * (W / 2 + 0.01), 2.05 + Math.sin(a) * 0.45 - (i % 2 ? 0.03 : 0) * Math.sin(a), z]); }
        ring.push([W / 2 + 0.01, 1.7, z]);
        rings.push(ring);
      }
      P.add(M("gstilt" + (o.tiltColor ?? 0x6e6a54), { color: o.tiltColor ?? 0x6e6a54, roughness: 0.95, hatch: 1.3, rim: 0.4, side: THREE.DoubleSide }), loft(rings, { closed: false, flip: true }));
    }
    P.add(dark, G.box(0.09, 0.09, 2.9), [0, 0.95, L / 2 + 1.4], [-2, 0, 0]);
    P.add(dark, G.box(1.0, 0.06, 0.3), [0, 1.62, L / 2 - 0.1]);
  } else if (kind === "hand") {
    // handcart: two wheels, a shallow tray, two handles
    P.add(wood, G.box(1.0, 0.05, 1.4), [0, 0.62, 0]);
    for (const sx of [1, -1]) { P.add(wood, G.box(0.04, 0.22, 1.4), [sx * 0.5, 0.74, 0]); P.add(dark, G.box(0.05, 0.05, 1.2), [sx * 0.42, 0.72, 1.2], [-12, 0, 0]); }
    P.add(dark, G.box(0.9, 0.04, 0.04), [0, 0.86, 1.78]);
    P.add(iron, G.cylX(0.025, 1.2, 8), [0, 0.45, -0.1]);
  }
  return P;
}
// Loads piled on carts: "furniture" | "hay" | "bundles" | "sacks" | "crates" | "shells" | "wounded" | "barrels"
function loadParts(kind, load, seed = 1) {
  const P = new Parts();
  const r = rng(seed);
  const y0 = kind === "hand" ? 0.66 : kind === "gs" ? 1.14 : kind === "wagon" || kind === "peasant" ? 0.92 : 0.95;
  const L = kind === "hand" ? 1.2 : kind === "gs" ? 3.0 : kind === "wagon" || kind === "peasant" ? 2.9 : 2.0;
  const W = kind === "hand" ? 0.85 : 1.1;
  const z0 = kind === "farm" ? -0.2 : 0;
  const cloth = [0x5a4a3a, 0x6a5a48, 0x3a3a44, 0x7a6a50, 0x4a3a3a, 0x8a7e66];
  if (load === "hay") {
    const g = new THREE.SphereGeometry(1, 14, 10); g.scale(W * 0.62, 0.7, L * 0.55);
    P.add(M("hay", { color: 0x9a8a5a, roughness: 1, hatch: 1.6, pattern: "hair", lineW: 0.6 }), g, [0, y0 + 0.45, z0]);
  } else if (load === "furniture") {
    const wood = VM.wood(0x4a3424, 3);
    P.add(wood, G.box(0.9, 0.9, 0.45, 0.02), [0.05, y0 + 0.45, z0 - L * 0.3]);
    P.add(wood, G.box(0.46, 0.8, 0.46, 0.02), [-0.25, y0 + 0.4, z0 + 0.1], [0, 20, 0]);
    P.add(VM.fabric(0x5a3a30), G.box(0.95, 0.35, 0.7, 0.12), [0.1, y0 + 1.07, z0 - L * 0.25]);
    P.add(wood, G.box(0.5, 0.06, 0.5), [0.25, y0 + 0.52, z0 + L * 0.3]);
    for (const [x, z] of [[0.05, 0.1], [0.45, 0.1], [0.05, 0.5], [0.45, 0.5]]) P.add(wood, G.box(0.04, 0.5, 0.04), [x, y0 + 0.26, z0 + L * 0.3 + z - 0.3]);
    P.add(VM.fabric(0x7a6a58), G.box(0.8, 0.3, 0.6, 0.1), [-0.2, y0 + 0.95, z0 + 0.2]);
    P.add(M("clockcase", { color: 0x3a2418, roughness: 0.4 }), G.box(0.35, 1.2, 0.25, 0.02), [0.3, y0 + 0.7, z0 + 0.05], [8, 0, -12]);
  } else if (load === "bundles" || load === "sacks") {
    for (let i = 0; i < (load === "sacks" ? 10 : 12); i++) {
      const g = new THREE.SphereGeometry(1, 9, 7); g.scale(0.28 + r() * 0.1, 0.22 + r() * 0.08, 0.34 + r() * 0.1);
      P.add(load === "sacks" ? M("sack", { color: 0x8a7a5a, roughness: 1, hatch: 1.3 }) : VM.fabric(cloth[i % cloth.length]), g, [(r() - 0.5) * W * 0.8, y0 + 0.2 + (i > 6 ? 0.35 : 0) + r() * 0.1, z0 + (r() - 0.5) * L * 0.85]);
    }
  } else if (load === "crates" || load === "shells") {
    for (let i = 0; i < 8; i++) P.add(VM.wood(0x6a5634, 4), G.box(0.55, 0.36, 0.45, 0.01), [((i % 2) - 0.5) * 0.58, y0 + 0.2 + Math.floor(i / 4) * 0.37, z0 + ((Math.floor(i / 2) % 2) - 0.5) * 0.9]);
  } else if (load === "barrels") {
    for (let i = 0; i < 4; i++) P.add(VM.wood(0x5a4028, 8), lathe([[0.2, 0], [0.25, 0.3], [0.2, 0.62]], 12), [((i % 2) - 0.5) * 0.55, y0, z0 + (Math.floor(i / 2) - 0.5) * 0.8]);
  } else if (load === "wounded") {
    for (let i = 0; i < 3; i++) P.add(M("blanket", { color: 0x5a5448, roughness: 1, hatch: 1.4 }), G.box(0.5, 0.22, 1.7, 0.1), [(i - 1) * 0.36, y0 + 0.14, z0]);
  }
  return P;
}
// Carts and wagons. Options:
//   kind: "farm" (two-wheeled, one horse in shafts) | "peasant" / "wagon" (four-wheeled ladder wagon, 1–2 horses)
//         | "ox" (two-wheeled ox-cart, pair of oxen) | "gs" (army general-service wagon, 2–4 horses, tilt) | "hand" (handcart)
//   load: "furniture" | "hay" | "bundles" | "sacks" | "crates" | "shells" | "wounded" | "barrels"
//   horses (count), animal ("draught" | "horse" | "mule" | "ox" | "buffalo"), coat, gait, tilt, tiltColor, woodColor
//   driver: CREW key / look / false (default peasant; handcart: pusher on foot), wheel ("solid" for ox-cart disc wheels)
//   riders: array of looks/CREW keys baked sitting on the load; motion options as PROPS.car (path, speed, …)
PROPS.cart = (p, ctx) => {
  const kind = p.kind || "farm";
  const g = new THREE.Group();
  g.add(built("cart:" + JSON.stringify([kind, p.woodColor, p.tilt, p.tiltColor]), () => cartParts(p)));
  if (p.load) g.add(built("cartload:" + kind + p.load + (p.seed ?? 1), () => loadParts(kind, p.load, p.seed ?? 1)));
  const wm = { tyre: VM.iron(0x1c1c1c), rim: VM.wood(0x3a2e22, 6), spokes: VM.wood(0x4a3a2a, 6), hub: VM.wood(0x3a2e22, 6) };
  const wheels = [];
  const wlist = kind === "hand" ? [[0.62, -0.1, 0.45]] : kind === "farm" ? [[0.82, -0.3, 0.72]] : kind === "ox" ? [[0.78, -0.3, 0.62]] : kind === "gs" ? [[0.86, -1.2, 0.72], [0.8, 1.2, 0.6]] : [[0.66, -1.1, 0.5], [0.62, 1.1, 0.42]];
  for (const [x, z, r] of wlist) for (const sx of [1, -1]) {
    const solid = p.wheel === "solid" || (kind === "ox" && p.wheel !== "spoked");
    const w = wheel({ r, w: 0.08, kind: solid ? "disc" : "cart", spokes: r > 0.6 ? 12 : 10, tyre: "iron", felloe: 0.07, hub: 0.11 }, wm);
    w.position.set(sx * x, r, z); g.add(w); wheels.push({ g: w, r });
  }
  const riders = [];
  for (const [i, rl] of (p.riders || []).entries()) {
    const f = bakedFigure(typeof rl === "object" ? rl : CREW[rl] || CREW.peasant, "sit", "far");
    f.position.set(((i % 2) - 0.5) * 0.5, (kind === "gs" ? 1.14 : 0.95) + (p.load ? 0.35 : 0) - 0.45, -0.4 - Math.floor(i / 2) * 0.7);
    f.rotation.y = (i % 2 ? -1 : 1) * 0.4 + Math.PI * (i % 3 === 2 ? 1 : 0);
    g.add(f); riders.push(f);
  }
  const animal = p.animal ?? (kind === "ox" ? "ox" : "draught");
  const horses = p.horses ?? (kind === "farm" ? 1 : kind === "gs" ? 4 : kind === "ox" ? 2 : kind === "hand" ? 0 : 2);
  const hitchZ = kind === "farm" ? 1.1 : kind === "ox" ? 1.6 : kind === "gs" ? 2.2 : kind === "hand" ? 1.8 : 2.0;
  const drvLook = p.driver === false ? null : typeof p.driver === "object" ? p.driver : CREW[p.driver] || CREW.peasant;
  let driver = null, driverSeat = null, driverPose = "sit";
  if (drvLook) {
    if (kind === "hand") { driver = drvLook; driverSeat = [0, 0, 2.1]; driverPose = "stand"; }
    else if (kind === "ox") { driver = drvLook; driverSeat = [0.9, 0, 3.4]; driverPose = "stand"; }
    else { driver = drvLook; driverSeat = [kind === "farm" ? 0.3 : 0, (kind === "gs" ? 1.14 : 0.92) - 0.4, kind === "gs" ? 1.3 : kind === "farm" ? 0.7 : 1.1]; }
  }
  const out = horseDrawn(p, ctx, {
    body: g, wheels, hitchZ, length: kind === "hand" ? 1.6 : 3, width: 1.5,
    team: horses ? { pairs: horses === 1 ? 1 : Math.ceil(horses / 2), single: horses === 1 || kind === "farm", animal, coat: p.coat, head: animal === "ox" ? "down" : undefined, tack: animal === "ox" || animal === "buffalo" ? null : "draught", seed: p.seed ?? 5, first: animal === "ox" || animal === "buffalo" ? 1.2 : 1.35, lateral: animal === "ox" || animal === "buffalo" ? 0.52 : 0.62 } : null,
    pole: kind !== "ox" && kind !== "hand", driver, driverSeat, driverPose, focus: [0, 1.2, 0],
  });
  // a pusher walks with the handcart: animate the baked figure's bob (it is static; keep it simple)
  return out;
};
PROPS.wagon = (p, ctx) => PROPS.cart({ kind: "gs", ...p }, ctx);
PROPS.oxcart = (p, ctx) => PROPS.cart({ kind: "ox", ...p }, ctx);
// (a pushed handcart is PROPS.cart with kind "hand"; PROPS.handcart is the urban street-dressing cart)

// ---------------------------------------------------------------- field gun, limber and team
function gunParts(o) {
  const P = new Parts();
  const col = o.color ?? 0x4a4c40;
  const paint = VM.paint(col, { grime: 0.5 }), iron = VM.iron(0x222222), steel = VM.steel(0x3a3c38);
  // gun (towed: trail toward the limber at +z, muzzle to -z). Origin at the gun's axle.
  P.add(iron, G.cylX(0.05, 1.7, 10), [0, 0, 0]);
  const shield = [[-0.75, -0.25], [0.75, -0.25], [0.75, 0.75], [0.55, 0.95], [-0.55, 0.95], [-0.75, 0.75]];
  P.add(paint, faceSlab(shield, 0.02, { holes: [[[-0.1, 0.28], [0.1, 0.28], [0.1, 0.46], [-0.1, 0.46]]] }), [0, 0.35, -0.18], [8, 0, 0]);
  P.add(paint, G.box(0.1, 0.3, 0.02), [0, 0.02, -0.18]);
  // cradle, recoil buffer, barrel
  P.add(paint, G.box(0.26, 0.2, 1.6, 0.03), [0, 0.36, -0.35]);
  P.add(steel, G.cylZ(0.075, 2.3, 16, 0.06), [0, 0.52, -0.8]);
  P.add(steel, G.cylZ(0.095, 0.45, 16), [0, 0.52, 0.28]);
  P.add(steel, G.cylZ(0.085, 0.14, 12), [0, 0.52, -1.96]);
  // box trail down to the limber hook
  P.add(paint, G.box(0.28, 0.2, 2.3, 0.03), [0, 0.35 - 0.02, 1.2], [-8, 0, 0]);
  P.add(iron, G.torus(0.06, 0.015, 4, 12), [0, 0.18, 2.35], [90, 0, 0]);
  // limber: ammunition chest on its own axle, pole forward
  const lz = 3.3;
  P.add(iron, G.cylX(0.05, 1.7, 10), [0, 0, lz]);
  P.add(paint, G.box(1.3, 0.7, 0.8, 0.02), [0, 0.5, lz]);
  P.add(paint, G.box(1.34, 0.05, 0.84), [0, 0.87, lz]);
  P.add(VM.leather(0x3a2a1c), G.box(1.2, 0.08, 0.35, 0.03), [0, 0.93, lz - 0.1]);
  for (const sx of [1, -1]) P.add(iron, G.box(0.03, 0.5, 0.2), [sx * 0.66, 0.5, lz]);
  P.add(VM.wood(0x4a3424, 6), G.box(0.08, 0.08, 3.0), [0, 0.2, lz + 1.9], [-2, 0, 0]);
  P.add(VM.wood(0x4a3424, 6), G.box(1.3, 0.06, 0.08), [0, 0.2, lz + 0.55]);
  return P;
}
// Field gun (18-pounder / 75 mm) hooked to its limber, drawn by a six-horse team with three drivers
// riding the near-side horses. Options: color, gait ("walk" | "trot" | "gallop"), pairs (3), coat,
//   crew (CREW key / look for drivers and two gunners on the limber, default "british"), gunners (true)
//   and the motion options of PROPS.car. (A gun in action: PROPS.gun in front.js.)
PROPS.limber = (p, ctx) => {
  const g = new THREE.Group();
  const R = 0.71;
  const body = new THREE.Group();
  body.position.y = R;
  body.add(built("gunlimber:" + (p.color ?? ""), () => gunParts(p)));
  g.add(body);
  const wm = { tyre: VM.iron(0x1c1c1c), rim: VM.wood(0x3a3024, 6), spokes: VM.wood(0x4a3e2e, 6), hub: VM.iron(0x2a2a2a) };
  const wheels = [];
  for (const z of [0, 3.3]) for (const sx of [1, -1]) {
    const w = wheel({ r: R, w: 0.08, kind: "cart", spokes: 12, tyre: "iron", felloe: 0.06, hub: 0.1 }, wm);
    w.position.set(sx * 0.78, R, z); g.add(w); wheels.push({ g: w, r: R });
  }
  const crew = typeof p.crew === "object" ? p.crew : CREW[p.crew] || CREW.british;
  if (p.gunners !== false) for (const sx of [1, -1]) { const f = bakedFigure(crew, "sit", "far"); f.position.set(sx * 0.32, R + 0.95 - 0.47, 3.2); g.add(f); }
  return horseDrawn(p, ctx, {
    body: g, wheels, hitchZ: 3.3 + 0.55, length: 5, width: 1.6,
    team: { pairs: p.pairs ?? 3, coat: p.coat, tack: "draught", postilions: crew, seed: p.seed ?? 7, first: 1.35 },
    pole: false, focus: [0, 1.4, 3],
  });
};

// ---------------------------------------------------------------- field kitchen (Feldküche, "goulash cannon")
function kitchenParts(o) {
  const P = new Parts();
  const col = o.color ?? 0x55584a;
  const paint = VM.paint(col, { grime: 0.6 }), iron = VM.iron(0x1e1e1e), steel = VM.steel(0x4a4c48), wood = VM.wood(0x4a3a2a, 5);
  // kitchen car (rear): boiler kettle with lid, firebox, chimney; origin at its axle
  P.add(iron, G.cylX(0.05, 1.7, 10), [0, 0, 0]);
  P.add(paint, G.box(1.2, 0.2, 1.9), [0, 0.28, 0.1]);
  P.add(steel, G.cyl(0.42, 0.42, 0.72, 20), [0, 0.74, -0.25]);
  P.add(steel, G.cyl(0.46, 0.46, 0.06, 20), [0, 1.12, -0.25]);
  P.add(steel, G.dome(0.4, 16), [0, 1.14, -0.25]);
  P.add(iron, G.box(0.08, 0.06, 0.3), [0, 1.56, -0.25]);
  P.add(steel, G.cyl(0.26, 0.28, 0.5, 16), [0, 0.64, 0.55]);
  P.add(steel, G.cyl(0.07, 0.07, 1.4, 10), [0.2, 1.5, 0.55]);
  P.add(steel, G.cyl(0.1, 0.07, 0.12, 10), [0.2, 2.24, 0.55]);
  P.add(iron, G.box(0.36, 0.26, 0.05), [0, 0.5, -0.72]);
  P.add(wood, G.box(0.9, 0.3, 0.4), [0, 0.52, 0.95]);
  P.add(iron, G.box(0.08, 0.08, 1.2), [0, 0.2, 1.6]);
  // front limber: box on its axle with seat
  const lz = 2.5;
  P.add(iron, G.cylX(0.05, 1.7, 10), [0, 0, lz]);
  P.add(paint, G.box(1.2, 0.6, 0.9, 0.02), [0, 0.42, lz]);
  P.add(VM.leather(0x3a2a1c), G.box(1.1, 0.08, 0.35, 0.03), [0, 0.76, lz - 0.1]);
  P.add(VM.wood(0x4a3424, 6), G.box(0.08, 0.08, 2.8), [0, 0.2, lz + 1.8], [-2, 0, 0]);
  return P;
}
// Horse-drawn field kitchen: kettle with lid, chimney (smoke), limber with a cook on the seat.
//   Options: color, smoke (default true), horses (2 | 4), coat, crew (CREW key / look), lid ("open"), motion options.
PROPS.fieldkitchen = (p, ctx) => {
  const g = new THREE.Group();
  const R = 0.62;
  const body = new THREE.Group(); body.position.y = R;
  body.add(built("fieldkitchen:" + (p.color ?? ""), () => kitchenParts(p)));
  g.add(body);
  const wm = { tyre: VM.iron(0x1c1c1c), rim: VM.wood(0x3a3024, 6), spokes: VM.wood(0x4a3e2e, 6), hub: VM.iron(0x2a2a2a) };
  const wheels = [];
  for (const z of [0, 2.5]) for (const sx of [1, -1]) { const w = wheel({ r: R, w: 0.08, kind: "cart", spokes: 12, tyre: "iron", felloe: 0.06, hub: 0.1 }, wm); w.position.set(sx * 0.72, R, z); g.add(w); wheels.push({ g: w, r: R }); }
  const crew = typeof p.crew === "object" ? p.crew : CREW[p.crew] || CREW.german;
  const cook = bakedFigure(crew, "sit"); cook.position.set(-0.25, R + 0.8 - 0.47, 2.4); g.add(cook);
  const glow = new THREE.Mesh(G.box(0.3, 0.18, 0.02), glowMaterial(0xff7a30, 4)); glow.position.set(0, R + 0.5, -0.745); glow.layers.set(1); g.add(glow);
  const horses = p.horses ?? 2;
  return horseDrawn(p, ctx, {
    body: g, wheels, hitchZ: 2.5 + 0.5, length: 4, width: 1.5,
    team: { pairs: Math.max(1, Math.ceil(horses / 2)), coat: p.coat, tack: "draught", seed: p.seed ?? 11, first: 1.35 },
    pole: false, focus: [0, 1.2, 0],
    smoke: p.smoke === false ? null : { n: 40, life: 6, rise: 1.4, spread: 0.6, grow: 2, size0: 40, size1: 320, color0: 0x3a3836, color1: 0x9a9894, opacity: 0.45, wind: [0.5, 0, 0.1], seed: 31 },
    smokeAt: [0.2, R + 2.35, 0.55],
  });
};
