// Special room structures. SPECIAL[name](room) adds geometry to room.kit (merged per material),
// lights and live objects to room.group, anchors to room.anchors and updates to room.updates.
// A builder with `replaceShell = true` builds the whole shell itself; otherwise it runs after the
// standard shell (walls, openings, floor, ceiling) is built.
//
//  chamber  parliament: layout "hemicycle" (Reichstag, Duma, US House) | "horseshoe" (Ottoman
//           Meclis-i Mebusan) | "rows" (Grand National Assembly, Ankara 1920); rows (count),
//           galleries (true), skylight (Reichstag glass ceiling), flag, ottoman, modest, benches
//  mirrors  the Hall of Mirrors, Versailles (73 x 10.5 x 12.3 m, 17 bays); treaty: true sets the
//           1919 horseshoe table and the small signing table; bays (count)
//  mosque   square prayer hall with four great arches, pendentives, a windowed drum and dome,
//           mihrab, minbar, kürsü, lamp rings, calligraphy roundels, carpets
//  carriage railway saloon: layout "saloon" (the Tsar's) | "conference" (Compiègne 1918) |
//           "dining" | "compartment"; roof "clerestory" | "arched"; blinds (0..1)
//  dugout   timbered dugout: frames, planks, corrugated iron, duckboards, bunks, stairs to daylight,
//           gas curtain; chalk (white chalk walls), concrete (pillbox with a firing slit)
//  cabin    ship's cabin / wardroom: portholes, deckhead beams and pipes, riveted steel (steel: true)
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, tube, box, ellipsoid, cached } from "./figures.js";
import { M, MAT, Kit, texMat, PROPS } from "./props.js";
import { mirrorArcadeTex, calligraphyTex, iznikTex, paintedCeilingTex, viewTex, rugTex, prayerRowsTex } from "./rooms-tex.js";
import { toWorld, faceOf, invertGeo, column, buildFloor, buildWalls, buildWindow, buildDoor, buildView, roomMaterials } from "./rooms-kit.js";
import { clamp, lerp, DEG, rng } from "./util.js";

export const SPECIAL = {};

function put(room, spec) {
  const p = PROPS[spec.type](spec, room.ctx);
  room.group.add(p.object);
  room.kit.bake(p.object, room.group);
  if (p.update) room.updates.push((t, ctx) => p.update(t, ctx));
  return p;
}
// a box placed along an arc: centre radius r, angle a (0 = +Z from the centre), tangential length L
function arcBox(kit, cx, cz, r, a, L, h, depth, y, mat) {
  kit.box(L, h, depth, mat, [cx + Math.sin(a) * r, y + h / 2, cz + Math.cos(a) * r], [0, a / DEG, 0]);
}

// ---------------------------------------------------------------- parliament chamber
SPECIAL.chamber = (room) => {
  const { W, D, H, st, s, kit, night } = room;
  const layout = s.layout || st.layout || "hemicycle";
  const ott = st.ottoman;
  const wood = M("chwood" + (st.modest ? "m" : ""), { color: st.modest ? 0x6a4a2c : 0x4a2c1a, roughness: 0.45 });
  const leather = MAT.leather(ott ? 0x6a1a14 : st.benchC ?? 0x3a2418);
  const riser = M("chriser" + (st.modest ? "m" : ott ? "o" : ""), { color: st.modest ? 0x5a4028 : ott ? 0x5a1a14 : 0x3a2618, roughness: 0.8 });
  const zR = -D / 2;                                   // rostrum wall
  // presidium: dais with the president's desk, speaker's tribune below, stenographers' table
  const dh = st.modest ? 0.7 : 1.3;
  kit.box(W * 0.5, dh, 2.4, riser, [0, dh / 2, zR + 1.2]);
  kit.box(W * 0.42, 1.05, 0.7, wood, [0, dh + 0.52, zR + 1.0]);
  for (let i = 0; i < 5; i++) kit.frame(W * 0.07, 0.7, 0.05, 0.03, wood, [-W * 0.17 + i * W * 0.085, dh + 0.5, zR + 1.37]);
  kit.box(W * 0.44, 0.05, 0.8, wood, [0, dh + 1.07, zR + 1.0]);
  for (const x of [-1.6, -0.5, 0.5, 1.6]) room.put({ type: "chair", kind: ott ? "fauteuil" : "dining", color: 0x4a1a14, at: [x, dh, zR + 0.45], face: 0, scale: 1.1 });
  // speaker's tribune
  const tz = zR + 2.8;
  kit.box(2.2, 0.5, 1.4, riser, [0, 0.25, tz]);
  kit.box(1.1, 1.15, 0.7, wood, [0, 0.5 + 0.57, tz + 0.2]);
  kit.box(1.2, 0.05, 0.62, wood, [0, 0.5 + 1.17, tz + 0.12], [-12, 0, 0]);
  kit.frame(0.8, 0.8, 0.06, 0.03, wood, [0, 0.5 + 0.55, tz + 0.56]);
  room.anchors.tribune = [0, 2.2, tz];
  room.anchors.rostrum = [0, 2.2, tz];
  room.anchors.president = [0, dh + 1.6, zR + 0.6];
  // stenographers' table
  kit.box(3.0, 0.75, 0.8, wood, [0, 0.375, tz + 1.5]);
  // back wall display: flag(s), emblem or calligraphy, clock
  if (st.flag) put(room, { type: "flag", flag: st.flag, stand: true, at: [W * 0.26, zR + 0.5], pole: 3.2, w: 1.6, h: 1.1 });
  if (st.flag && !st.modest) put(room, { type: "flag", flag: st.flag, stand: true, at: [-W * 0.26, zR + 0.5], pole: 3.2, w: 1.6, h: 1.1 });
  if (ott) put(room, { type: "icon", kind: "levha", w: 1.6, seed: 5, at: [0, zR + 0.05], y: dh + 3.0 });
  else put(room, { type: "clock", kind: "wall", r: 0.35, at: [0, zR + 0.05], y: dh + 3.2 });
  // the benches
  const rows = s.rows ?? st.rows ?? (layout === "rows" ? Math.floor((D - 7) / 1.05) : 6);
  const cz = zR + 3.6;
  const deskM = wood, benchM = leather;
  if (layout === "rows") {
    // straight rows of desk-and-bench units facing the rostrum, a centre aisle
    const rowW = (W - 3.2) / 2;
    for (let r = 0; r < rows; r++) {
      const z = zR + 5.2 + r * 1.05, y = st.modest ? 0 : r * 0.12;
      if (y > 0) kit.box(W - 1.2, y, 1.05, riser, [0, y / 2, z + 0.1]);
      for (const sx of [-1, 1]) {
        const x = sx * (0.7 + rowW / 2);
        kit.box(rowW, 0.05, 0.45, deskM, [x, y + 0.76, z - 0.2]);
        kit.box(rowW, 0.72, 0.03, deskM, [x, y + 0.38, z - 0.43]);
        kit.box(rowW, 0.05, 0.4, deskM, [x, y + 0.45, z + 0.3]);
        kit.box(rowW, 0.5, 0.04, deskM, [x, y + 0.7, z + 0.52], [-6, 0, 0]);
        for (let i = 0; i <= Math.round(rowW / 1.3); i++) kit.box(0.05, 0.76, 0.9, deskM, [x - rowW / 2 + i * rowW / Math.round(rowW / 1.3), y + 0.38, z + 0.05]);
      }
    }
    room.anchors.benches = [0, 1.3, zR + 5.2 + rows * 0.5];
  } else {
    // concentric arcs rising in tiers; aisles at +-18 and +-52 degrees (and the centre for the horseshoe)
    const span = layout === "horseshoe" ? 95 : 72;
    const aisles = layout === "horseshoe" ? [-60, -20, 20, 60] : [-40, 0, 40];
    for (let r = 0; r < rows; r++) {
      const rad = 4.2 + r * 1.2, y = r * 0.32;
      const segs = Math.max(8, Math.round((rad * span * 2 * DEG) / 0.55));
      for (let i = 0; i < segs; i++) {
        const a = (-span + ((i + 0.5) / segs) * span * 2) * DEG;
        if (aisles.some((al) => Math.abs(a / DEG - al) < 3.2)) continue;
        const L = (rad * span * 2 * DEG) / segs + 0.01;
        if (y > 0) arcBox(kit, 0, cz, rad + 0.35, a, L * (rad + 0.35) / rad, y, 1.2, 0, riser);
        arcBox(kit, 0, cz, rad - 0.05, a, L, 0.05, 0.5, y + 0.74, deskM);
        arcBox(kit, 0, cz, rad - 0.28, a, L, 0.74, 0.03, y, deskM);
        arcBox(kit, 0, cz, rad + 0.45, a, L * (rad + 0.45) / rad, 0.12, 0.42, y + 0.4, benchM);
        arcBox(kit, 0, cz, rad + 0.7, a, L * (rad + 0.7) / rad, 0.55, 0.05, y + 0.52, benchM);
      }
      if (layout === "horseshoe") {
        // straight legs toward the rostrum
        const legL = 3.0;
        for (const sx of [-1, 1]) {
          const a = sx * span * DEG;
          const x0 = Math.sin(a) * rad, z0 = cz + Math.cos(a) * rad;
          const dirx = -Math.cos(a) * sx * 0, ang = sx * 90;
          for (let k = 0; k < 5; k++) {
            const zz = z0 - (k + 0.5) * legL / 5;
            if (zz < tz + 0.8) continue;
            kit.box(0.5, 0.05, legL / 5, deskM, [x0 + sx * -0.05, y + 0.76, zz]);
            kit.box(0.42, 0.12, legL / 5, benchM, [x0 + sx * 0.45, y + 0.4, zz]);
            if (y > 0) kit.box(1.2, y, legL / 5, riser, [x0 + sx * 0.35, y / 2, zz]);
          }
        }
      }
    }
    room.anchors.benches = [0, 1.4 + rows * 0.16, cz + 4.2 + rows * 0.6];
  }
  // galleries (balconies) round the side and front walls
  if (st.galleries !== false && !st.modest) {
    const gy = Math.min(4.6, H * 0.46), gd = 2.4;
    const slab = M("chgal", { color: st.wall ?? 0x6a5238, roughness: 0.7 });
    const bal = st.gilt ? MAT.gilt() : wood;
    for (const side of ["left", "right", "front"]) {
      const len = side === "front" ? W : D - 4;
      const off = side === "front" ? 0 : 2;
      const c = toWorld(side, side === "front" ? 0 : side === "left" ? -off : off, gy, gd / 2, W, D);
      const rot = faceOf(side);
      kit.push([c[0], 0, c[2]], [0, rot, 0]);
      kit.box(len, 0.35, gd, slab, [0, gy, 0]);
      kit.box(len, 1.0, 0.1, bal, [0, gy + 0.65, gd / 2 - 0.05]);
      kit.box(len, 0.08, 0.2, bal, [0, gy + 1.17, gd / 2 - 0.05]);
      for (let x = -len / 2 + 0.4; x < len / 2; x += 1.2) kit.frame(1.0, 0.7, 0.05, 0.03, bal, [x, gy + 0.6, gd / 2 + 0.01]);
      for (let x = -len / 2 + 2; x < len / 2 - 1; x += 4) { kit.box(0.4, gy, 0.4, slab, [x, gy / 2, gd / 2 - 0.3]); }
      for (let k = 0; k < 2; k++) kit.box(len - 0.4, 0.45 + k * 0.3, 0.4, leather, [0, gy + 0.2 + (0.45 + k * 0.3) / 2, gd / 2 - 0.6 - k * 0.7]);
      kit.pop();
    }
    room.anchors.gallery = toWorld("front", 0, gy + 1.5, gd / 2, W, D);
  }
  // skylight (the Reichstag's glass ceiling) or chandeliers
  if (s.skylight ?? st.skylight) {
    const sw = W * 0.55, sd = D * 0.55;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), glowMaterial(night ? 0x1a2230 : 0xd8dce0, night ? 0.6 : 2.2));
    glass.rotation.x = Math.PI / 2; glass.position.set(0, H + 0.6, 0); glass.layers.set(1); room.group.add(glass);
    const iron = MAT.iron();
    for (let x = -sw / 2; x <= sw / 2 + 0.01; x += sw / 8) kit.box(0.08, 0.14, sd, iron, [x, H - 0.1, 0]);
    for (let z = -sd / 2; z <= sd / 2 + 0.01; z += sd / 6) kit.box(sw, 0.14, 0.08, iron, [0, H - 0.1, z]);
    kit.frame(sw + 0.6, sd + 0.6, 0.3, 0.4, M("chsky", { color: 0x8a7a5a, roughness: 0.6 }), [0, H - 0.2, 0], [90, 0, 0]);
    if (!night) {
      // the glazed ceiling as a big soft source: a ring of wide down-lights under the glass
      for (const [x, z] of [[-sw / 4, -sd / 4], [sw / 4, -sd / 4], [-sw / 4, sd / 4], [sw / 4, sd / 4]]) { const d = new THREE.SpotLight(0xe0e4e8, 5, H * 2.2, 1.2, 1, 1.0); d.position.set(x, H - 0.3, z); d.target.position.set(x, 0, z); room.group.add(d, d.target); }
      const top = new THREE.DirectionalLight(0xece8e0, 3.2);
      top.position.set(0.8, H + 20, 2); top.target.position.set(0, 0, 0);
      top.castShadow = true; top.shadow.mapSize.set(2048, 2048);
      Object.assign(top.shadow.camera, { left: -W * 0.6, right: W * 0.6, top: D * 0.6, bottom: -D * 0.6, near: 5, far: H + 40 });
      top.shadow.camera.updateProjectionMatrix(); top.shadow.bias = -0.0005; top.shadow.normalBias = 0.03;
      room.group.add(top, top.target);
    }
  }
  const nCh = st.modest ? 3 : 3;
  for (let i = 0; i < nCh; i++) put(room, { type: st.modest ? "oillamp" : "chandelier", kind: st.modest ? "hanging" : "crystal", at: [0, -D / 4 + i * D / 4], y: st.modest ? H - 1.3 : H - 2.2, drop: st.modest ? 1.0 : 1.4, r: 0.8, power: night ? (st.modest ? 3.5 : 5) : 0, range: 18 });
  room.anchors.center = [0, 1.6, cz + 2];
  room.keyColor = night ? 0xffd0a0 : 0xf0e8dc;
};

