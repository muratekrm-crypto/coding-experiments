// The plaques and the Staff Party at the Pass (docs/SPEC.md, "Achievements":
// plaques at the Pass; "Economy": the Staff Party Fund decorates the ending).
//
// The plaque board's plates are in the Pass's own model, dull and empty
// (render/pass.ts); a plaque earned is a polished brass plate over its place,
// a badge a cherry medallion. All of them are made once; those held are drawn.
// The decorations the fund puts up (models: partymodel.ts) are made once too,
// what is of one material in one mesh, in the order they go up, drawn as far
// as they are up: bunting along a gantry across the Pass, balloons tied to the
// service bell, string lights along the ticket rail, a banner hung from the
// gantry, a plain cake on the Time Clock, new records in the jukebox, confetti
// that falls when the bell is rung, and a mirror ball on the gantry that turns
// slowly and throws soft lights on the glaze. Everything follows the rules'
// state each frame; nothing here decides anything. With reduced motion the
// ball and its lights do not turn and the confetti is already down.
//
// The ending is seen from the bell: the hand comes down to the rim across the
// hole, straight on past the bell and the back of the Pass, and fills a
// corridor about 15 degrees either side of that line, from the far side of
// the donut up past the top of the view (render/ending.ts). Nothing stands in
// it: the gantry crosses the Pass over the way to the bell, overhead or
// behind a player ringing it; the balloons drift off to one side; and the
// lights sit low on the rail, under the line of sight.

import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, GLSL3, Group, LinearFilter, Matrix4, Mesh, RawShaderMaterial, SRGBColorSpace, Vector3, type IUniform } from 'three';
import { ACHIEVEMENTS } from '../content/achievements.ts';
import { PARTY } from '../content/party.ts';
import { passProp, type PassProp } from '../content/pass.ts';
import { t } from '../i18n/index.ts';
import { R_MAJOR, R_TUBE, surfaceFrame, surfacePoint } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder, linearRgb } from './build.ts';
import { HEADER, LIGHTING, TORUS } from './glsl.ts';
import { Making } from './making.ts';
import { BALL_AT, BALL_Z, BUTTER, CHERRY, COLOURS, PINK, WHITE, ballChain, balloons, bannerBack, bannerFrame, bannerFront, bannerRopes, bunting, cake, gantry, mirrorBall, platesModel, prng, records, stringLights } from './partymodel.ts';
import { wrapOnto } from './pass.ts';
import { FONT_DISPLAY, fontOf } from './signs.ts';
import { makeSolidMaterial } from './solid.ts';

/** The decorations, by id (content/party.ts). */
const DECO = (id: string): number => PARTY.findIndex((p) => p.id === id);
const CONFETTI = DECO('confetti');
const BANNER = DECO('banner');
const MIRROR_BALL = DECO('mirrorBall');

/**
 * The banner's canvas, px, and its lettering: one size, never smaller to fit (LOC-011); the words have the
 * canvas less 20 px each side. tests/content/signfit.test.ts checks both languages' words fit.
 */
export const BANNER_PX = { w: 512, h: 96 } as const;
export const bannerType = (h: number) => ({ style: '800', family: FONT_DISPLAY, size: Math.floor(h * 0.62) }) as const;
export const bannerRoom = (w: number): number => w - 40;

/** Radians a second the ball turns. */
const BALL_SPIN = 0.4;

/** Confetti: pieces, where they come down (Pass metres) and how widely, and when they start after the bell. */
const CONFETTI_N = 180;
const CONFETTI_AT = [0.2, -1.3] as const;
const CONFETTI_RADIUS = 3.2;
export const CONFETTI_START = 0.4;
const CONFETTI_COLOURS = [...COLOURS, WHITE];

/** The anchor of a Pass prop on the donut. */
function anchor(p: PassProp): [number, number, number] {
  return [p.x / R_MAJOR, p.y / R_TUBE, p.facing];
}

/** The corners of a piece of confetti, along and across it. */
const CORNERS: readonly number[] = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];

/** One piece of confetti: where it lands, its frame there, and how it falls. */
interface Piece {
  land: Vector3;
  tu: Vector3;
  tv: Vector3;
  n: Vector3;
  a: number;
  b: number;
  spin: number;
  height: number;
  delay: number;
  speed: number;
  sway: number;
  freq: number;
  phase: number;
}

