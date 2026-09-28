// Default dressing for room styles: furniture, lamps and wall decor placed around the walls so a room
// never looks empty. Placement avoids the film's own furniture, the actors (and their walk paths),
// doors, windows and fixtures. A style's centrepiece (desk, table…) is skipped when the film brings
// its own of the same role, or with `desk: false` / `table: false` / `dress: false`.
import { toWorld, faceOf, wallLen } from "./rooms-kit.js";
import { rng, clamp } from "./util.js";

// approximate footprints [w, d] for collision tests (local, before rotation)
export function footprint(p) {
  const k = p.kind;
  switch (p.type) {
    case "desk": return [p.w ?? (k === "bureau" ? 1.9 : k === "writing" ? 1.2 : 1.75), p.d ?? (k === "writing" ? 0.7 : 0.9)];
    case "table": { const w = p.w ?? (k === "long" ? 5.2 : k === "round" || k === "cafe" ? 0.9 : k === "side" ? 0.6 : k === "console" ? 1.3 : 2.4); return [w, p.d ?? (k === "long" ? 1.4 : k === "round" || k === "cafe" ? w : k === "side" ? 0.45 : k === "console" ? 0.45 : 1.1)]; }
    case "maptable": return [p.w ?? 2.6, p.d ?? 1.6];
    case "chair": return [0.5, 0.5];
    case "armchair": return [0.9, 0.9];
    case "sofa": return [p.w ?? 1.9, 0.9];
    case "bench": return [p.w ?? 3, 0.45];
    case "bookcase": return [p.w ?? 1.6, p.d ?? 0.45];
    case "cabinet": return [p.w ?? (k === "safe" ? 0.75 : k === "sideboard" || k === "dresser" ? 1.8 : k === "pigeonholes" ? 1.4 : k === "vitrine" ? 0.9 : k === "wardrobe" ? 1.3 : 1.0), p.d ?? (k === "pigeonholes" ? 0.35 : 0.6)];
    case "globe": return [0.7, 0.7];
    case "clock": return k === "longcase" ? [0.5, 0.35] : null;
    case "coatstand": return [0.6, 0.6];
    case "stove": return k === "tiled" ? [1.0, 0.75] : k === "range" ? [1.1, 0.6] : [0.6, 0.6];
    case "bed": return [p.w ?? 0.9, 2.0];
    case "crate": { const s = p.size ?? 0.6; return [s, s * 0.8]; }
    case "trunk": return [p.w ?? 0.95, 0.6];
    case "counter": return [p.w ?? 3, 0.7];
    case "screen": return [1.6, 0.5];
    case "basin": return (p.kind || "stand") === "stand" ? [0.7, 0.45] : null;
    case "palm": return [0.7, 0.7];
    case "samovar": case "nargile": return p.y ? null : [0.4, 0.4];
    case "radiator": return [p.w ?? 1.0, 0.2];
    case "coffin": return [0.95, 2.35];
    case "flag": return p.stand ? [0.4, 0.4] : null;
    case "staffmap": return p.easel ? [1.2, 0.8] : null;
    case "blackboard": return p.easel ? [1.8, 0.6] : null;
    default: return null;
  }
}
const ROLE = { desk: ["desk"], table: ["table", "maptable"], bed: ["bed"], counter: ["counter"] };

// R: the room under construction (see rooms.js). Returns nothing; calls R.put(spec) for each item.
export function dressRoom(R) {
  const s = R.s;
  if (s.dress === false) return;
  const fn = DRESS[R.st.dress || R.style];
  if (!fn) return;
  const film = s.furniture || [];
  const has = (role) => film.some((f) => ROLE[role].includes(f.type));
  const H = helpers(R, has);
  fn(R, H);
}

function helpers(R, has) {
  const { W, D } = R;
  const center = (role) => R.s[role] !== false && !has(role) && R.s.dress !== "sparse";
  // item against a wall: u along the wall (metres; |u| <= len/2), n = distance from the wall to the item's centre
  const wall = (side, u, n, spec) => {
    const [x, , z] = toWorld(side, u, 0, n, W, D);
    return R.put({ ...spec, at: spec.y != null && spec.onTop ? [x, spec.y, z] : [x, z], face: faceOf(side) + (spec.turn ?? 0) }, { wall: side, u });
  };
  // decor hung on a wall face at height y
  const hang = (side, u, y, spec) => {
    const [x, , z] = toWorld(side, u, y, 0.03, W, D);
    return R.hang({ ...spec, at: [x, z], y, face: faceOf(side) }, side, u, y);
  };
  const floor = (x, z, spec) => R.put({ ...spec, at: [x, z] });
  const on = (x, y, z, spec) => R.put({ ...spec, at: [x, y, z] }, { onTop: true });
  const len = (side) => wallLen(side, W, D);
  const free = (side, u, w, top = 3) => R.wallFree(side, u, w, top);
  return { center, wall, hang, floor, on, len, free, has };
}

// seats (chairs) round a table whose long axis runs along X (face 0) or Z (face 90)
function seatsRound(H, cx, cz, len, alongZ, n, spec = {}, ends = true) {
  const out = [];
  const pitch = len / n;
  for (let i = 0; i < n; i++) {
    const a = -len / 2 + (i + 0.5) * pitch;
    for (const s of [-1, 1]) {
      const off = spec.off ?? 0.95;
      if (alongZ) out.push(H.floor(cx + s * off, cz + a, { type: "chair", kind: spec.kind, color: spec.color, face: s > 0 ? -90 : 90 }));
      else out.push(H.floor(cx + a, cz + s * off, { type: "chair", kind: spec.kind, color: spec.color, face: s > 0 ? 180 : 0 }));
    }
  }
  if (ends) for (const s of [-1, 1]) {
    const e = len / 2 + (spec.endOff ?? 0.55);
    if (alongZ) out.push(H.floor(cx, cz + s * e, { type: "chair", kind: spec.headKind || spec.kind, color: spec.color, face: s > 0 ? 180 : 0 }));
    else out.push(H.floor(cx + s * e, cz, { type: "chair", kind: spec.headKind || spec.kind, color: spec.color, face: s > 0 ? -90 : 90 }));
  }
  return out;
}