// ---------------------------------------------------------------- the Hall of Mirrors
SPECIAL.mirrors = (room) => {
  const { W, D, H, st, s, kit, night, group } = room;
  const bays = s.bays ?? st.bays ?? 17;
  const pitch = D / bays;
  const wH = 7.0, wW = 2.3;                                  // arched windows / mirror arches
  const entY = 8.3, vaultY = 9.4, rise = H - vaultY;
  const marble = M("hmmarble", { color: 0x6e3228, roughness: 0.18, hatch: 0.7, lineW: 0.8 });
  const white = M("hmwhite", { color: 0xd8d0bc, roughness: 0.4 });
  const gilt = MAT.gilt();
  // floor
  buildFloor({ ...room, mats: { ...room.mats, floor: roomMaterials({ ...st, floorKind: "versailles" }).floor } });
  // window wall (left) with arched French windows; mirror wall (right) solid
  const winOps = [];
  for (let i = 0; i < bays; i++) winOps.push({ x: -D / 2 + (i + 0.5) * pitch, w: wW, y: 0.06, h: wH, kind: "window", arched: true, casing: 0.1, win: { bars: true, curtains: false, setback: 0.35, casing: false } });
  room.walls.left.openings = winOps;
  room.walls.right.openings = [];
  room.walls.back.openings = [{ x: 0, w: 4.2, y: 0.0, h: 8.0, kind: "door", arched: true, casing: 0.2, door: { double: false, open: 1, beyond: "lit", kind: "panel" } }];
  room.walls.front.openings = [{ x: 0, w: 4.2, y: 0.0, h: 8.0, kind: "door", arched: true, casing: 0.2, door: { double: false, open: 1, beyond: "lit", kind: "panel" } }];
  room.windowSide = "left";
  const wallMats = roomMaterials({ ...st, wall: 0xcfc4a8, wallFinish: "plaster", cornice: null, wains: null });
  const R2 = { ...room, H: entY + 1.1, mats: { ...room.mats, wall: wallMats.wall, trim: white, ornament: gilt, gilt, frame: M("hmframe", { color: 0xb8a878, roughness: 0.4 }), dado: null, fin: "plaster" }, st: { ...st, skirting: 0.3, cornice: null, wains: null, pilasters: false } };
  buildWalls(R2);
  // windows
  kit.push(room.walls.left.pos, [0, 90, 0]);
  for (const o of winOps) buildWindow(R2, "left", o, o.win);
  kit.pop();
  // end arches: dark-gilt reveals leading to the salons
  for (const side of ["back", "front"]) {
    kit.push(room.walls[side].pos, [0, side === "back" ? 0 : 180, 0]);
    kit.add(cached("hmarch", () => new THREE.TorusGeometry(2.25, 0.2, 6, 24, Math.PI)), gilt, [0, 8.0 - 2.1, 0.05]);
    for (const sx of [-1, 1]) kit.box(0.4, 5.9, 0.12, gilt, [sx * 2.3, 2.95, 0.05]);
    kit.pop();
    const [x, , z] = toWorld(side, 0, 0, -1.2, W, D);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 7.6), glowMaterial(night ? 0x6a5030 : 0xd8d0c0, night ? 0.9 : 1.4));
    gp.position.set(x, 3.8, z + (side === "back" ? -3 : 3)); gp.rotation.y = side === "back" ? 0 : Math.PI; gp.layers.set(1); group.add(gp);
  }
  // pilasters of Rance marble with gilt capitals on both long walls, entablature, trophies
  for (const side of ["left", "right"]) {
    kit.push(room.walls[side].pos, [0, side === "left" ? 90 : -90, 0]);
    for (let i = 0; i <= bays; i++) {
      const u = -D / 2 + i * pitch;
      if (Math.abs(u) > D / 2 - 0.3) continue;
      kit.box(1.0, 0.7, 0.22, white, [u, 0.35, 0.11]);
      kit.box(0.82, entY - 1.2, 0.12, marble, [u, 0.7 + (entY - 1.2) / 2, 0.06]);
      kit.box(0.96, 0.5, 0.2, gilt, [u, entY - 0.35, 0.1]);
      for (const sx of [-1, 1]) kit.add(cached("hmvolute", () => new THREE.TorusGeometry(0.1, 0.035, 6, 14)), gilt, [u + sx * 0.36, entY - 0.25, 0.22]);
      // gilt trophy and cartouche over each bay on the entablature
      if (i < bays) kit.add(cached("hmtrophy", () => ellipsoid(0.55, 0.35, 0.12, 12, 8)), gilt, [u + pitch / 2, entY + 0.55, 0.12]);
    }
    kit.box(D, 0.35, 0.3, white, [0, entY + 0.17, 0.15]);
    kit.box(D, 0.5, 0.12, M("hmfrieze", { color: 0xc8bc98, roughness: 0.4 }), [0, entY + 0.6, 0.06]);
    kit.box(D, 0.18, 0.5, gilt, [0, entY + 0.94, 0.25]);
    kit.box(D, 0.2, 0.7, white, [0, vaultY - 0.1, 0.35]);
    kit.pop();
  }
  // mirror arcades on the right wall: 21 panes in a gilt arched frame, showing the windows opposite
  const mirTex = mirrorArcadeTex(night ? "night" : "day");
  const mirMat = new THREE.MeshBasicMaterial({ map: mirTex, color: new THREE.Color(1, 1, 1).multiplyScalar(night ? 0.9 : 1.25), toneMapped: false, fog: false });
  const archShape = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h - w / 2); sh.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); sh.lineTo(-w / 2, 0); return sh; };
  const mirGeo = cached("hmmirror", () => { const g = new THREE.ShapeGeometry(archShape(wW, wH), 16); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / wW + 0.5, p.getY(i) / wH); return g; });
  kit.push(room.walls.right.pos, [0, -90, 0]);
  for (let i = 0; i < bays; i++) {
    const u = -D / 2 + (i + 0.5) * pitch;
    const m = new THREE.Mesh(mirGeo, mirMat);
    const wp = toWorld("right", u, 0.06, 0.035, W, D);
    m.position.set(wp[0], 0.06, wp[2]); m.rotation.y = -90 * DEG; m.layers.set(1); group.add(m);
    kit.box(0.14, wH - wW / 2, 0.08, gilt, [u - wW / 2 - 0.07, (wH - wW / 2) / 2 + 0.06, 0.04]);
    kit.box(0.14, wH - wW / 2, 0.08, gilt, [u + wW / 2 + 0.07, (wH - wW / 2) / 2 + 0.06, 0.04]);
    kit.add(cached("hmarch2", () => new THREE.TorusGeometry(wW / 2 + 0.07, 0.07, 5, 20, Math.PI)), gilt, [u, wH - wW / 2 + 0.06, 0.04], [0, 0, 0], [1, 1, 0.6]);
    for (let c = 1; c < 3; c++) kit.box(0.03, wH - wW / 2, 0.05, gilt, [u - wW / 2 + (c * wW) / 3, (wH - wW / 2) / 2 + 0.06, 0.05]);
    for (let r = 1; r < 7; r++) kit.box(wW, 0.03, 0.05, gilt, [u, 0.06 + (r * (wH - wW / 2)) / 7, 0.05]);
    kit.box(wW + 0.4, 0.3, 0.2, white, [u, 0.2, 0.1]);
  }
  kit.pop();
  // the vault with transverse gilt ribs and painted panels in gilt frames
  const vg = cached(`hmvault${W}|${D}|${rise}`, () => { const c = new THREE.CylinderGeometry(W / 2, W / 2, D + 0.4, 48, 1, true, -Math.PI / 2, Math.PI); c.scale(1, 1, rise / (W / 2)); return invertGeo(c); });
  kit.add(vg, M("hmvault", { color: 0xb8a882, roughness: 0.6 }), [0, vaultY, 0], [90, 0, 0]);
  const pm = texMat("pceil", paintedCeilingTex(2), { roughness: 0.8, hatch: 0.5 });
  for (let i = 0; i < bays; i++) {
    const z = -D / 2 + (i + 0.5) * pitch;
    kit.add(cached(`hmrib${W}|${rise}`, () => { const t = new THREE.TorusGeometry(W / 2 - 0.08, 0.12, 5, 30, Math.PI); t.scale(1, rise / (W / 2), 1); return t; }), gilt, [0, vaultY, -D / 2 + i * pitch]);
    for (const ang of [-42, 0, 42]) {
      const th = ang * DEG, R = W / 2 - 0.1;
      const px = Math.sin(th) * R, py = Math.cos(th) * R * (rise / (W / 2));
      kit.push([px, vaultY + py - 0.02, z], [0, 0, -ang * (ang === 0 ? 1 : 0.8)]);
      kit.add(cached("hmpanel" + pitch.toFixed(2), () => { const g = new THREE.PlaneGeometry(ang === 0 ? 2.6 : 2.2, pitch * 0.72); g.rotateX(Math.PI / 2); return g; }), pm, [0, -0.02, 0]);
      kit.frame(ang === 0 ? 2.75 : 2.35, pitch * 0.78, 0.1, 0.06, gilt, [0, -0.04, 0], [90, 0, 0]);
      kit.pop();
    }
  }
  kit.box(W + 2, 0.4, D + 2, M("hmroof", { color: 0x3a3228, roughness: 0.9 }), [0, H + 0.4, 0]);
  // chandeliers down the centre and gilt candelabra (girandoles) on pedestals at the pilasters
  const lit = night || s.candles;
  for (let i = 0; i < Math.floor(bays / 2); i++) put(room, { type: "chandelier", kind: "crystal", arms: 10, r: 0.75, at: [0, -D / 2 + (i + 0.75) * pitch * 2], y: 7.2, drop: H - 7.4, power: lit ? 3.5 : 0, range: 14 });
  const nG = s.girandoles ?? Math.min(bays + 1, 12);
  for (let i = 0; i < nG; i++) for (const sx of [-1, 1]) {
    const z = -D / 2 + ((i + 0.5) * D) / nG;
    const x = sx * (W / 2 - 0.9);
    kit.add(cached("hmped", () => lathe([[0.3, 0], [0.3, 0.1], [0.18, 0.2], [0.14, 0.9], [0.24, 1.0], [0.24, 1.08]], 16)), gilt, [x, 0, z]);
    put(room, { type: "candles", kind: "candelabra", n: 7, at: [x, 1.08, z], power: lit && i % 3 === 0 && sx < 0 ? 1.5 : 0, scale: 2.2 });
  }
  // 1919: the horseshoe table of the Allied leaders and the small signing table
  if (s.treaty ?? st.treaty) {
    const cloth = MAT.baize(0x6a5a3a);
    const len = 14, leg = 5, tx = 1.6;
    room.put({ type: "table", kind: "long", w: len, d: 1.2, cloth: 0x6a5a3a, face: 90, at: [tx, 0] });
    for (const sz of [-1, 1]) room.put({ type: "table", kind: "long", w: leg, d: 1.1, cloth: 0x6a5a3a, face: 0, at: [tx - leg / 2 - 0.55, sz * (len / 2 - 0.55)] });
    for (let i = 0; i < 16; i++) room.put({ type: "chair", kind: "fauteuil", color: 0x6a1a18, at: [tx + 0.95, -len / 2 + 0.5 + i * (len - 1) / 15], face: -90 });
    room.put({ type: "table", kind: "plain", w: 1.4, d: 0.8, at: [-1.4, 0], face: 90 });
    room.put({ type: "chair", kind: "fauteuil", color: 0x6a1a18, at: [-2.2, 0], face: 90 });
    put(room, { type: "document", at: [-1.4, 0.77, 0], face: 90, w: 0.36, doc: { title: "TRAITÉ DE PAIX", body: "Les Puissances Alliées et Associées...", seal: true, seed: 3 } });
    room.anchors.table = [tx, 1.1, 0]; room.anchors.signing = [-1.4, 1.0, 0];
    for (const sz of [-1, 1]) for (let r = 0; r < 4; r++) room.put({ type: "bench", kind: "padded", w: 6, at: [-0.6, sz * (len / 2 + 3 + r * 1.0)], face: sz > 0 ? 180 : 0, color: 0x5a1a14 });
  }
  // light bounced off the parquet, gilt and mirrors lifts the vault
  if (!night) for (let i = 0; i < 6; i++) { const b = new THREE.PointLight(0xe8d8b8, 3.2, 24, 1.1); b.position.set(0, 4.5, -D / 2 + (i + 0.5) * D / 6); group.add(b); }
  room.anchors.center = [0, 1.7, 0];
  room.anchors.window = toWorld("left", 0, 3.5, 0.3, W, D);
  room.camBounds = [[-W / 2 + 0.6, 0.3, -D / 2 + 0.5], [W / 2 - 0.6, H - 1.5, D / 2 - 0.5]];
  room.keyColor = 0xfff0dc;
  st.fills = 6;
};
SPECIAL.mirrors.replaceShell = true;