/** Confetti that falls over the Pass when the bell is rung, and stays where it lands. */
class Confetti {
  readonly mesh: Mesh;
  private readonly pieces: Piece[] = [];
  private readonly pos: Float32Array;
  private readonly attr: BufferAttribute;
  /** Every piece is down (and drawn there): nothing more to move. */
  private down = false;
  /** Pieces in the air as last set (thrown and not yet landed), for the tests. */
  aloft = 0;
  /** How long the whole fall takes, seconds from its start. */
  readonly lasts: number;

  constructor(material: RawShaderMaterial) {
    const rnd = prng(0xc0ffee);
    const f = new Float64Array(9);
    const p = new Float64Array(3);
    let lasts = 0;
    const col: number[] = [];
    for (let i = 0; i < CONFETTI_N; i++) {
      const r = CONFETTI_RADIUS * Math.sqrt(rnd());
      const th = rnd() * Math.PI * 2;
      const u = (CONFETTI_AT[0] + Math.cos(th) * r) / R_MAJOR;
      const v = (CONFETTI_AT[1] + Math.sin(th) * r) / R_TUBE;
      surfacePoint(u, v, 0.006, p);
      surfaceFrame(u, v, f);
      const piece: Piece = {
        land: new Vector3(p[0], p[1], p[2]),
        tu: new Vector3(f[0], f[1], f[2]),
        tv: new Vector3(f[3], f[4], f[5]),
        n: new Vector3(f[6], f[7], f[8]),
        a: 0.014 + rnd() * 0.006,
        b: 0.009 + rnd() * 0.004,
        spin: rnd() * Math.PI * 2,
        height: 2.3 + rnd() * 1.0,
        delay: rnd() * 1.4,
        speed: 0.45 + rnd() * 0.2,
        sway: 0.08 + rnd() * 0.08,
        freq: 1.6 + rnd(),
        phase: rnd() * Math.PI * 2,
      };
      this.pieces.push(piece);
      lasts = Math.max(lasts, piece.delay + piece.height / piece.speed);
      const [cr, cg, cb] = linearRgb(CONFETTI_COLOURS[Math.floor(rnd() * CONFETTI_COLOURS.length)]);
      for (let k = 0; k < 6; k++) col.push(cr, cg, cb, 0.25);
    }
    this.lasts = lasts;
    const g = new BufferGeometry();
    this.pos = new Float32Array(CONFETTI_N * 18);
    this.attr = new BufferAttribute(this.pos, 3);
    g.setAttribute('position', this.attr);
    const nor = new Float32Array(CONFETTI_N * 18);
    for (let i = 0; i < CONFETTI_N; i++) {
      const n = this.pieces[i].n;
      for (let k = 0; k < 6; k++) nor.set([n.x, n.y, n.z], i * 18 + k * 3);
    }
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(CONFETTI_N * 12), 2));
    this.mesh = new Mesh(g, material);
    this.mesh.visible = false;
  }

  /** Start again: nothing has fallen. */
  reset(): void {
    this.down = false;
  }

  /**
   * `t` seconds since the fall began (anything past its end, or reduced motion: all down). Once down it stays
   * down until reset, so reduced motion turned off again mid-fall does not throw it back up.
   */
  set(t: number): void {
    const done = t >= this.lasts || this.down;
    if (done && this.down) return;
    this.aloft = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const pc = this.pieces[i];
      const ft = t - pc.delay;
      let h = 0;
      let sway = 0;
      let spin = pc.spin + 2.5 * (pc.height / pc.speed);
      let flat = 1;
      if (!done && ft < 0) {
        // not thrown yet: nothing to draw
        this.pos.fill(0, i * 18, i * 18 + 18);
        continue;
      }
      if (!done && ft < pc.height / pc.speed) {
        this.aloft++;
        h = pc.height - pc.speed * ft;
        sway = pc.sway * Math.sin(pc.freq * ft + pc.phase) * Math.min(1, h / 0.3);
        spin = pc.spin + 2.5 * ft;
        flat = 0.25 + 0.75 * Math.abs(Math.cos(3.1 * ft + pc.phase));
      }
      const cx = pc.land.x + pc.n.x * h + pc.tu.x * sway;
      const cy = pc.land.y + pc.n.y * h + pc.tu.y * sway;
      const cz = pc.land.z + pc.n.z * h + pc.tu.z * sway;
      const c = Math.cos(spin);
      const s = Math.sin(spin);
      const ax = (pc.tu.x * c + pc.tv.x * s) * pc.a;
      const ay = (pc.tu.y * c + pc.tv.y * s) * pc.a;
      const az = (pc.tu.z * c + pc.tv.z * s) * pc.a;
      const bx = (pc.tv.x * c - pc.tu.x * s) * pc.b * flat;
      const by = (pc.tv.y * c - pc.tu.y * s) * pc.b * flat;
      const bz = (pc.tv.z * c - pc.tu.z * s) * pc.b * flat;
      const o = i * 18;
      for (let k = 0; k < 6; k++) {
        const sa = CORNERS[k * 2];
        const sb = CORNERS[k * 2 + 1];
        this.pos[o + k * 3] = cx + sa * ax + sb * bx;
        this.pos[o + k * 3 + 1] = cy + sa * ay + sb * by;
        this.pos[o + k * 3 + 2] = cz + sa * az + sb * bz;
      }
    }
    this.attr.needsUpdate = true;
    this.down = done;
  }
}