// papers, inkstand and lamp on a desk top at (x, z) with height h, desk facing `face`
function deskTop(R, H, x, z, h, opts = {}) {
  const lampOn = opts.lamp !== false;
  const f = opts.face ?? 0, c = Math.cos(f * Math.PI / 180), s = Math.sin(f * Math.PI / 180);
  const rot = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  if (lampOn) { const [lx, lz] = rot(0.62, -0.18); R.anchors.lamp = [lx, h + 0.35, lz]; H.on(lx, h, lz, { type: "lamp", kind: opts.lampKind || "green", power: opts.power ?? (R.night ? 3.4 : 0.0001), shadow: R.night && opts.shadow !== false, lit: R.night, face: f }); }
  { const [a, b] = rot(-0.45, -0.12); H.on(a, h, b, { type: "inkwell", face: f }); }
  { const [a, b] = rot(0.0, 0.05); H.on(a, h + 0.002, b, { type: "papers", kind: "loose", n: opts.papers ?? 5, spread: 0.55, seed: opts.seed ?? 3, face: f }); }
  if (opts.phone !== false) { const [a, b] = rot(-0.68, -0.2); H.on(a, h, b, { type: "phone", face: f + 20 }); }
  if (opts.files !== false) { const [a, b] = rot(-0.62, 0.18); H.on(a, h, b, { type: "papers", kind: "files", n: 3, spread: 0.1, seed: 11, face: f + 8 }); }
  if (opts.books) { const [a, b] = rot(0.55, 0.2); H.on(a, h, b, { type: "books", n: 4, seed: 5, face: f - 10 }); }
}

// ---------------------------------------------------------------- per-style dressing
export const DRESS = {};

DRESS.ministry = (R, H) => {
  const { W, D, night } = R;
  // centrepiece: pedestal desk in front of the back wall, sitter facing the room
  if (H.center("desk")) {
    const dz = -D / 2 + 2.3;
    if (H.floor(0, dz, { type: "desk", kind: "pedestal", w: 1.9, d: 0.95, face: 0, gallery: true })) {
      R.anchors.desk = [0, 1.1, dz];
      H.floor(0, dz - 0.8, { type: "chair", kind: "dining", color: 0x3a1a14, face: 0 });
      deskTop(R, H, 0, dz, 0.78, { books: true });
      H.floor(-0.75, dz + 1.05, { type: "chair", kind: "dining", color: 0x3a1a14, face: 165 });
      H.floor(0.75, dz + 1.05, { type: "chair", kind: "dining", color: 0x3a1a14, face: 195 });
    }
  }
  H.floor(0, -D / 2 + 2.6, { type: "rug", kind: "persian", w: Math.min(4, W - 3), d: Math.min(4.8, D - 2.4), seed: 2 });
  // back wall: glazed bookcases, a portrait over the desk
  for (const u of [-W / 2 + 1.15, -W / 2 + 2.8, W / 2 - 3.05, W / 2 - 1.1]) H.wall("back", u, 0.24, { type: "bookcase", w: 1.6, h: 2.7, glazed: true, seed: 11 + Math.round(u * 3) });
  H.hang("back", 0, 3.35, { type: "portrait", w: 1.0, h: 1.3, seed: 3, kind: "uniform" });
  for (const s of [-1, 1]) H.hang("back", s * 0.85, 2.05, { type: "sconce", kind: "shade", power: night ? 1.3 : 0, range: 3.5 });
  // fireplace side: armchairs, side table, sconces
  const fp = R.fixtures.fireplace;
  if (fp) {
    const [fx, , fz] = toWorld(fp.side, fp.u, 0, 1.9, W, D);
    const f0 = faceOf(fp.side);
    for (const s of [-1, 1]) {
      const [ax, , az] = toWorld(fp.side, fp.u + s * 1.2, 0, 1.75, W, D);
      H.floor(ax, az, { type: "armchair", kind: "club", face: f0 + s * 35 });
      H.hang(fp.side, fp.u + s * 1.35, 2.25, { type: "sconce", kind: "candle", power: night ? 0.8 : 0, light: night && s < 0 });
    }
    H.floor(fx, fz + 0.0, { type: "table", kind: "round", w: 0.6, h: 0.62 });
  }
  // window wall: globe and console between the windows
  const ws = R.windowSide;
  if (ws) {
    const ops = R.walls[ws].openings.filter((o) => o.kind === "window").sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < ops.length; i++) {
      const u = (ops[i].x + ops[i + 1].x) / 2;
      H.wall(ws, u, 0.25, { type: "table", kind: "console", w: 1.1, d: 0.42 });
      H.hang(ws, u, 2.2, { type: "mirror", w: 0.8, h: 1.3 });
    }
    const lenW = H.len(ws);
    H.wall(ws, -lenW / 2 + 0.7, 0.8, { type: "globe" });
  }
  // the other walls: sofa, cabinets, longcase clock, coat stand
  for (const side of ["right", "left", "front", "back"]) {
    if (side === ws) continue;
    const L = H.len(side);
    H.wall(side, L / 2 - 1.3, 0.5, { type: "sofa", w: 1.9 });
    H.hang(side, L / 2 - 1.3, 2.4, { type: "painting", w: 1.3, h: 0.9, seed: 4 });
    H.wall(side, -L / 2 + 1.0, 0.25, { type: "clock", kind: "longcase", time: R.s.clockTime || "10:59" });
    H.wall(side, -L / 2 + 2.3, 0.35, { type: "cabinet", kind: "vitrine", w: 0.9 });
  }
  H.wall("front", 1.6, 0.4, { type: "coatstand", coats: 2, hats: 1 });
};