// ---------------------------------------------------------------- mosque
SPECIAL.mosque = (room) => {
  const { W, D, st, s, kit, night, group } = room;
  const S = Math.min(W, D);
  const hs = st.spring ?? 7.2;              // springing height of the great arches
  const R = S / 2, Rp = R * Math.SQRT2;     // pendentive sphere
  const drumY = hs + R, drumH = 1.6, domeY = drumY + drumH;
  room.H = domeY + R;
  const stone = M("mqstone", { color: 0xb8ac90, roughness: 0.85, pattern: "stone", patScale: 1.1, grime: 0.2 });
  const wallM = M("mqwall", { color: st.wall ?? 0xd4cab0, roughness: 0.9, pattern: "plaster", grime: 0.15 });
  const dado = M("mqdado", { color: 0xbab2a2, roughness: 0.35, pattern: "tiles", patScale: 1.2 });
  const plaster = M("mqplaster", { color: 0xd0c6ac, roughness: 0.9, pattern: "plaster" });
  const paint = M("mqpaint", { color: 0x8a3a2a, roughness: 0.7 });
  const trim = M("mqtrim", { color: 0x6a5a44, roughness: 0.7 });
  // floor with rows of prayer carpets
  buildFloor(room);
  const carpet = texMat("mqcarpet2", prayerRowsTex(), { worldUV: [1.1, 1.6], roughness: 1, hatch: 0.8, lineW: 0.3 });
  kit.add(cached("mqcarpet" + S, () => { const g = new THREE.PlaneGeometry(S - 0.8, S - 0.8); g.rotateX(-Math.PI / 2); return g; }), carpet, [0, 0.012, 0], null, null, { cast: false });
  // walls: square, each topped by a semicircular arch (tympanum) with two tiers of windows
  const T = 1.2;
  const lowerY = 1.1, lowerH = 2.0, upperY = hs + 0.6, upperH = 2.2;
  for (const side of ["back", "front", "left", "right"]) {
    const sh = new THREE.Shape();
    sh.moveTo(-R - T, 0); sh.lineTo(R + T, 0); sh.lineTo(R + T, hs); sh.lineTo(R, hs);
    sh.absarc(0, hs, R, 0, Math.PI, false); sh.lineTo(-R - T, hs); sh.lineTo(-R - T, 0);
    const holes = [];
    const lw = 1.0;
    const lowerXs = side === "back" ? [-5.2, -3.4, 3.4, 5.2] : [-5.2, -3.2, -1.1, 1.1, 3.2, 5.2];
    for (const x of lowerXs) holes.push({ x, y: lowerY, w: lw, h: lowerH, arched: false });
    if (side === "back") holes.push({ x: 0, y: 0.35, w: 1.5, h: 3.3, pointed: true });
    for (const x of [-2.4, -0.8, 0.8, 2.4]) holes.push({ x, y: upperY, w: 0.85, h: upperH, arched: true });
    for (const x of [-1.2, 1.2]) holes.push({ x, y: upperY + upperH + 0.9, w: 0.7, h: 1.4, arched: true });
    for (const o of holes) {
      const p = new THREE.Path();
      if (o.pointed) {
        const e = o.w * 0.22, rr = o.w / 2 + e, ys = o.y + o.h - Math.sqrt(rr * rr - e * e), ap = Math.acos(e / rr);
        p.moveTo(o.x - o.w / 2, o.y); p.lineTo(o.x + o.w / 2, o.y); p.lineTo(o.x + o.w / 2, ys);
        p.absarc(o.x - e, ys, rr, 0, ap, false); p.absarc(o.x + e, ys, rr, Math.PI - ap, Math.PI, false);
        p.lineTo(o.x - o.w / 2, o.y);
        sh.holes.push(p);
        continue;
      }
      p.moveTo(o.x - o.w / 2, o.y); p.lineTo(o.x + o.w / 2, o.y);
      if (o.arched) { p.lineTo(o.x + o.w / 2, o.y + o.h - o.w / 2); p.absarc(o.x, o.y + o.h - o.w / 2, o.w / 2, 0, Math.PI, false); } else p.lineTo(o.x + o.w / 2, o.y + o.h);
      p.lineTo(o.x - o.w / 2, o.y + (o.arched ? o.h - o.w / 2 : o.h)); p.lineTo(o.x - o.w / 2, o.y);
      sh.holes.push(p);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 24 });
    g.translate(0, 0, -T);
    const pos = side === "back" ? [0, 0, -R] : side === "front" ? [0, 0, R] : side === "left" ? [-R, 0, 0] : [R, 0, 0];
    const rot = { back: 0, front: 180, left: 90, right: -90 }[side];
    kit.push(pos, [0, rot, 0]);
    kit.add(g, wallM, [0, 0, 0]);
    // marble dado and skirting
    for (const [x0, x1] of side === "back" ? [[-R, -1.4], [1.4, R]] : [[-R, R]]) { kit.box(x1 - x0, 1.1, 0.04, dado, [(x0 + x1) / 2, 0.55, 0.02]); kit.box(x1 - x0, 0.06, 0.07, trim, [(x0 + x1) / 2, 1.12, 0.035]); }
    // tile band (Iznik) along the lower wall, painted border above
    kit.add(cached("mqtiles" + S, () => { const pg = new THREE.PlaneGeometry(S, 0.55); return pg; }), texMat("iznik", iznikTex(), { worldUV: [1.0, 0.55], roughness: 0.25, hatch: 0.5, lineW: 0.3 }), [0, 3.45, 0.012]);
    kit.box(S, 0.08, 0.05, trim, [0, 3.2, 0.02]); kit.box(S, 0.08, 0.05, trim, [0, 3.76, 0.02]);
    // window grilles and frames, arched frames above
    for (const o of holes) {
      if (o.pointed) continue;
      kit.frame(o.w + 0.2, (o.arched ? o.h - o.w / 2 : o.h) + 0.2, 0.1, 0.06, trim, [o.x, o.y + (o.arched ? o.h - o.w / 2 : o.h) / 2, 0.02]);
      if (!o.arched) for (let x = -o.w / 2 + 0.15; x < o.w / 2 - 0.05; x += 0.16) kit.box(0.025, o.h, 0.025, MAT.iron(), [o.x + x, o.y + o.h / 2, -T * 0.4]);
      if (o.arched) { kit.add(cached("mqwarch" + o.w, () => new THREE.TorusGeometry(o.w / 2 + 0.05, 0.05, 4, 14, Math.PI)), trim, [o.x, o.y + o.h - o.w / 2, 0.02]); for (let x = -o.w / 2 + 0.2; x < o.w / 2 - 0.1; x += 0.2) kit.box(0.02, o.h - 0.1, 0.03, M("mqlead", { color: 0x2a2620, roughness: 0.5 }), [o.x + x, o.y + (o.h - 0.1) / 2, -T * 0.5]); }
    }
    // the great arch: moulded voussoirs in alternating colours
    for (let i = 0; i < 17; i++) {
      const a0 = (i / 17) * Math.PI, a1 = ((i + 1) / 17) * Math.PI, am = (a0 + a1) / 2;
      kit.box(0.5, (R + 0.25) * (a1 - a0), 0.35, i % 2 ? stone : paint, [Math.cos(am) * (R + 0.25), hs + Math.sin(am) * (R + 0.25), 0.17], [0, 0, am / DEG]);
    }
    // painted panels between window tiers
    kit.box(S, 0.35, 0.04, paint, [0, hs - 0.5, 0.02]);
    kit.pop();
  }
  // pendentives: part of a sphere of radius R*sqrt(2) cut by the four walls
  const pend = cached(`mqpend${S}|${hs}`, () => {
    const seg = 96, rs = 10, pos = [], idx = [];
    for (let j = 0; j <= rs; j++) for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI * 2;
      const rmax = R / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
      const r = lerp(R, Math.min(rmax, Rp - 0.001), j / rs);
      pos.push(Math.cos(th) * r, hs + Math.sqrt(Math.max(0, Rp * Rp - r * r)), Math.sin(th) * r);
    }
    for (let j = 0; j < rs; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  });
  kit.add(pend, plaster, [0, 0, 0]);
  // drum with a ring of arched windows, and the dome
  const nWin = 16;
  for (let i = 0; i < nWin; i++) {
    const a = (i / nWin) * Math.PI * 2;
    kit.box(1.2, drumH, 0.6, plaster, [Math.cos(a) * (R + 0.3), drumY + drumH / 2, Math.sin(a) * (R + 0.3)], [0, -a / DEG + 90, 0]);
  }
  kit.add(cached(`mqring${R}`, () => new THREE.TorusGeometry(R, 0.18, 6, 64)), trim, [0, drumY + 0.05, 0], [90, 0, 0]);
  kit.add(cached(`mqring2${R}`, () => new THREE.TorusGeometry(R, 0.12, 6, 64)), trim, [0, domeY, 0], [90, 0, 0]);
  const drumGlow = new THREE.Mesh(cached(`mqdrumglow${R}`, () => invertGeo(new THREE.CylinderGeometry(R + 0.62, R + 0.62, drumH, 48, 1, true))), glowMaterial(night ? 0x1a2438 : 0xe0dcd0, night ? 0.5 : 2.0));
  drumGlow.position.set(0, drumY + drumH / 2, 0); drumGlow.layers.set(1); group.add(drumGlow);
  const domeM = M("mqdome", { color: 0xd0c4a4, roughness: 0.9, pattern: "plaster" });
  kit.add(cached(`mqdome${R}`, () => invertGeo(new THREE.SphereGeometry(R + 0.1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2))), domeM, [0, domeY, 0]);
  // dome decoration: radiating painted ribs and a central medallion
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; kit.add(cached(`mqrib${R}`, () => { const t = new THREE.TorusGeometry(R, 0.06, 4, 20, Math.PI / 2); return t; }), paint, [0, domeY, 0], [0, -a / DEG, 90]); }
  kit.add(cached("mqmedal", () => new THREE.CircleGeometry(1.6, 32)), texMat("levha7", calligraphyTex(7, "#6a1e18"), { roughness: 0.6, hatch: 0.4 }), [0, domeY + R - 0.02, 0], [90, 0, 0]);
  kit.box(S + 4, 0.5, S + 4, stone, [0, room.H + 1.5, 0]);
  // mihrab: a pointed-arch niche cut into the qibla wall, muqarnas hood, marble frame, calligraphy
  kit.push([0, 0, -R], [0, 0, 0]);
  const mw = 1.5, mh = 3.3, my = 0.35;
  const marble = M("mqmarble", { color: 0xd8d0c0, roughness: 0.3, hatch: 0.6 });
  const nicheM = M("mqniche", { color: 0xc8bea8, roughness: 0.5 });
  kit.frame(mw + 1.5, mh + 1.9, 0.38, 0.14, marble, [0, (mh + 1.9) / 2 + 0.05, 0.07]);
  kit.frame(mw + 0.7, mh + 1.2, 0.08, 0.18, M("mqframe2", { color: 0x8a7a5a, roughness: 0.4 }), [0, (mh + 1.2) / 2 + 0.25, 0.09]);
  kit.box(mw + 2.2, 0.35, 0.3, marble, [0, 0.175, 0.15]);
  // niche behind the arch: back and splayed sides, floor, and a stepped half-dome of muqarnas
  const nd = 0.75;
  kit.box(mw * 0.62, mh, 0.08, nicheM, [0, my + mh / 2, -nd + 0.04]);
  for (const sx of [-1, 1]) kit.box(0.08, mh, nd * 1.05, nicheM, [sx * mw * 0.4, my + mh / 2, -nd / 2], [0, sx * 28, 0]);
  kit.box(mw, 0.08, nd + 0.2, marble, [0, my - 0.04, -nd / 2]);
  for (let k = 0; k < 6; k++) {
    const y = my + mh - 1.3 + k * 0.2, n = 7 - k, rw = mw * (0.62 - k * 0.07);
    for (let i = 0; i < n; i++) { const a = (-0.5 + (i + 0.5) / n) * Math.PI * 0.9; kit.box(rw / n + 0.03, 0.2, 0.12, i % 2 ? nicheM : marble, [Math.sin(a) * rw * 0.5, y, -nd * (0.55 - k * 0.07) + Math.cos(a) * 0.06], [0, a / DEG, 0]); }
  }
  kit.add(cached("mqplaque", () => new THREE.PlaneGeometry(mw + 1.2, 0.55)), texMat("levha9", calligraphyTex(9, "#1e3a2a"), { roughness: 0.6, hatch: 0.4 }), [0, my + mh + 0.62, 0.16]);
  kit.pop();
  // great brass candlesticks either side of the mihrab
  for (const sx of [-1, 1]) {
    kit.add(cached("samdan", () => lathe([[0.32, 0], [0.32, 0.06], [0.14, 0.2], [0.18, 0.5], [0.07, 0.7], [0.1, 1.2], [0.06, 1.5], [0.16, 1.62], [0.12, 1.68]], 20)), MAT.brass(), [sx * 1.7, 0, -R + 0.8]);
    kit.add(cached("samdanC", () => new THREE.CylinderGeometry(0.07, 0.075, 0.9, 12)), MAT.wax(), [sx * 1.7, 2.13, -R + 0.8]);
  }
  room.anchors.mihrab = [0, 1.6, -R + 1];
  // minbar: a steep stair to a canopied platform
  const mx = 3.0, mz = -R + 2.2;
  const mm = M("mqminbar", { color: 0xd0c8b8, roughness: 0.35 });
  const steps = 12, rise = 0.24, run = 0.3;
  for (let i = 0; i < steps; i++) kit.box(0.9, (i + 1) * rise, run, mm, [mx, ((i + 1) * rise) / 2, mz + 3.4 - i * run]);
  for (const sx of [-1, 1]) kit.add(cached("mqminside", () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(steps * run + 0.8, 0); sh.lineTo(steps * run + 0.8, steps * rise + 1.0); sh.lineTo(0.2, 0.9); sh.lineTo(0, 0.9); sh.lineTo(0, 0); return new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }); }), mm, [mx + sx * 0.49 - 0.04, 0, mz + 3.6], [0, 90, 0]);
  const top = steps * rise;
  for (const [dx, dz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) kit.box(0.08, 2.0, 0.08, mm, [mx + dx, top + 1.0, mz - 0.05 + dz * 0.9]);
  kit.add(cached("mqcone", () => new THREE.ConeGeometry(0.75, 2.2, 8)), MAT.gilt(), [mx, top + 3.1, mz - 0.05]);
  kit.box(1.3, 0.25, 0.2, mm, [mx, 2.6, mz + 3.75]);
  room.anchors.minbar = [mx, top + 1.5, mz];
  // kürsü (preacher's chair) and a müezzin platform
  // kürsü: a panelled wooden platform with a railing and three steps
  const kw = M("mqkursu", { color: 0x4a2e1c, roughness: 0.5 });
  kit.box(1.4, 1.2, 1.4, kw, [-3.4, 0.6, -R + 3]);
  for (const sx of [-1, 1]) { kit.frame(1.1, 0.8, 0.06, 0.03, MAT.gilt(), [-3.4, 0.6, -R + 3 + sx * 0.71]); }
  for (let x = -0.65; x <= 0.65; x += 0.13) kit.box(0.03, 0.5, 0.03, kw, [-3.4 + x, 1.45, -R + 3 - 0.66]);
  kit.box(1.4, 0.05, 0.06, kw, [-3.4, 1.72, -R + 3 - 0.66]);
  for (let i = 0; i < 3; i++) kit.box(0.7, 0.3 * (i + 1), 0.3, kw, [-3.4 + 0.2, 0.15 * (i + 1), -R + 3 + 1.25 - i * 0.3]);
  const mzY = 2.4;
  kit.box(3.6, 0.3, 2.6, mm, [-R + 2.2, mzY, R - 2.0]);
  for (const [dx, dz] of [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]]) kit.add(cached("mqpillar", () => new THREE.CylinderGeometry(0.12, 0.14, mzY, 12)), MAT.marble(0xc8bca8), [-R + 2.2 + dx, mzY / 2, R - 2.0 + dz]);
  for (let x = -1.7; x <= 1.7; x += 0.2) kit.box(0.04, 0.7, 0.04, mm, [-R + 2.2 + x, mzY + 0.5, R - 3.25]);
  kit.box(3.6, 0.06, 0.08, mm, [-R + 2.2, mzY + 0.85, R - 3.25]);
  // calligraphy roundels on the pendentives and walls
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const r = R * 1.18, y = hs + Math.sqrt(Math.max(0, Rp * Rp - r * r)) - 0.5;
    const p = put(room, { type: "icon", kind: "levha", w: 2.2, seed: 11 + i, at: [Math.cos(a) * (r - 0.3), Math.sin(a) * (r - 0.3)], y, face: -a / DEG - 90 });
    p.object.lookAt(0, y - 2, 0);
  }
  for (const side of ["left", "right"]) put(room, { type: "icon", kind: "levha", w: 1.5, seed: side === "left" ? 21 : 22, at: toWorld(side, 0, 0, 0.05, S, S).filter((_, i) => i !== 1), y: hs - 1.6, face: faceOf(side) });
  // lamp rings hung low on long chains
  const lampOn = night || s.lamps === true;
  put(room, { type: "chandelier", kind: "ring", r: 4.6, arms: 40, at: [0, 0], y: 3.2, drop: domeY - 3.2 - 0.5, power: lampOn ? 6 : 0, range: 16 });
  for (const [x, z] of [[-R + 2, -R + 2], [R - 2, -R + 2], [-R + 2, R - 2], [R - 2, R - 2]]) put(room, { type: "chandelier", kind: "ring", r: 1.3, arms: 16, at: [x, z], y: 3.0, drop: hs - 3.4, power: lampOn ? 1.5 : 0, range: 8 });
  // light: sun through the windows (upper tier and drum), sky fill from above
  if (!night) {
    const sun = new THREE.DirectionalLight(0xffe8c4, s.sun ?? 4.0);
    const dir = new THREE.Vector3(0.45, -0.72, -0.53).normalize();
    sun.position.copy(dir).multiplyScalar(-60); sun.target.position.set(0, 0, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 20, far: 110 });
    sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
    group.add(sun, sun.target);
    const dome = new THREE.PointLight(0xe0e4ec, 10, 40, 1.1); dome.position.set(0, domeY + 2, 0); group.add(dome);
    for (const [x, z] of [[-R + 0.5, 0], [R - 0.5, 0], [0, R - 0.5], [0, -R + 0.5]]) { const f = new THREE.PointLight(0xd8dce4, 1.6, 14, 1.2); f.position.set(x * 1.3, 2.5, z * 1.3); group.add(f); }
    room.extraBeams = [];
    for (const side of ["left", "front"]) for (const x of [-2.4, -0.8, 0.8, 2.4]) {
      const w = 0.85, y0 = upperY + 0.05, y1 = upperY + upperH - w / 2;
      const c = [[x - w / 2, y0], [x + w / 2, y0], [x + w / 2, y1], [x - w / 2, y1]].map(([u, y]) => new THREE.Vector3(...toWorld(side, u, y, -0.6, S, S)));
      room.extraBeams.push({ corners: c, dir, color: 0xffe4b8, amt: 0.1, side });
    }
  } else {
    const moon = new THREE.PointLight(0x8a9ab8, 2, 30, 1.2); moon.position.set(0, domeY, 0); group.add(moon);
  }
  room.anchors.center = [0, 1.6, 0];
  room.anchors.dome = [0, domeY + R * 0.6, 0];
  room.camBounds = [[-R + 0.4, 0.3, -R + 0.4], [R - 0.4, domeY + R - 1, R - 0.4]];
  room.keyColor = night ? 0xffc890 : 0xfff0e0;
  room.noWindows = true;
  room.fill = s.fill ?? (night ? 0.12 : 0.2);
};
SPECIAL.mosque.replaceShell = true;