/** How many soft lights the mirror ball throws on the glaze in each ring, and how far off each ring lies, metres. */
const RINGS: readonly (readonly [number, number])[] = [[7, 1.7], [9, 3.1], [9, 5], [7, 7.6]];
const LIGHT_TINTS: readonly string[] = ['#FFE9C4', '#FF9CCB', '#FFD070', '#8FE6D2', '#B9C8FF'];

const LIGHTS_VERT = /* glsl */ `
${HEADER}
${TORUS}
in vec3 position;           // across the light's round, -1..1, and how far it is from under the ball, metres
in vec4 aLight;             // its way round, its size, its strength, which tint
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uTurn;
uniform vec3 uTints[${LIGHT_TINTS.length}];
out vec2 vP;
out vec3 vLight;
out vec3 vWorld;
void main() {
  float a = aLight.x + uTurn;
  float far = position.z;
  vec2 way = vec2(cos(a), sin(a));
  // a round of light lies the longer the flatter it falls
  float drawn = aLight.y * sqrt(1.0 + far * far * ${(1 / (BALL_Z * BALL_Z)).toFixed(4)});
  vec2 at = vec2(${BALL_AT[0].toFixed(3)}, ${BALL_AT[1].toFixed(3)}) + way * (far + position.x * drawn) + vec2(-way.y, way.x) * (position.y * aLight.y);
  vWorld = torusPos(at.x / R_MAJOR, at.y / R_TUBE, 0.012);
  vP = position.xy;
  vLight = uTints[int(aLight.w)] * aLight.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const LIGHTS_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vP;
in vec3 vLight;
in vec3 vWorld;
out vec4 fragColor;
void main() {
  float r = 1.0 - min(dot(vP, vP), 1.0);
  float near = 1.0 - smoothstep(24.0, 60.0, length(uCamPos - vWorld));
  fragColor = vec4(finalizeAdd(vLight * (r * r * near)), 1.0);
}
`;

/** The mirror ball's lights on the glaze round the Pass: soft rounds that go round with it. */
class BallLights {
  readonly mesh: Mesh;
  private readonly turn: IUniform<number> = { value: 0 };

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    const rnd = prng(0x11645);
    const pos: number[] = [];
    const at: number[] = [];
    const idx: number[] = [];
    for (const [n, far] of RINGS) {
      for (let k = 0; k < n; k++) {
        const o = pos.length / 3;
        const a = ((k + 0.5 * rnd()) / n) * Math.PI * 2;
        const d = far * (0.86 + 0.28 * rnd());
        const size = (0.13 + 0.05 * rnd()) * Math.sqrt(1 + (d / BALL_Z) ** 2);
        const strong = 0.2 / (1 + (d / 6) ** 2);
        const tint = Math.floor(rnd() * LIGHT_TINTS.length);
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          pos.push(x, y, d);
          at.push(a, size, strong, tint);
        }
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aLight', new BufferAttribute(new Float32Array(at), 4));
    g.setIndex(idx);
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: LIGHTS_VERT,
      fragmentShader: LIGHTS_FRAG,
      uniforms: { ...shared, uTurn: this.turn, uTints: { value: LIGHT_TINTS.map((c) => new Vector3(...linearRgb(c))) } },
      defines: hdr ? { HDR_TARGET: 1 } : {},
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.mesh = new Mesh(g, mat);
  }