DRESS.office = (R, H) => {
  const { W, D, night } = R;
  if (H.center("desk")) {
    const dz = -D / 2 + 1.9;
    if (H.floor(-0.3, dz, { type: "desk", kind: "pedestal", wood: "oak", w: 1.6, d: 0.85, face: 0 })) {
      R.anchors.desk = [-0.3, 1.1, dz];
      H.floor(-0.3, dz - 0.75, { type: "chair", kind: "office", face: 0 });
      deskTop(R, H, -0.3, dz, 0.78, { papers: 7, books: true });
      H.floor(-0.3, dz + 1.0, { type: "chair", kind: "dining", face: 180 });
    }
  }
  H.floor(-0.3, -0.4, { type: "rug", kind: "tabriz", w: 2.4, d: 3.2, seed: 5 });
  for (const side of ["left", "right", "back", "front"]) {
    const L = H.len(side);
    if (side === "left" || side === "right") {
      H.wall(side, -L / 2 + 0.8, 0.33, { type: "cabinet", kind: "filing", w: 1.0, h: 1.3 });
      H.hang(side, 0.3, 1.9, { type: "staffmap", w: 1.7, kind: side === "left" ? "front" : "sea", seed: side === "left" ? 3 : 8 });
      H.wall(side, L / 2 - 0.9, 0.24, { type: "bookcase", w: 1.3, h: 2.2, seed: 4 });
    }
  }
  H.wall("back", -W / 2 + 0.6, 0.45, { type: "cabinet", kind: "safe" });
  H.wall("back", W / 2 - 0.9, 0.22, { type: "cabinet", kind: "pigeonholes", w: 1.2, h: 1.1, y: 0.8 });
  H.wall("back", W / 2 - 0.9, 0.3, { type: "table", kind: "side", w: 1.2, d: 0.5 });
  H.on(...toWorld("back", W / 2 - 1.1, 0.76, 0.35, W, D), { type: "typewriter", face: 0 });
  H.wall("front", -W / 2 + 0.7, 0.4, { type: "coatstand", coats: 2, hats: 2 });
  H.hang("front", 0, 2.8, { type: "clock", kind: "wall", r: 0.2 });
  H.hang("back", 0, 2.4, { type: "portrait", w: 0.7, h: 0.9, seed: 7 });
  if (!R.anchors.lamp && R.s.pendant !== false) H.floor(0, 0, { type: "pendant", kind: "opal", y: R.H - 0.9, drop: 0.8, power: night ? 3 : 0.0001 });
};

// Franz Joseph's plain study, the Tsar's study, a papal or presidential study
DRESS.study = (R, H) => {
  const { W, D, night, st } = R;
  if (H.center("desk")) {
    const ws = R.windowSide || "left";
    // writing desk set square to the window, sitter's back to the room's interior
    const [x, , z] = toWorld(ws, -0.6, 0, 1.6, W, D);
    if (H.floor(x, z, { type: "desk", kind: st.gilt ? "bureau" : "writing", w: 1.5, d: 0.8, face: faceOf(ws) + 180 })) {
      R.anchors.desk = [x, 1.1, z];
      const [cx, , cz] = toWorld(ws, -0.6, 0, 2.3, W, D);
      H.floor(cx, cz, { type: "chair", kind: st.gilt ? "fauteuil" : "dining", face: faceOf(ws) + 180 });
      deskTop(R, H, x, z, 0.78, { face: faceOf(ws) + 180, papers: 8, phone: false });
    }
  }
  H.floor(0, 0.3, { type: "rug", kind: st.gilt ? "tabriz" : "green", w: 3, d: 3.8, seed: 7 });
  const tro = R.s.trophies ?? st.trophies;
  for (const side of ["back", "right", "front", "left"]) {
    if (side === R.windowSide) continue;
    const L = H.len(side);
    if (side === "back") {
      if (st.bookcases !== 0) { H.wall(side, -L / 2 + 1.0, 0.24, { type: "bookcase", w: 1.5, h: 2.5, seed: 21 }); H.wall(side, L / 2 - 1.0, 0.24, { type: "bookcase", w: 1.5, h: 2.5, seed: 22 }); }
      H.wall(side, 0, 0.5, { type: "sofa", w: 1.8 });
      H.hang(side, 0, 2.4, { type: "portrait", w: 0.9, h: 1.15, seed: 12, kind: st.portraitKind || "uniform" });
    } else {
      H.wall(side, -L / 2 + 1.2, 0.5, { type: "armchair", kind: "wing", turn: 25 });
      H.wall(side, -L / 2 + 2.1, 0.35, { type: "table", kind: "side", w: 0.55, d: 0.45 });
      H.wall(side, L / 2 - 1.2, 0.35, { type: "cabinet", kind: "wardrobe", w: 1.2, h: 2.1 });
      if (tro) for (let i = 0; i < 5; i++) H.hang(side, -L / 2 + 1 + i * (L - 2) / 4, 2.9 + (i % 2) * 0.35, { type: "antlers" });
      else H.hang(side, 0, 2.1, { type: "painting", w: 1.1, h: 0.75, seed: 9 + L });
    }
  }
  if (st.icons) H.hang("back", -H.len("back") / 2 + 0.5, 2.1, { type: "icon", kind: "icon", seed: 2, power: 0.5 });
  if (st.crucifix) H.hang("back", 0, 3.3, { type: "icon", kind: "crucifix" });
  H.wall("front", H.len("front") / 2 - 0.6, 0.3, { type: "clock", kind: "longcase" });
  if (st.stove) H.wall("front", -H.len("front") / 2 + 0.9, 0.5, { type: "stove", kind: "tiled", lit: night, color: 0xd8d0c0 });
};