// ---------------------------------------------------------------- railway saloon carriage
SPECIAL.carriage = (room) => {
  const { W, D, H, st, s, kit, night, group } = room;
  const layout = s.layout || st.layout || "saloon";
  const wood = M("rcwood", { color: st.wall ?? 0x5a3822, roughness: 0.4 });
  const dark = M("rcdark", { color: 0x2e1c10, roughness: 0.4 });
  const roofM = M("rcroof", { color: st.ceiling ?? 0xc8bca0, roughness: 0.8 });
  const roof = s.roof || st.roof || "clerestory";
  // roof: curved haunches from the side walls up to a flat or clerestory centre
  const cw = 1.1, ch = roof === "clerestory" ? 0.45 : 0;
  for (const sx of [-1, 1]) {
    // quarter-round haunch from the side wall top up to the flat roof (faces inward)
    kit.add(cached(`rchaunch${D}|${sx}`, () => { const c = new THREE.CylinderGeometry(0.55, 0.55, D, 12, 1, true, sx > 0 ? 0 : -Math.PI / 2, Math.PI / 2); c.rotateX(-Math.PI / 2); return invertGeo(c); }), roofM, [sx * (W / 2 - 0.55), H, 0]);
  }
  kit.box(W - 1.1, 0.06, D, roofM, [0, H + 0.55, 0]);
  if (ch > 0) {
    kit.box(cw, 0.06, D, roofM, [0, H + 0.55 + ch, 0]);
    for (const sx of [-1, 1]) {
      kit.box(0.05, ch, D, wood, [sx * cw / 2, H + 0.55 + ch / 2, 0]);
      for (let z = -D / 2 + 0.6; z < D / 2; z += 0.9) {
        const gw = new THREE.Mesh(cached("rcclerwin", () => new THREE.PlaneGeometry(0.5, ch * 0.6)), glowMaterial(night ? 0x0c1018 : 0xc8ccd0, night ? 0.4 : 1.2));
        gw.position.set(sx * (cw / 2 + 0.03), H + 0.55 + ch / 2, z); gw.rotation.y = sx * -90 * DEG; gw.layers.set(1); group.add(gw);
        kit.frame(0.56, ch * 0.66, 0.04, 0.03, dark, [sx * (cw / 2 + 0.01), H + 0.55 + ch / 2, z], [0, 90, 0]);
      }
    }
    kit.box(W - 1.1, 0.06, D, roofM, [0, H + 0.55, 0]);
  }
  // cornice rails and ribs
  for (const sx of [-1, 1]) kit.box(0.08, 0.1, D, wood, [sx * (W / 2 - 0.04), H - 0.02, 0]);
  for (let z = -D / 2 + 0.8; z < D / 2; z += 1.6) for (const sx of [-1, 1]) kit.add(cached(`rcrib`, () => new THREE.TorusGeometry(0.53, 0.03, 4, 10, Math.PI / 2)), wood, [sx * (W / 2 - 0.55), H, z], [0, sx > 0 ? 0 : 180, 0]);
  // roller blinds half down, tied curtains
  const blinds = clamp(s.blinds ?? st.blinds ?? 0.3);
  for (const side of ["left", "right"]) for (const o of room.walls[side].openings) {
    if (o.kind !== "window") continue;
    kit.push(room.walls[side].pos, [0, side === "left" ? 90 : -90, 0]);
    if (blinds > 0.02) kit.box(o.w, o.h * blinds, 0.01, M("rcblind", { color: 0x8a7a52, roughness: 0.9, side: THREE.DoubleSide }), [o.x, o.y + o.h - (o.h * blinds) / 2, -0.04]);
    kit.box(o.w + 0.1, 0.06, 0.06, MAT.brass(), [o.x, o.y + o.h + 0.05, 0.02]);
    for (const sx of [-1, 1]) kit.add(cached("rccurt", () => { const g = new THREE.CylinderGeometry(0.06, 0.1, o.h + 0.3, 8); return g; }), M("rccurt", { color: st.curtC ?? 0x3a2a1c, roughness: 0.95 }), [o.x + sx * (o.w / 2 + 0.1), o.y + o.h / 2 - 0.1, 0.06]);
    kit.pop();
    // brass wall lamps between the windows
  }
  // end partitions with glazed doors are built by the shell (doors on back/front)
  const lamps = [];
  const lampOn = night || room.low || s.lamps === true;
  const winZ = room.walls.right.openings.filter((o) => o.kind === "window").map((o) => o.x).sort((a, b) => a - b);
  const mids = winZ.slice(1).map((z, i) => (z + winZ[i]) / 2);
  for (const sx of [-1, 1]) for (const z of mids) lamps.push(put(room, { type: "sconce", kind: "gas", at: toWorld(sx < 0 ? "left" : "right", sx < 0 ? -z : z, 0, 0.03, W, D).filter((_, i) => i !== 1), y: 1.75, face: sx < 0 ? 90 : -90, power: lampOn ? 0.6 : 0, light: lampOn && z < 0 && sx < 0 }));
  for (let z = -D / 2 + 2; z < D / 2 - 1; z += 4) put(room, { type: "chandelier", kind: "gasolier", arms: 3, r: 0.22, at: [0, z], y: H + 0.1, drop: 0.3, power: lampOn ? 1.2 : 0, range: 5 });
  if (layout === "conference") {
    // Compiègne: a long table down the middle, chairs on both sides
    const L = Math.min(D - 3.5, 5.2);
    room.put({ type: "table", kind: "long", w: L, d: 0.9, cloth: 0x2a3a2a, face: 90, at: [0, 0] });
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) room.put({ type: "chair", kind: "dining", color: 0x3a2418, at: [sx * 0.72, -L / 2 + 0.55 + i * (L - 1.1) / 4], face: sx > 0 ? -90 : 90 });
    for (let i = 0; i < 3; i++) put(room, { type: "lamp", kind: "green", at: [0, 0.76, -L / 3 + i * L / 3], power: lampOn ? 2.2 : 0, shadow: lampOn && i === 1 });
    put(room, { type: "papers", kind: "loose", at: [0, 0.77, -0.8], n: 6, spread: 0.6 });
    put(room, { type: "papers", kind: "files", at: [0.2, 0.77, 1.2], n: 3 });
    room.anchors.table = [0, 1.0, 0];
  } else if (layout === "dining") {
    for (let z = -D / 2 + 1.6; z < D / 2 - 1.2; z += 2.0) for (const sx of [-1, 1]) {
      room.put({ type: "table", kind: "plain", w: 0.8, d: 0.7, cloth: 0xd8d2c2, drop: 0.25, at: [sx * 0.85, z] });
      room.put({ type: "chair", kind: "armless", color: 0x3a2418, at: [sx * 0.85, z - 0.62], face: 0 });
      room.put({ type: "chair", kind: "armless", color: 0x3a2418, at: [sx * 0.85, z + 0.62], face: 180 });
      put(room, { type: "lamp", kind: "green", at: [sx * 1.05, 0.76, z], power: lampOn && z < 0 && sx < 0 ? 1.4 : 0 });
    }
  } else {
    // the Tsar's saloon: a small table with armchairs, a sofa, a writing desk, a lamp
    room.put({ type: "table", kind: "plain", w: 1.1, d: 0.8, cloth: 0x2a3a2a, drop: 0.2, at: [0, -1.2] });
    room.put({ type: "armchair", kind: "club", color: 0x2a3a2a, at: [-0.85, -1.2], face: 90 });
    room.put({ type: "armchair", kind: "club", color: 0x2a3a2a, at: [0.85, -1.2], face: -90 });
    put(room, { type: "lamp", kind: "green", at: [0.25, 0.76, -1.3], power: lampOn ? 2.4 : 0, shadow: lampOn });
    put(room, { type: "papers", kind: "telegrams", at: [-0.2, 0.77, -1.1], n: 5, spread: 0.4 });
    room.put({ type: "sofa", w: 1.9, color: 0x2a3a2a, at: [W / 2 - 0.45, 1.6], face: -90 });
    room.put({ type: "desk", kind: "writing", w: 1.1, d: 0.6, at: [-W / 2 + 0.4, 2.2], face: 90 });
    room.put({ type: "chair", kind: "dining", at: [-W / 2 + 0.95, 2.2], face: -90 });
    room.anchors.table = [0, 1.0, -1.2];
  }
  put(room, { type: "rug", kind: "persian", w: W - 0.6, d: D - 1.2, seed: 9, fringe: false });
  put(room, { type: "clock", kind: "wall", r: 0.16, at: toWorld("back", 0, 0, 0.03, W, D).filter((_, i) => i !== 1), y: 2.15 });
  room.camBounds = [[-W / 2 + 0.2, 0.4, -D / 2 + 0.3], [W / 2 - 0.2, H + 0.4, D / 2 - 0.3]];
  room.keyColor = night ? 0xffd8a8 : 0xf0ece4;
  room.fill = s.fill ?? (night ? 0.12 : 0.2);
};