  set(turn: number): void {
    this.turn.value = turn;
  }
}

/** Models of one material in one mesh, in the order they go up: drawn as far as they are up. */
class Row {
  readonly mesh: Mesh;
  /** Triangles' corners up to the end of each decoration of the table's order. */
  private readonly ends: number[] = [];
  private readonly making: Making;
  private up = -1;

  /** `parts`: each with the decoration (its place in the table) it belongs to, in that order. */
  constructor(material: RawShaderMaterial, making: Making, parts: readonly (readonly [string, () => MeshBuilder])[]) {
    this.making = making;
    const ends = this.ends;
    this.mesh = new Mesh(making.geo(function* () {
      const made: MeshBuilder[] = [];
      for (let i = 0; i < parts.length; i++) {
        made.push(parts[i][1]());
        yield;
      }
      let n = 0;
      let k = 0;
      for (let i = 0; i < PARTY.length; i++) {
        for (; k < parts.length && parts[k][0] === PARTY[i].id; k++) n += made[k].idx.length;
        ends.push(n);
      }
      return MeshBuilder.join(made);
    }), material);
  }

  /** The first `n` decorations are up. */
  show(n: number): void {
    const m = this.mesh;
    m.visible = n > 0;
    if (!m.visible) return;
    this.making.need(m.geometry);
    if (n === this.up || this.ends.length === 0) return;
    this.up = n;
    m.geometry.setDrawRange(0, this.ends[Math.min(n, this.ends.length) - 1]);
  }
}

/** The plaque board's plates: all of them made once, and drawn those that are held. */
export class Plates {
  readonly mesh: Mesh;
  /** Where each plate's corners begin and end in `all`, which has the whole board's; what is drawn is gathered from it. */
  private readonly from: number[] = [];
  private readonly to: number[] = [];
  private all: ArrayLike<number> = [];
  private readonly making: Making;

  constructor(material: RawShaderMaterial, making: Making, lay: (b: MeshBuilder) => MeshBuilder) {
    this.making = making;
    this.mesh = new Mesh(making.geo(() => {
      const { b, ends } = platesModel();
      // (a builder's geometry has its triangles last made first)
      const n = b.idx.length;
      for (let i = 0; i < ends.length; i++) {
        this.from.push(n - ends[i] * 3);
        this.to.push(n - (i > 0 ? ends[i - 1] * 3 : 0));
      }
      const g = lay(b).geometry();
      this.all = g.index!.array.slice();
      return g;
    }), material);
    this.mesh.visible = false;
  }

  /** These are held: at what it costs to copy their numbers. */
  show(held: readonly boolean[]): void {
    let any = false;
    for (let i = 0; i < held.length; i++) any ||= held[i];
    this.mesh.visible = any;
    if (!any) return;
    this.making.need(this.mesh.geometry);
    const index = this.mesh.geometry.index;
    if (index === null) return;
    let n = 0;
    for (let i = 0; i < held.length; i++) {
      if (held[i]) for (let k = this.from[i]; k < this.to[i]; k++) index.array[n++] = this.all[k];
    }
    index.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, n);
  }

  get ready(): boolean {
    return this.all.length > 0;
  }
}

export class PartyView {
  readonly group = new Group();
  private readonly solid: RawShaderMaterial;
  private readonly twoSided: RawShaderMaterial;
  private readonly bannerMat: RawShaderMaterial;
  private readonly canvas: HTMLCanvasElement;
  private readonly texture: CanvasTexture;
  private readonly plates: Plates;
  /** The plates shown are to be gathered again whatever they were gathered for (another shift, or only now made). */
  private platesOld = true;
  /** The decorations that are plain solids, and those of cloth seen from both sides. */
  private readonly solids: Row;
  private readonly cloths: Row;
  private readonly banner: Mesh;
  private readonly ball: Mesh;
  private readonly lights: BallLights;
  private readonly making: Making;
  /** Where the ball hangs and how it stands before it turns. */
  private readonly ballStand = new Matrix4();
  private turn = 0;
  private readonly confetti: Confetti;
  private readonly held: boolean[] = ACHIEVEMENTS.map(() => false);