// the Kaiser's gilded study in the Neues Palais: bureau plat, fauteuils, console tables, girandoles
DRESS.palace_study = (R, H) => {
  const { W, D, night } = R;
  if (H.center("desk")) {
    const dz = -0.6;
    if (H.floor(0, dz, { type: "desk", kind: "bureau", w: 2.0, d: 1.0, face: 0 })) {
      R.anchors.desk = [0, 1.1, dz];
      H.floor(0, dz - 0.85, { type: "chair", kind: "fauteuil", color: 0x5a2420, face: 0 });
      deskTop(R, H, 0, dz, 0.78, { papers: 9, phone: false, files: true, lampKind: "student" });
      H.on(0.55, 0.78, dz + 0.2, { type: "papers", kind: "telegrams", n: 6, spread: 0.4, seed: 9 });
    }
  }
  H.floor(0, -0.2, { type: "rug", kind: "tabriz", w: 4.2, d: 5.2, seed: 4 });
  for (const side of ["back", "right", "front", "left"]) {
    if (side === R.windowSide) continue;
    const L = H.len(side);
    H.wall(side, 0, 0.26, { type: "table", kind: "console", w: 1.3, d: 0.45 });
    H.on(...toWorld(side, 0, 0.86, 0.26, W, D), { type: "candles", kind: "candelabra", power: night ? 1.4 : 0, face: faceOf(side) });
    H.hang(side, 0, 2.5, { type: side === "back" ? "portrait" : "mirror", w: 1.1, h: 1.5, seed: 5, kind: "uniform" });
    for (const s of [-1, 1]) H.wall(side, s * (L / 2 - 1.2), 0.45, { type: "chair", kind: "fauteuil", color: 0x5a2420, turn: s * 10 });
  }
  const ws = R.windowSide;
  if (ws) { const L = H.len(ws); H.wall(ws, L / 2 - 0.8, 0.9, { type: "globe" }); }
};

// gilded audience room / throne room / palace council chamber
DRESS.palace = (R, H) => {
  const { W, D, night } = R;
  H.floor(0, 0, { type: "rug", kind: "tabriz", w: Math.min(6, W - 4), d: Math.min(8, D - 3), seed: 8 });
  if (H.center("table") && R.st.councilTable) {
    if (H.floor(0, 0, { type: "table", kind: "long", w: D * 0.5, d: 1.5, cloth: 0x21402a, face: 90 })) {
      R.anchors.table = [0, 1.0, 0]; R.anchors.head = [0, 1.2, -D * 0.25 - 0.6];
      seatsRound(H, 0, 0, D * 0.5, true, Math.round(D * 0.5 / 0.85), { kind: "fauteuil", color: 0x5a2420, off: 1.05 });
    }
  } else if (H.center("desk")) {
    // a throne-like armchair on a low dais at the back, a small table before it
    const z = -D / 2 + 2.0;
    H.floor(0, z, { type: "chair", kind: "fauteuil", color: 0x6a1a18, face: 0 });
    H.floor(0, z + 1.1, { type: "table", kind: "side", w: 0.9, d: 0.6 });
    R.anchors.throne = [0, 1.2, z];
  }
  for (const side of ["back", "right", "front", "left"]) {
    if (side === R.windowSide) continue;
    const L = H.len(side);
    for (const u of [-L / 3, L / 3]) {
      H.wall(side, u, 0.26, { type: "table", kind: "console", w: 1.4 });
      H.hang(side, u, 2.8, { type: "mirror", w: 1.3, h: 2.2 });
      H.on(...toWorld(side, u, 0.86, 0.25, W, D), { type: "candles", kind: "candelabra", power: 0, face: faceOf(side) });
      for (const s of [-1, 1]) H.wall(side, u + s * 1.2, 0.45, { type: "chair", kind: "fauteuil", color: 0x5a2420 });
    }
    H.hang(side, 0, 3.2, { type: "portrait", w: 1.4, h: 1.9, seed: 6 + L, kind: R.st.portraitKind || "uniform" });
    H.wall(side, 0, 1.2, { type: "palm", h: 2.0 });
  }
};

DRESS.salon = (R, H) => {
  const { W, D, night } = R;
  if (H.center("table")) {
    if (H.floor(0, -0.3, { type: "table", kind: "plain", w: 2.4, d: 1.2, wood: "mahogany" })) {
      R.anchors.table = [0, 1.0, -0.3];
      H.on(0, 0.76, -0.3, { type: "papers", kind: "loose", n: 8, spread: 1.4, seed: 21 });
      for (const [x, z, f] of [[-0.7, -1.2, 0], [0.7, -1.2, 0], [-0.7, 0.6, 180], [0.7, 0.6, 180]]) H.floor(x, z, { type: "chair", kind: "fauteuil", color: 0x4a5a4a, gilt: false, face: f });
      if (night) H.on(0, 0.76, -0.3, { type: "candles", kind: "candelabra", power: 2.2, shadow: true });
    }
  }
  H.floor(0, 0, { type: "rug", kind: "tabriz", w: 3.4, d: 4.4, seed: 12 });
  for (const side of ["back", "right", "front", "left"]) {
    if (side === R.windowSide) continue;
    const L = H.len(side);
    H.wall(side, -L / 3, 0.5, { type: "sofa", kind: "settee", w: 1.8, color: 0x4a5a4a });
    H.hang(side, -L / 3, 2.5, { type: "mirror", w: 1.2, h: 1.6 });
    H.wall(side, L / 3, 0.26, { type: "table", kind: "console", w: 1.1 });
    H.hang(side, L / 3, 2.4, { type: "painting", w: 1.1, h: 0.8, seed: 13 + L });
    H.on(...toWorld(side, L / 3, 0.86, 0.25, W, D), { type: "clock", kind: "mantel", face: faceOf(side) });
  }
};