// ---------------------------------------------------------------- dugout
SPECIAL.dugout = (room) => {
  const { W, D, H, st, s, kit, night, group } = room;
  const chalk = s.chalk ?? st.chalk, concrete = s.concrete ?? st.concrete;
  const timber = M("dgtimber", { color: 0x5e4a32, roughness: 0.9, pattern: "planks", patScale: 2.4, grime: 0.3 });
  const planks = M("dgplanks", { color: chalk ? 0xc8c4b4 : 0x6e5a40, roughness: 0.95, pattern: chalk ? "plaster" : "planks", patScale: 1.1, grime: 0.5 });
  const earth = M("dgearth", { color: chalk ? 0xb8b4a4 : 0x3a3024, roughness: 1, pattern: "plaster", grime: 0.4 });
  const iron = M("dgiron", { color: 0x4a4640, roughness: 0.6, metalness: 0.3, lineW: 0.6 });
  const conc = M("dgconc", { color: 0x7a766c, roughness: 0.95, pattern: "plaster", grime: 0.5, patScale: 2 });
  const sb = M("dgsand", { color: 0x7a6a4c, roughness: 1, lineW: 0.8 });
  // floor: mud with duckboards
  kit.box(W + 0.4, 0.1, D + 0.4, earth, [0, -0.05, 0], null, { cast: false });
  if (!concrete) for (let z = -D / 2 + 0.3; z < D / 2 - 0.2; z += 1.2) {
    for (const sx of [-1, 1]) kit.box(0.06, 0.06, 1.15, timber, [sx * 0.28, 0.03, z + 0.55]);
    for (let k = 0; k < 9; k++) kit.box(0.7, 0.025, 0.07, timber, [0, 0.07, z + 0.07 + k * 0.12]);
  }
  if (concrete) {
    // pillbox: rough concrete box, low slab roof, a firing slit toward the front
    for (const side of ["left", "right", "back"]) {
      const len = side === "back" ? W : D;
      const p = toWorld(side, 0, 0, -0.3, W, D);
      kit.box(side === "back" ? len + 1.2 : 0.6, H + 0.6, side === "back" ? 0.6 : len + 1.2, conc, [p[0], (H + 0.6) / 2, p[2]]);
    }
    // front wall with the slit
    const sy = 1.35, sh = 0.16, sw = 1.6;
    kit.box(W + 1.2, sy, 0.8, conc, [0, sy / 2, D / 2 + 0.4]);
    kit.box(W + 1.2, H + 0.6 - sy - sh, 0.8, conc, [0, sy + sh + (H + 0.6 - sy - sh) / 2, D / 2 + 0.4]);
    kit.box((W + 1.2 - sw) / 2, sh, 0.8, conc, [-(sw / 2 + (W + 1.2 - sw) / 4), sy + sh / 2, D / 2 + 0.4]);
    kit.box((W + 1.2 - sw) / 2, sh, 0.8, conc, [(sw / 2 + (W + 1.2 - sw) / 4), sy + sh / 2, D / 2 + 0.4]);
    const slit = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), glowMaterial(night ? 0x2a3040 : 0xe0dcd0, night ? 0.8 : 3));
    slit.position.set(0, sy + sh / 2, D / 2 + 0.85); slit.rotation.y = Math.PI; slit.layers.set(1); group.add(slit);
    kit.box(W + 1.2, 0.6, D + 1.2, conc, [0, H + 0.3, 0]);
    room.anchors.slit = [0, sy, D / 2 - 0.3];
    if (!night) {
      const sp = new THREE.SpotLight(0xe8e4dc, 14, 12, 0.5, 0.6, 1.2);
      sp.position.set(0, sy + 0.1, D / 2 + 1.2); sp.target.position.set(0, 0.6, -D / 2); group.add(sp, sp.target);
      const beamPts = [new THREE.Vector3(-sw / 2, sy, D / 2 + 0.4), new THREE.Vector3(sw / 2, sy, D / 2 + 0.4), new THREE.Vector3(sw / 2, sy + sh, D / 2 + 0.4), new THREE.Vector3(-sw / 2, sy + sh, D / 2 + 0.4)];
      room.extraBeams = [{ corners: beamPts, dir: new THREE.Vector3(0, -0.25, -1).normalize(), color: 0xe8e0d0, amt: 0.08 }];
    }
  } else {
    // revetment: horizontal planks held by frames (two posts and a cap) every 1.1 m
    for (const sx of [-1, 1]) kit.box(0.05, H, D, planks, [sx * (W / 2 + 0.025), H / 2, 0]);
    kit.box(W, H, 0.05, planks, [0, H / 2, -D / 2 - 0.025]);
    for (let z = -D / 2 + 0.2; z <= D / 2 - 0.1; z += 1.1) {
      for (const sx of [-1, 1]) kit.box(0.14, H, 0.14, timber, [sx * (W / 2 - 0.07), H / 2, z]);
      kit.box(W, 0.18, 0.16, timber, [0, H - 0.09, z]);
      for (const sx of [-1, 1]) kit.box(0.1, 0.4, 0.1, timber, [sx * (W / 2 - 0.3), H - 0.3, z], [0, 0, sx * 45]);
    }
    // ceiling: corrugated iron sheets on the caps
    const corr = cached(`dgcorr${W}`, () => { const g = new THREE.PlaneGeometry(W, 1.1, 40, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 40) * 0.02); g.computeVertexNormals(); g.rotateX(Math.PI / 2); return g; });
    for (let z = -D / 2 + 0.55; z < D / 2; z += 1.1) kit.add(corr, iron, [0, H + 0.02, z]);
    kit.box(W + 0.4, 0.4, D + 0.4, earth, [0, H + 0.25, 0]);
    // entrance: a stair rising toward the front, daylight at the top, gas curtain at the foot
    const stairW = 1.0, sx0 = W / 2 - stairW / 2 - 0.2;
    const nSt = 9;
    for (let i = 0; i < nSt; i++) kit.box(stairW, 0.25 * (i + 1), 0.28, timber, [sx0, 0.125 * (i + 1), D / 2 + 0.14 + i * 0.28]);
    for (const k of [-1, 1]) kit.box(0.08, H + 2.2, nSt * 0.28 + 0.4, planks, [sx0 + k * (stairW / 2 + 0.04), (H + 2.2) / 2 - 0.2, D / 2 + nSt * 0.14]);
    { const x1 = sx0 - stairW / 2 - 0.08, x0 = -W / 2; kit.box(x1 - x0, H, 0.08, planks, [(x0 + x1) / 2, H / 2, D / 2 + 0.04]); }
    kit.box(stairW + 0.2, 0.6, 0.12, timber, [sx0, H + 0.1, D / 2 + 0.06]);
    // stair roof sloping up
    kit.box(stairW + 0.3, 0.1, nSt * 0.28 + 0.5, timber, [sx0, H + 0.9, D / 2 + nSt * 0.14 + 0.1], [-40, 0, 0]);
    const day = new THREE.Mesh(new THREE.PlaneGeometry(stairW, 1.6), glowMaterial(night ? 0x141c2c : 0xd8d8d0, night ? 0.9 : 2.6));
    day.position.set(sx0, H + 1.4, D / 2 + nSt * 0.28 + 0.1); day.rotation.x = 0.4; day.rotation.y = Math.PI; day.layers.set(1); group.add(day);
    if (!night) { const sp = new THREE.SpotLight(0xd8dce4, 9, 10, 0.8, 0.8, 1.3); sp.position.set(sx0, H + 1.6, D / 2 + 2.4); sp.target.position.set(sx0 - 0.6, 0, D / 2 - 1.2); group.add(sp, sp.target); }
    // gas curtain (blanket) rolled up over the stair foot
    kit.add(cached("dgblanket", () => new THREE.CylinderGeometry(0.09, 0.09, stairW + 0.1, 10)), MAT.blanket(0x5a5040), [sx0, H - 0.25, D / 2 - 0.05], [0, 0, 90]);
    room.anchors.stairs = [sx0, 1.5, D / 2 - 0.3];
    // sandbags at the base of the walls
    for (let z = -D / 2 + 0.4; z < D / 2 - 0.8; z += 0.55) kit.add(cached("dgsb", () => box(0.5, 0.2, 0.3, 0.08)), sb, [-W / 2 + 0.3, 0.1, z], [0, 90 + (z * 37 % 10), 0]);
  }
  // furniture: bunks, table on crates, candles, lamp, telephone, map, stove
  const lampOn = true;
  if (!concrete) room.put({ type: "bed", kind: "bunk", at: [W / 2 - 0.55, -D / 2 + 1.3], face: 0, w: 0.8 });
  const tx = concrete ? 0 : -W / 2 + 0.75;
  // a table of planks on ammunition boxes, with candles in bottles, a field telephone, papers
  if (room.put({ type: "table", kind: "trestle", w: 1.6, d: 0.78, h: 0.74, face: 90, at: [tx, -0.4] })) {
    put(room, { type: "candles", kind: "bottle", n: 1, at: [tx + 0.1, 0.74, -0.9], power: 1.4, shadow: true });
    put(room, { type: "candles", kind: "bottle", n: 1, at: [tx - 0.15, 0.74, 0.1], power: 0.8 });
    put(room, { type: "phone", kind: "field", at: [tx, 0.74, -0.3], face: 90 });
    put(room, { type: "papers", kind: "loose", at: [tx + 0.05, 0.741, -0.55], n: 3, spread: 0.3 });
    put(room, { type: "bottles", kind: "wine", n: 2, at: [tx - 0.1, 0.74, 0.25] });
  } else put(room, { type: "candles", kind: "tin", n: 1, at: [-W / 2 + 0.35, 1.5, -D / 2 + 0.6], power: 1.4, shadow: true });
  room.put({ type: "crate", kind: "ammo", size: 0.7, at: [tx, 0.9], face: 90 });
  put(room, { type: "staffmap", w: 0.9, kind: "front", seed: 44, board: false, at: toWorld("left", 0.3, 0, 0.06, W, D).filter((_, i) => i !== 1), y: 1.45, face: 90 });
  put(room, { type: "oillamp", kind: "hurricane", at: [0.2, 0, -0.3], y: H - 0.55, power: 2.4 });
  put(room, { type: "candles", kind: "tin", n: 1, at: toWorld("back", -0.9, 0, 0.2, W, D).filter((_, i) => i !== 1), y: 1.35, power: 0.9 });
  room.put({ type: "stove", kind: "iron", at: [0.4, -D / 2 + 0.5], pipe: H - 0.8, lit: true, power: 1.0, scale: 0.8 });
  room.put({ type: "chair", kind: "camp", at: [tx + 0.6, -0.6], face: -90 });
  room.put({ type: "crate", size: 0.45, at: [tx + 0.6, 0.6], face: 20 });
  room.anchors.table = [tx, 1.0, -0.4];
  room.camBounds = [[-W / 2 + 0.2, 0.4, -D / 2 + 0.2], [W / 2 - 0.2, H - 0.15, D / 2 - 0.1]];
  room.keyColor = 0xffd0a0; room.keyPower = 7;
  room.fill = s.fill ?? 0.1;
  room.noWindows = true;
};
SPECIAL.dugout.replaceShell = true;