  constructor(shared: Record<string, IUniform>, hdr: boolean, making: Making = new Making(true)) {
    this.making = making;
    this.solid = makeSolidMaterial(shared, hdr);
    this.twoSided = makeSolidMaterial(shared, hdr, { doubleSide: true });
    this.canvas = document.createElement('canvas');
    this.canvas.width = BANNER_PX.w;
    this.canvas.height = BANNER_PX.h;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    this.bannerMat = makeSolidMaterial(shared, hdr, { map: this.texture });
    this.redraw();

    const wrapPass = (b: MeshBuilder): MeshBuilder => {
      wrapOnto(b, 0, 0, 0);
      return b;
    };
    const wrapProp = (b: MeshBuilder, id: PassProp['id']): MeshBuilder => {
      const [u, v, f] = anchor(passProp(id));
      wrapOnto(b, u, v, f);
      return b;
    };
    const wrapBanner = (b: MeshBuilder): MeshBuilder => {
      const [mx, my, facing] = bannerFrame();
      wrapOnto(b, mx / R_MAJOR, my / R_TUBE, facing);
      return b;
    };
    this.solids = new Row(this.solid, making, [
      ['bunting', () => wrapPass(gantry())],
      ['balloons', () => wrapPass(balloons())],
      ['stringLights', () => wrapProp(stringLights(), 'rail')],
      ['banner', () => wrapBanner(bannerRopes())],
      ['cake', () => wrapProp(cake(), 'clock')],
      ['jukebox', () => wrapProp(records(), 'jukebox')],
      ['mirrorBall', () => wrapPass(ballChain())],
    ]);
    this.cloths = new Row(this.twoSided, making, [
      ['bunting', () => wrapPass(bunting())],
      ['banner', () => wrapBanner(bannerBack())],
    ]);
    this.banner = new Mesh(making.geo(() => wrapBanner(bannerFront())), this.bannerMat);
    // the ball is made round its centre, then put there: it turns about the donut's normal
    this.ball = new Mesh(making.geo(mirrorBall), this.solid);
    this.lights = new BallLights(shared, hdr);
    {
      const p = new Float64Array(3);
      const f = new Float64Array(9);
      const u = BALL_AT[0] / R_MAJOR;
      const v = BALL_AT[1] / R_TUBE;
      surfacePoint(u, v, BALL_Z, p);
      surfaceFrame(u, v, f);
      this.ballStand.set(f[0], f[3], f[6], p[0], f[1], f[4], f[7], p[1], f[2], f[5], f[8], p[2], 0, 0, 0, 1);
      this.placeBall();
    }
    this.plates = new Plates(this.solid, making, (b) => wrapProp(b, 'plaques'));
    this.confetti = new Confetti(this.twoSided);
    this.group.add(this.plates.mesh, this.solids.mesh, this.cloths.mesh, this.banner, this.ball, this.lights.mesh, this.confetti.mesh);
    for (const m of this.group.children) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      m.renderOrder = 3;
    }
  }

  /** The banner's lettering, in the language of the moment (fonts arrived, or the language changed). */
  redraw(): void {
    const g = this.canvas.getContext('2d');
    if (!g) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = BUTTER;
    g.fillRect(0, 0, w, h);
    // a scalloped cherry edge top and bottom
    g.fillStyle = CHERRY;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * w;
      const x1 = ((i + 1) / n) * w;
      g.beginPath();
      g.moveTo(x0, 0);
      g.lineTo(x1, 0);
      g.lineTo((x0 + x1) / 2, h * 0.12);
      g.fill();
      g.beginPath();
      g.moveTo(x0, h);
      g.lineTo(x1, h);
      g.lineTo((x0 + x1) / 2, h * 0.88);
      g.fill();
    }
    // the words, piped in icing: pink first, then white over it
    const text = t('party.bannerText');
    g.font = fontOf(bannerType(h));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = PINK;
    g.lineWidth = 9;
    g.strokeText(text, w / 2, h / 2 + 2);
    g.fillStyle = WHITE;
    g.fillText(text, w / 2, h / 2 + 2);
    this.texture.needsUpdate = true;
  }

  /** The shift drawn last, and the decorations up on it then. */
  private upFor: Sim | null = null;
  private up = 0;

  /** A new world, or a shift loaded: the plates are gathered again, the confetti waits for its bell. */
  reset(): void {
    this.platesOld = true;
    this.confetti.reset();
    this.upFor = null;
  }

  /**
   * Every frame: the plates for what is held, the decorations up so far, the
   * ball's turn and the confetti's fall. `sinceBell` is seconds since the bell
   * (-1 before it, Infinity for an ending not staged here).
   */
  update(sim: Sim, sinceBell: number, dt: number, reducedMotion: boolean): void {
    const s = sim.s;
    let changed = this.platesOld;
    for (let i = 0; i < this.held.length; i++) {
      const on = s.ach[i] !== 0;
      if (this.held[i] !== on) {
        this.held[i] = on;
        changed = true;
      }
    }
    if (changed) {
      this.plates.show(this.held);
      this.platesOld = this.plates.mesh.visible && !this.plates.ready;
    }
    this.solids.show(s.party);
    this.cloths.show(s.party);
    this.banner.visible = s.party > BANNER;
    if (this.banner.visible) this.making.need(this.banner.geometry);
    this.ball.visible = s.party > MIRROR_BALL;
    this.lights.mesh.visible = this.ball.visible;
    if (this.ball.visible) this.making.need(this.ball.geometry);
    // a decoration that goes up on this shift (not those up already when it was first drawn)
    if (sim === this.upFor && s.party > this.up) saw('decoration', s.party - this.up);
    this.upFor = sim;
    this.up = s.party;
    if (this.ball.visible && !reducedMotion) {
      this.turn = (this.turn + dt * BALL_SPIN) % (Math.PI * 2);
      this.placeBall();
    }
    // confetti is for the ending: none before the bell, and only if it was up to throw
    const show = CONFETTI >= 0 && s.party > CONFETTI && sinceBell >= 0;
    this.confetti.mesh.visible = show;
    if (show) this.confetti.set(reducedMotion || !Number.isFinite(sinceBell) ? Infinity : sinceBell - CONFETTI_START);
  }

  /**
   * Test builds: how many decorations are up and drawn, whether any confetti is drawn and how many pieces are
   * still falling, how far the mirror ball hangs from the middle of the Pass (metres, from the world matrix
   * the shader draws with) and how far it has turned (radians).
   */
  probe(): { shown: number; plates: number; confettiShown: boolean; confettiAloft: number; ballFromPass: number; ballTurn: number } {
    // (the confetti is no mesh of its own until the bell)
    const shown = this.up - (this.up > CONFETTI ? 1 : 0);
    const pad = new Float64Array(3);
    surfacePoint(0, 0, 0, pad);
    const e = this.ball.matrixWorld.elements;
    const ballFromPass = Math.hypot(e[12] - pad[0], e[13] - pad[1], e[14] - pad[2]);
    const confettiAloft = this.confetti.mesh.visible ? this.confetti.aloft : 0;
    return { shown, plates: this.held.filter(Boolean).length, confettiShown: this.confetti.mesh.visible, confettiAloft, ballFromPass, ballTurn: this.turn };
  }

  /** The ball, turned about its own axis, on its chain; its lights with it. */
  private placeBall(): void {
    _r.makeRotationZ(this.turn);
    this.ball.matrix.copy(this.ballStand).multiply(_r);
    // the scene does not update world matrices by itself (renderer.ts): what is drawn is matrixWorld
    this.ball.matrixWorld.copy(this.ball.matrix);
    this.lights.set(this.turn);
  }

  dispose(): void {
    for (const m of this.group.children) (m as Mesh).geometry.dispose();
    (this.lights.mesh.material as RawShaderMaterial).dispose();
    this.solid.dispose();
    this.twoSided.dispose();
    this.bannerMat.dispose();
    this.texture.dispose();
  }
}

const _r = new Matrix4();