// Balkan government office: bare, high, plaster; chairs along the walls, shutters half closed
DRESS.balkan = (R, H) => {
  const { W, D, night } = R;
  if (H.center("desk")) {
    const ws = R.windowSide || "left";
    const dz = -D / 2 + 2.0;
    if (H.floor(0.8, dz, { type: "desk", kind: "writing", w: 1.5, d: 0.8, face: 0, wood: "walnut" })) {
      R.anchors.desk = [0.8, 1.1, dz];
      H.floor(0.8, dz - 0.75, { type: "chair", kind: "dining", color: 0x3a2a1c, face: 0 });
      deskTop(R, H, 0.8, dz, 0.78, { phone: false, papers: 4, lampKind: "student", power: night ? 2.6 : 0.0001 });
    }
  }
  H.floor(0.2, 0, { type: "rug", kind: "kilim", w: 2.4, d: 3.4, seed: 3 });
  // the empty chairs along the walls
  for (const side of ["right", "back", "front", "left"]) {
    if (side === R.windowSide) continue;
    const L = H.len(side);
    const n = Math.floor((L - 2) / 0.75);
    for (let i = 0; i < n; i++) H.wall(side, -L / 2 + 1.2 + i * 0.75, 0.32, { type: "chair", kind: "dining", color: 0x4a2a1c });
  }
  H.hang("back", -1.8, 2.8, { type: "portrait", w: 0.9, h: 1.2, seed: 5, kind: "uniform" });
  H.hang("back", -H.len("back") / 2 + 0.5, 2.3, { type: "icon", kind: "icon", seed: 3, power: night ? 0.6 : 0.2 });
  H.wall("front", H.len("front") / 2 - 0.8, 0.5, { type: "stove", kind: "tiled", color: 0xc8b89a, lit: false });
  H.wall("front", -H.len("front") / 2 + 0.6, 0.4, { type: "coatstand", coats: 1, hats: 2 });
  H.hang("right", 0, 2.1, { type: "staffmap", w: 1.5, kind: "balkans", seed: 14, board: false });
};

// cabinet room: a long baize table under hanging lamps
DRESS.cabinet = (R, H) => {
  const { W, D, night, st } = R;
  const L = Math.min(D - 3.2, st.tableLen ?? 6.4);
  if (H.center("table")) {
    if (H.floor(0, 0, { type: "table", kind: "long", w: L, d: 1.4, cloth: st.cloth ?? 0x21402a, face: 90, drop: 0.12 })) {
      R.anchors.table = [0, 1.0, 0]; R.anchors.head = [0, 1.2, -L / 2 - 0.55];
      seatsRound(H, 0, 0, L, true, Math.round(L / 0.8), { kind: "dining", color: 0x3a1a14, off: 0.98, endOff: 0.5 });
      const r = rng(4);
      for (let i = 0; i < Math.round(L / 0.8); i++) for (const sx of [-1, 1]) {
        const z = -L / 2 + (i + 0.5) * (L / Math.round(L / 0.8));
        if (r() < 0.8) H.on(sx * 0.42, 0.76, z, { type: "papers", kind: r() < 0.3 ? "stack" : "loose", n: 2 + Math.floor(r() * 3), spread: 0.3, seed: 30 + i * 2 + sx, face: sx > 0 ? -90 : 90 });
        if (r() < 0.35) H.on(sx * 0.3, 0.76, z + 0.2, { type: "inkwell", face: sx > 0 ? -90 : 90 });
      }
      H.on(0, 0.76, L * 0.2, { type: "bottles", kind: "water", n: 3 });
      const lamps = st.lamps ?? Math.max(1, Math.round(L / 3.2));
      for (let i = 0; i < lamps; i++) {
        const z = lamps === 1 ? 0 : -L / 2 + (i + 0.5) * (L / lamps);
        H.floor(0, z, { type: "pendant", kind: st.pendant || "oil", y: 1.95, drop: R.H - 2.2, power: night ? 5 : 0.0001, shadow: night && i === 0, swing: st.swing ?? 0 });
      }
      R.anchors.lamp = [0, 1.95, 0];
    }
  }
  H.hang("back", 0, 2.7, { type: "portrait", w: 1.1, h: 1.45, seed: st.portraitSeed ?? 5, kind: st.portraitKind || "uniform" });
  for (const side of ["right", "left", "front"]) {
    if (side === R.windowSide) continue;
    const Lw = H.len(side);
    if (side === "front") { H.wall(side, -Lw / 2 + 1.0, 0.3, { type: "clock", kind: "longcase" }); H.wall(side, Lw / 2 - 1.2, 0.35, { type: "cabinet", kind: "sideboard", w: 1.6 }); continue; }
    for (const u of [-Lw / 2 + 1.2, Lw / 2 - 1.2]) H.wall(side, u, 0.24, { type: "bookcase", w: 1.5, h: 2.4, glazed: true, seed: 40 + Math.round(u) });
    H.hang(side, 0, 2.3, { type: "staffmap", w: 2.0, kind: st.mapKind || "balkans", seed: 16 });
  }
  if (R.windowSide) { const Lw = H.len(R.windowSide); H.wall(R.windowSide, -Lw / 2 + 0.6, 0.5, { type: "flag", stand: true, flag: st.flag || "plain", colors: st.flagColors, pole: 2.4, w: 1.0, h: 0.7 }); }
};

// embassy / legation hall with packed trunks; the minister's study through the doors
DRESS.legation = (R, H) => {
  const { W, D, night } = R;
  const r = rng(9);
  // trunks and crates stacked by the entrance
  const piles = [[-W / 2 + 1.2, D / 2 - 1.4], [-W / 2 + 1.3, D / 2 - 2.6], [W / 2 - 1.3, D / 2 - 1.5], [W / 2 - 1.2, 0.8], [-W / 2 + 1.4, 0.2]];
  for (const [x, z] of piles) {
    const kinds = ["trunk", "domed", "trunk", "crate"];
    let y = 0;
    for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
      const k = kinds[Math.floor(r() * kinds.length)];
      const dx = (r() - 0.5) * 0.15, dz = (r() - 0.5) * 0.15, f = (r() - 0.5) * 30;
      if (k === "crate") { if (i === 0) H.floor(x + dx, z + dz, { type: "crate", size: 0.75, stencil: "K.u.K.\nGESANDTSCHAFT", face: f }); break; }
      if (i === 0) { if (!H.floor(x + dx, z + dz, { type: "trunk", kind: k, w: 0.95, face: f, color: [0x3a3a2a, 0x2a2a30, 0x4a3a28][i % 3] })) break; }
      else H.on(x + dx, y, z + dz, { type: "trunk", kind: "trunk", w: 0.85, face: f + 10, color: 0x3a2a20 });
      y += k === "domed" ? 0.0 : 0.55;
      if (k === "domed") break;
    }
  }
  H.floor(W / 2 - 1.1, D / 2 - 3.2, { type: "trunk", kind: "valise", face: 30 });
  H.floor(W / 2 - 1.5, D / 2 - 3.1, { type: "trunk", kind: "dispatch", face: -20 });
  // a rolled carpet leaning on the wall
  H.wall("right", -1.5, 0.3, { type: "crate", size: 0.5, stencil: "FRAGILE" });
  H.hang("back", -W / 2 + 1.4, 3.0, { type: "portrait", w: 1.0, h: 1.35, seed: 1, kind: "uniform" });
  H.wall("front", -1.8, 0.45, { type: "coatstand", coats: 2, hats: 2 });
  H.wall("left", 1.0, 0.25, { type: "bench", kind: "plain", w: 1.8 });
  H.hang("left", 1.0, 2.2, { type: "mirror", w: 0.9, h: 1.3 });
};