// ---------------------------------------------------------------- ship's cabin / wardroom
SPECIAL.cabin = (room) => {
  const { W, D, H, st, s, kit, night, group } = room;
  const steel = s.steel ?? st.steel;
  const white = M("cbwhite", { color: steel ? 0xb8b4a4 : 0xd0ccc0, roughness: 0.5 });
  const iron = M("cbiron", { color: 0x8a8a84, roughness: 0.5, metalness: 0.3 });
  // deckhead beams and pipes
  for (let z = -D / 2 + 0.3; z < D / 2; z += 0.6) kit.box(W, 0.14, 0.08, white, [0, H - 0.07, z]);
  kit.box(0.3, 0.3, D, white, [W * 0.18, H - 0.15, 0]);
  for (let i = 0; i < 3; i++) kit.add(cached(`cbpipe${D}${i}`, () => new THREE.CylinderGeometry(0.03 + i * 0.012, 0.03 + i * 0.012, D, 8)), i === 1 ? MAT.brass() : iron, [-W / 2 + 0.35 + i * 0.12, H - 0.25, 0], [90, 0, 0]);
  // riveted plates on steel bulkheads
  if (steel) {
    const rv = M("cbrivet", { color: 0x9a968a, roughness: 0.5, lineW: 0.4 });
    for (const side of ["back", "front", "left", "right"]) {
      const len = side === "back" || side === "front" ? W : D;
      for (let u = -len / 2 + 0.6; u < len / 2; u += 1.2) {
        kit.box(0.08, H, 0.04, white, toWorld(side, u, H / 2, 0.02, W, D), [0, faceOf(side), 0]);
        for (let y = 0.3; y < H - 0.2; y += 0.12) kit.add(cached("rivet", () => new THREE.SphereGeometry(0.012, 5, 4)), rv, toWorld(side, u + 0.02, y, 0.045, W, D));
      }
    }
  }
  // porthole rims, glass and deadlight covers
  for (const side of ["left", "right", "back", "front"]) for (const o of room.walls[side].openings) {
    if (!o.round) continue;
    kit.push(room.walls[side].pos, [0, faceOf(side), 0]);
    kit.add(cached("phrim", () => new THREE.TorusGeometry(0.24, 0.045, 8, 28)), MAT.brass(), [o.x, o.y + o.h / 2, 0.02]);
    kit.add(cached("phrim2", () => new THREE.TorusGeometry(0.21, 0.03, 6, 24)), MAT.brass(), [o.x, o.y + o.h / 2, -0.12]);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5; kit.box(0.05, 0.06, 0.05, MAT.brass(), [o.x + Math.cos(a) * 0.3, o.y + o.h / 2 + Math.sin(a) * 0.3, 0.04]); }
    kit.push([o.x + 0.26, o.y + o.h / 2 + 0.26, 0.05], [0, 0, 0]);
    kit.add(cached("deadlight", () => new THREE.CylinderGeometry(0.25, 0.25, 0.03, 20)), iron, [-0.26 + 0.1, 0.3, 0.02], [90, 0, 0]);
    kit.pop();
    kit.pop();
  }
  // furniture (a ship's cabin keeps its electric lamps on by day)
  const lampOn = s.lamps !== false;
  if (st.wardroom || s.table !== false) {
    const L = st.wardroom ? Math.min(D - 3, 5) : 2.4;
    room.put({ type: "table", kind: "long", w: L, d: st.wardroom ? 1.2 : 1.1, cloth: 0x21402a, face: 90, at: [0, 0] });
    for (let i = 0; i < Math.round(L / 0.8); i++) for (const sx of [-1, 1]) room.put({ type: "chair", kind: "dining", color: 0x3a1a14, at: [sx * 0.95, -L / 2 + 0.45 + i * 0.8], face: sx > 0 ? -90 : 90 });
    room.put({ type: "chair", kind: "dining", color: 0x3a1a14, at: [0, -L / 2 - 0.5], face: 0 });
    put(room, { type: "papers", kind: "loose", at: [0, 0.77, -0.2], n: 5, spread: 0.6 });
    put(room, { type: "inkwell", at: [0.3, 0.77, 0.3], face: -90 });
    put(room, { type: "bottles", kind: "water", n: 3, at: [-0.25, 0.77, 0.4] });
    room.anchors.table = [0, 1.0, 0];
    const lamp = put(room, { type: "oillamp", kind: "hanging", at: [0, 0], y: H - 0.75, drop: 0.35, power: lampOn ? (night ? 3.2 : 1.8) : 0, shadow: lampOn, swing: s.swing ?? 1.5 });
    lamp.object.userData.dynamic = true;
  }
  room.put({ type: "sofa", kind: "chesterfield", w: 1.9, color: 0x3a1a14, at: toWorld("back", 0.6, 0, 0.45, W, D).filter((_, i) => i !== 1), face: 0 });
  room.put({ type: "desk", kind: "writing", w: 1.1, d: 0.6, at: toWorld("front", -W / 2 + 0.9, 0, 0.35, W, D).filter((_, i) => i !== 1), face: 180 });
  put(room, { type: "clock", kind: "wall", r: 0.14, at: toWorld("back", -W / 2 + 0.7, 0, 0.03, W, D).filter((_, i) => i !== 1), y: 1.9, face: 0 });
  put(room, { type: "portrait", w: 0.5, h: 0.65, seed: 13, kind: "uniform", at: toWorld("back", 0.6, 0, 0.03, W, D).filter((_, i) => i !== 1), y: 1.6, face: 0 });
  put(room, { type: "staffmap", w: 1.1, kind: "sea", seed: 17, at: toWorld("right", 1.2, 0, 0.04, W, D).filter((_, i) => i !== 1), y: 1.55, face: -90, board: false });
  put(room, { type: "rug", kind: "blue", w: W - 1.4, d: D - 2, seed: 17, fringe: false });
  for (const side of ["left", "right"]) put(room, { type: "sconce", kind: "shade", at: toWorld(side, 0, 0, 0.03, W, D).filter((_, i) => i !== 1), y: 1.75, face: faceOf(side), power: lampOn ? 0.7 : 0, light: lampOn && side === "left" });
  room.camBounds = [[-W / 2 + 0.25, 0.4, -D / 2 + 0.25], [W / 2 - 0.25, H - 0.2, D / 2 - 0.25]];
  room.keyColor = night ? 0xffd0a0 : 0xf0ece4;
};