DRESS.telegraph = (R, H) => {
  const { W, D, night } = R;
  const ws = R.windowSide || "left";
  // operator's table under the window with the instruments
  {
    const [x, , z] = toWorld(ws, 0, 0, 0.5, W, D);
    if (H.floor(x, z, { type: "table", kind: "kitchen", w: 1.5, d: 0.7, face: faceOf(ws) })) {
      R.anchors.key = [x, 0.9, z];
      H.on(...toWorld(ws, -0.2, 0.76, 0.52, W, D), { type: "telegraph", face: faceOf(ws) + 180 });
      H.on(...toWorld(ws, 0.45, 0.76, 0.5, W, D), { type: "papers", kind: "telegrams", n: 5, spread: 0.3, face: faceOf(ws) + 180 });
      const [cx, , cz] = toWorld(ws, -0.1, 0, 1.1, W, D);
      H.floor(cx, cz, { type: "chair", kind: "kitchen", face: faceOf(ws) + 180 });
      if (night) H.on(...toWorld(ws, 0.55, 0.76, 0.35, W, D), { type: "oillamp", kind: "table", power: 2.4, shadow: true });
    }
  }
  // counter across the room with a grille
  if (H.center("counter")) H.floor(0, D / 2 - 1.6, { type: "counter", kind: "office", w: W - 1.4, face: 180 });
  H.wall("back", 0.6, 0.2, { type: "cabinet", kind: "pigeonholes", w: 1.6, h: 1.1, y: 0.9 });
  H.wall("back", 0.6, 0.3, { type: "table", kind: "side", w: 1.6, d: 0.45 });
  H.hang("back", -1.3, 2.3, { type: "clock", kind: "wall", r: 0.2, time: R.s.clockTime || "5:58" });
  H.hang("back", -1.4, 1.4, { type: "staffmap", w: 1.0, kind: "balkans", seed: 21, board: false });
  H.wall("right", 1.0, 0.45, { type: "stove", kind: "iron", lit: night, pipe: R.H - 1.0 });
  H.hang("right", -0.8, 1.6, { type: "phone", kind: "wall" });
  if (!night) H.floor(0, 0, { type: "pendant", kind: "enamel", y: R.H - 1.0, drop: 0.7, power: 0.0001 });
};

// field headquarters in a farmhouse: hearth, beams, a kitchen table covered in maps and telephones
DRESS.farmhouse = (R, H) => {
  const { W, D, night } = R;
  if (H.center("table")) {
    if (H.floor(0, 0, { type: "maptable", w: 2.2, d: 1.1, kind: "kitchen", map: "front", seed: 9 })) {
      R.anchors.table = [0, 1.0, 0];
      H.on(0.7, 0.9, -0.25, { type: "phone", kind: "field", face: -20 });
      H.on(-0.8, 0.9, 0.3, { type: "phone", kind: "field", face: 30 });
      H.on(-0.35, 0.9, -0.3, { type: "candles", kind: "bottle", n: 1, power: night ? 1.2 : 0 });
      if (night) H.on(0.35, 0.9, 0.25, { type: "oillamp", kind: "table", power: 2.6, shadow: true });
      for (const [x, z, f] of [[-0.6, -0.85, 0], [0.6, -0.85, 0], [0.5, 0.85, 180]]) H.floor(x, z, { type: "chair", kind: "kitchen", face: f });
      H.floor(-0.6, 0.85, { type: "chair", kind: "camp", face: 170 });
    }
  }
  H.wall("back", 0.8, 0.3, { type: "cabinet", kind: "dresser", w: 1.6, seed: 3 });
  H.hang("back", -1.8, 2.0, { type: "icon", kind: "crucifix" });
  H.hang("back", -0.9, 1.6, { type: "staffmap", w: 1.3, kind: "front", seed: 31, board: false });
  H.wall("left", -1.5, 0.3, { type: "bench", kind: "form", w: 1.6 });
  H.wall("front", 1.5, 0.35, { type: "crate", size: 0.7, stencil: "MUNITION" });
  H.wall("front", 2.3, 0.35, { type: "crate", kind: "ammo", size: 0.8 });
  H.wall("front", -1.2, 0.4, { type: "coatstand", coats: 3, hats: 1 });
  if (R.s.ruined || R.st.ruined) { H.wall("left", 1.2, 0.4, { type: "crate", size: 0.6 }); }
};

// headquarters map room in a requisitioned building
DRESS.hq = (R, H) => {
  const { W, D, night } = R;
  if (H.center("table")) {
    if (H.floor(0, 0, { type: "maptable", w: 2.8, d: 1.7, map: "front", seed: 5 })) {
      R.anchors.table = [0, 1.0, 0];
      const lamps = 2;
      for (let i = 0; i < lamps; i++) H.floor((i - 0.5) * 1.3, 0, { type: "pendant", kind: "enamel", y: 2.05, drop: R.H - 2.3, power: night ? 4.5 : 0.0001, shadow: night && i === 0 });
      R.anchors.lamp = [0, 2.05, 0];
    }
  }
  for (const side of ["back", "right", "front"]) {
    if (side === R.windowSide) continue;
    const L = H.len(side);
    H.hang(side, -L / 4, 2.1, { type: "staffmap", w: 2.2, kind: side === "back" ? "front" : "generic", seed: 3 + L });
    H.wall(side, L / 4, 0.4, { type: "table", kind: "trestle", w: 2.0, d: 0.75 });
    H.on(...toWorld(side, L / 4 - 0.5, 0.76, 0.45, W, D), { type: "phone", kind: "field", face: faceOf(side) });
    H.on(...toWorld(side, L / 4 + 0.3, 0.76, 0.4, W, D), { type: "typewriter", face: faceOf(side) + 180 });
    H.on(...toWorld(side, L / 4 + 0.8, 0.76, 0.45, W, D), { type: "papers", kind: "stack", seed: 3 });
    H.wall(side, L / 4 - 0.4, 0.95, { type: "chair", kind: "office", turn: 180 });
  }
  H.wall("front", -H.len("front") / 2 + 0.6, 0.35, { type: "cabinet", kind: "filing" });
  H.hang("front", 0, 2.6, { type: "clock", kind: "wall" });
};

DRESS.ward = (R, H) => {
  const { W, D, night, st } = R;
  const straw = R.s.straw ?? st.straw;
  const n = Math.floor((D - 3) / 1.6);
  const r = rng(12);
  for (const side of ["left", "right"]) {
    const L = H.len(side);
    for (let i = 0; i < n; i++) {
      const u = -L / 2 + 1.8 + i * 1.6;
      const occ = r() < (st.occupancy ?? 0.75);
      H.wall(side, u, straw ? 0.55 : 1.05, { type: "bed", kind: straw ? "straw" : "iron", occupied: occ, coat: !occ, turn: 90, blanket: [0x4e4a40, 0x5a5448, 0x3e3c36][i % 3] });
      if (!straw) H.wall(side, u + 0.72, 0.25, { type: "chair", kind: "kitchen" });
    }
  }
  H.floor(0, 0, { type: "table", kind: "kitchen", w: 1.4, d: 0.7 });
  H.on(0.2, 0.76, 0, { type: "basin", kind: "basin" });
  H.on(-0.4, 0.76, 0.1, { type: "bottles", kind: "water", n: 3 });
  H.floor(0, D / 2 - 2.5, { type: "stove", kind: "iron", lit: night, pipe: R.H - 1.0 });
  if (night) for (let i = 0; i < 2; i++) H.floor(0, -D / 4 + i * D / 2, { type: "oillamp", kind: "hanging", y: 2.4, drop: R.H - 2.6, power: 2.6, shadow: i === 0 });
  H.wall("back", 0, 0.5, { type: "screen", panels: 3 });
  if (R.s.school ?? st.school) H.hang("back", 0, 1.9, { type: "blackboard", w: 2.0, text: "Mektep" });
  else H.hang("back", 0, 2.6, { type: "icon", kind: st.emblem || "crucifix" });
};

DRESS.cafe = (R, H) => {
  const { W, D, night, st } = R;
  const r = rng(5);
  const turkish = R.s.kahvehane ?? st.kahvehane;
  if (turkish) {
    for (const side of ["back", "right", "left"]) {
      if (side === R.windowSide) continue;
      const L = H.len(side);
      H.wall(side, 0, 0.45, { type: "sofa", kind: "divan", w: Math.min(4, L - 1.5), color: [0x6a2a22, 0x2a3a4a][side === "back" ? 0 : 1] });
    }
    for (let i = 0; i < 4; i++) {
      const x = -W / 4 + (i % 2) * W / 2, z = -D / 4 + Math.floor(i / 2) * D / 2.4;
      if (H.floor(x, z, { type: "table", kind: "side", w: 0.5, d: 0.5, h: 0.45 })) {
        H.on(x, 0.45, z, { type: "bottles", kind: "tea", n: 2 + (i % 2) });
        for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; H.floor(x + Math.cos(a) * 0.65, z + Math.sin(a) * 0.65, { type: "chair", kind: "stool" }); }
      }
    }
    H.wall("back", H.len("back") / 2 - 1.2, 0.6, { type: "nargile" });
    H.wall("right", -1.5, 0.45, { type: "samovar", y: 0.9 });
    H.wall("right", -1.5, 0.35, { type: "table", kind: "side", w: 0.9, d: 0.5, h: 0.9 });
    H.hang("back", 0, 2.4, { type: "icon", kind: "levha", w: 0.9, seed: 3 });
    for (let i = 0; i < 2; i++) H.floor((i - 0.5) * 2.5, 0, { type: "oillamp", kind: "hanging", y: 2.3, drop: R.H - 2.5, power: night ? 2.4 : 0.0001 });
    return;
  }
  // European café: bar, marble tables and bentwood chairs, mirrors, globes
  H.wall("right", 0, 0.45, { type: "counter", kind: "bar", w: Math.min(4, D - 2.5), turn: 0 });
  for (let i = 0; i < 6; i++) {
    const x = -W / 2 + 1.6 + (i % 2) * 1.9, z = -D / 2 + 1.5 + Math.floor(i / 2) * 1.9;
    if (H.floor(x, z, { type: "table", kind: "cafe", w: 0.7 })) {
      for (let k = 0; k < 2 + (i % 2); k++) { const a = k * 2.4 + i * 0.7; H.floor(x + Math.cos(a) * 0.62, z + Math.sin(a) * 0.62, { type: "chair", kind: "bentwood", face: -a / Math.PI * 180 - 90 }); }
      if (r() < 0.6) H.on(x, 0.74, z, { type: "bottles", kind: r() < 0.5 ? "wine" : "water", n: 2, seed: i });
    }
  }
  H.hang("back", 0, 2.4, { type: "mirror", w: 2.2, h: 1.3, crest: false });
  H.hang("left", -1.2, 2.6, { type: "clock", kind: "station", r: 0.3 });
  H.wall("front", -H.len("front") / 2 + 0.6, 0.4, { type: "coatstand", coats: 2, hats: 3 });
  for (let i = 0; i < 3; i++) H.floor(-W / 2 + 2.5 + i * 1.8, -0.3, { type: "pendant", kind: "opal", y: 2.6, drop: R.H - 2.8, power: night ? 3 : 0.0001 });
};

DRESS.bedroom = (R, H) => {
  const { W, D, night, st } = R;
  const ws = R.windowSide || "left";
  const opp = { left: "right", right: "left", back: "front", front: "back" }[ws];
  H.wall(opp, -0.5, 1.05, { type: "bed", kind: "camp", turn: 90, blanket: 0x3e3a34 });
  H.wall("back", 0.9, 0.4, { type: "table", kind: "writing", w: 1.1, d: 0.6 });
  if (H.wall("back", 0.9, 1.0, { type: "chair", kind: "dining", turn: 180 })) R.anchors.desk = [0.9, 1.0, -D / 2 + 0.4];
  H.on(...toWorld("back", 0.6, 0.76, 0.35, W, D), { type: "candles", kind: "sticks", n: 1, power: night ? 1.8 : 0, shadow: night });
  H.on(...toWorld("back", 1.1, 0.76, 0.4, W, D), { type: "papers", kind: "loose", n: 3, spread: 0.3 });
  H.wall("front", 1.0, 0.3, { type: "basin", kind: "stand" });
  H.hang("back", -1.2, 2.0, { type: "icon", kind: st.icons === false ? "crucifix" : "icon", seed: 5, power: night ? 0.6 : 0 });
  H.hang("back", -0.6, 1.9, { type: "portrait", w: 0.3, h: 0.4, seed: 17, kind: "lady", frame: "black" });
  H.hang("back", 0.9, 1.9, { type: "portrait", w: 0.35, h: 0.45, seed: 18, kind: "civil", frame: "black" });
  H.wall("front", -1.1, 0.35, { type: "cabinet", kind: "wardrobe", w: 1.1, h: 2.0 });
  H.floor(0, 0.3, { type: "rug", kind: "green", w: 1.8, d: 2.4, seed: 21 });
};

DRESS.schoolroom = (R, H) => {
  const { W, D, night } = R;
  H.hang("back", 0, 1.6, { type: "blackboard", w: 2.4, text: R.s.chalk || "" });
  H.hang("back", -W / 2 + 1.2, 2.2, { type: "staffmap", w: 1.3, kind: "europe", seed: 40, board: false });
  if (H.center("desk")) { H.floor(1.5, -D / 2 + 1.5, { type: "desk", kind: "plain", w: 1.3, d: 0.7, face: 0 }); H.floor(1.5, -D / 2 + 0.9, { type: "chair", kind: "kitchen", face: 0 }); R.anchors.desk = [1.5, 1.0, -D / 2 + 1.5]; }
  if (R.s.desks !== false) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) H.floor(-2 + c * 1.9, -D / 2 + 3.4 + r * 1.2, { type: "bench", kind: "form", w: 1.4, face: 180 });
  H.wall("right", 1.5, 0.5, { type: "stove", kind: "iron", lit: night, pipe: R.H - 1.0 });
  H.hang("back", W / 2 - 1.1, 2.4, { type: "icon", kind: "crucifix" });
  if (night) H.floor(0, 0, { type: "oillamp", kind: "hanging", y: 2.3, drop: R.H - 2.5, power: 3 });
};

DRESS.cellar = (R, H) => {
  const { W, D, night, st } = R;
  if (R.s.crypt ?? st.crypt) {
    // two coffins on biers, tall candlesticks at their heads, an altar cross
    for (const s of [-1, 1]) {
      H.floor(s * 0.75, -0.6, { type: "coffin", draped: s < 0, face: 0 });
      H.floor(s * 0.75, -1.9, { type: "candles", kind: "candelabra", n: 3, power: 1.6, scale: 1.4, force: true });
    }
    H.wall("back", 0, 0.4, { type: "table", kind: "side", w: 1.2, d: 0.5, cloth: 0xd8d2c2, drop: 0.5 });
    H.on(...toWorld("back", 0, 0.76, 0.4, R.W, R.D), { type: "candles", kind: "sticks", n: 2, power: 1.0 });
    H.hang("back", 0, 1.9, { type: "icon", kind: "crucifix" });
    return;
  }
  if (H.center("table")) {
    if (H.floor(0, 0, { type: "table", kind: "plain", w: 1.8, d: 1.0, cloth: 0x8a2a22, drop: 0.35 })) {
      R.anchors.table = [0, 1.0, 0];
      H.on(0.3, 0.76, 0, { type: "samovar" });
      H.on(-0.3, 0.76, 0.1, { type: "bottles", kind: "wine", n: 2 });
      H.on(-0.1, 0.76, -0.2, { type: "candles", kind: "candelabra", power: 2.0, shadow: true });
      for (const [x, z, f] of [[-0.6, -0.8, 0], [0.6, -0.8, 0], [0, 0.8, 180]]) H.floor(x, z, { type: "chair", kind: "dining", face: f });
    }
  }
  H.floor(0, 0, { type: "rug", kind: "persian", w: 2.6, d: 3.2, seed: 31 });
  H.wall("back", 1.2, 0.35, { type: "cabinet", kind: "sideboard", w: 1.4 });
  H.wall("left", 0, 0.5, { type: "sofa", w: 1.8, color: 0x3a1a14 });
};

DRESS.corridor = (R, H) => {
  const { W, D, night } = R;
  H.floor(0, 0, { type: "rug", kind: "tabriz", w: Math.min(1.4, W - 1.2), d: D - 2, seed: 41 });
  const n = Math.max(2, Math.round(D / 5));
  for (let i = 0; i < n; i++) {
    const u = -D / 2 + (i + 0.5) * D / n;
    for (const side of ["left", "right"]) {
      if (!H.free(side, u, 0.4, 2.5)) continue;
      H.hang(side, u, 2.3, { type: "sconce", kind: "shade", power: night ? 1.4 : 0, light: night && (i + (side === "left" ? 0 : 1)) % 2 === 0, range: 5 });
      H.wall(side, u + 1.0, 0.3, { type: "chair", kind: "fauteuil", color: 0x5a2420 });
    }
  }
};
