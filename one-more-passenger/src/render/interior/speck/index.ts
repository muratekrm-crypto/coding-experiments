import { Container, Texture, type Renderer } from 'pixi.js';
import type { GameApp } from '../../../engine/app.ts';
import { Rng } from '../../../engine/rng.ts';
import { InkBatch, type Pic, PicAtlas, printShop } from '../../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../palette.ts';
import { ell, Hand, poly, quad, rrect } from '../../street/kit.ts';
import { paintPuffs } from '../../street/noon/animals.ts';
import { glow } from '../household.ts';
import { Body } from '../react.ts';
import type { InteriorOpts, InteriorState } from '../view.ts';
import { PatternRoom, WALL } from './room.ts';

const LINE = 7;

/** The smallest bus there is, with room for one, and that one. Origin of the bus: middle of its foot; of the head: its neck. */
function paint(at: PicAtlas<string>): void {
  const put = (name: string, box: readonly [number, number, number, number], draw: (o: Hand) => void, scale = 1.5): void =>
    at.add(name, box, (p) => {
      draw(new Hand(p, INK, LINE));
      p.flecks(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.4);
    }, scale);
  const body = [-168, -52, -172, -120, -160, -214, -128, -238, 30, -240, 56, -222, 78, -150, 138, -140, 166, -112, 170, -52, 164, -40, -160, -40];
  const pane = rrect(-142, -216, 124, 112, 18);
  put('back', [-190, -262, 190, 10], (o) => {
    o.flat(pane, mix(TURQUOISE, INK, 0.5)).p.tone(pane, INK, (_x, y) => 0.6 * Math.max(0, (-130 - y) / 80), { slip: 0 });
  });
  put('front', [-190, -300, 190, 10], (o) => {
    // On its roof one very small suitcase.
    o.p.line([-134, -262, 20, -262], 5, { ends: [1, 1] });
    for (const x of [-124, -56, 10]) o.line([x, -238, x, -262], 4, [1, 1]);
    o.box(-94, -290, 56, 28, TURQUOISE, { w: 5, shade: 0.4 }).p.line([-76, -290, -74, -299, -58, -299, -56, -290], 4, { ends: [1, 1] });
    o.block(body, TOMATO, { shade: 0.5 }).within(body, () => {
      o.flat(quad(-190, -102, 380, 15), PAPER).line([-190, -102, 190, -102], 3, [1, 1]).line([-190, -87, 190, -87], 3, [1, 1]);
    }).edge(body);
    // The window for one, and the door of the driver, who has gone to look for change.
    o.hole(pane).p.line(pane, 15, { closed: true, press: 0 }).line(pane, 6, { closed: true, press: 0, color: PAPER });
    const door = [6, -204, 6, -204, 34, -204, 44, -196, 62, -138, 62, -138, 6, -138, 6, -138];
    o.block(door, mix(TURQUOISE, PAPER, 0.45), { w: 5, shade: 0.2 }).line([20, -146, 34, -196], 5, [0.4, 0.4], PAPER);
    // Nose.
    o.block([112, -142, 140, -152, 164, -138, 160, -120, 116, -120], SUNFLOWER, { w: 5, shade: 0.4 });
    o.board(-60, -80, 122, 32, SUNFLOWER, { w: 4, shade: 0.2, r: 5 }).text('1 KİŞİLİK', 1, -57, 22, 104, INK);
    o.block(rrect(142, -84, 40, 24, 4), PAPER, { w: 4, shade: 0 }).text('34', 162, -65, 18, 30, INK);
    // Little teeth along the roof.
    for (let i = 0; i < 9; i++) o.block(poly(-146 + i * 20, -229, -126 + i * 20, -229, -136 + i * 20, -218), i % 2 ? PINK : SUNFLOWER, { w: 2.6, shade: 0 });
    for (const x of [-100, 104]) o.block(ell(x, -34, 34, 34, 0, 16), mix(INK, PINK, 0.24), { shade: 0.4 }).block(ell(x, -34, 15), PAPER, { w: 4, shade: 0 }).flat(ell(x, -34, 5), TOMATO);
  });
  // Bald, with one hair, and perfectly content.
  put('head', [-60, -118, 60, 14], (o) => {
    const skin = mix(mix(PAPER, SUNFLOWER, 0.36), TOMATO, 0.2);
    o.block([-34, 14, -34, 14, -40, -8, 40, -8, 34, 14, 34, 14], SUNFLOWER, { w: 6, shade: 0.3 });
    for (const s of [-1, 1]) o.block(ell(s * 46, -46, 10, 13), skin, { w: 5, shade: 0.3 });
    o.block([0, -96, 38, -84, 48, -44, 38, -10, 0, 0, -38, -10, -48, -44, -38, -84], skin, { shade: 0.5 });
    o.line([2, -94, 4, -108, 14, -114, 20, -106], 4, [1, 0.4]);
    o.block(ell(0, -36, 13, 11), mix(skin, TOMATO, 0.3), { w: 4.5, shade: 0.3 }).line([-18, -16, 0, -10, 18, -16], 4.5, [0.5, 0.5]);
  }, 2);
  put('hand', [-26, -62, 26, 40], (o) => {
    const skin = mix(mix(PAPER, SUNFLOWER, 0.36), TOMATO, 0.2);
    o.block([-9, 40, -10, 0, 10, 0, 9, 40], SUNFLOWER, { w: 5, shade: 0.3 });
    for (const [x, r] of [[-15, -0.4], [-5, -0.1], [6, 0.14], [16, 0.5]] as const) o.line([x * 0.6, -14, x + r * 12, -46], 15, [1, 1]).line([x * 0.6, -14, x + r * 12, -46], 7, [1, 1], skin);
    o.block(ell(0, -10, 15, 15), skin, { w: 5, shade: 0.3 });
  }, 2);
  paintPuffs(at, INK);
}

/**
 * Depth 3. A room of pure pattern, one very small dolmuş, one passenger. It is only seen for moments, so it does one thing: the one in
 * there notices you, looks up, and after a while waves. Two draws. Used like `InteriorView`; place, drive and stack mean nothing here.
 */
export class SpeckView {
  readonly view: Container;
  /** Zoom 1 = the bus is a sixth of the window. The room grows about its middle. */
  readonly camera = { x: 960, y: 540, zoom: 1 };
  private readonly room = new PatternRoom();
  private readonly batch: InkBatch;
  private readonly pics: Record<string, Pic>;
  private readonly texture: Texture;
  private readonly body = new Body();
  private readonly rng: Rng;
  private upload: Texture['source'] | null;
  private time = 0;
  private blink = 1.4;
  private seen = 0;

  constructor(
    private readonly app: GameApp,
    opts: InteriorOpts = {},
  ) {
    this.rng = new Rng(opts.seed ?? 7);
    const was = printShop.patient;
    printShop.patient = opts.patient ?? false;
    const at = new PicAtlas<string>();
    try {
      paint(at);
      this.texture = Texture.from(at.print(1024, 1.2 * (opts.detail ?? 1)));
    } finally {
      printShop.patient = was;
    }
    this.texture.source.autoGenerateMipmaps = true;
    this.pics = at.pics;
    this.upload = opts.patient ? this.texture.source : null;
    this.batch = new InkBatch(this.texture.source, 'speck');
    this.batch.boil = 0.8;
    this.view = new Container({ label: 'inside: speck', children: [this.room.view, this.batch.view], visible: !opts.patient });
  }
  work(ms = 3): boolean {
    if (!this.upload) return true;
    if (printShop.jobs.length > 0) printShop.work(ms);
    else {
      (this.app.renderer as Renderer & { texture: { initSource(s: unknown): void } }).texture.initSource(this.upload);
      this.upload = null;
      this.view.visible = true;
    }
    return !this.upload;
  }
  get ready(): boolean {
    return !this.upload;
  }

  /** From now on it takes a moment until you are noticed. */
  enter(): void {
    this.seen = 0;
  }
  burst(x = 960): void {
    this.body.burst(x);
  }
  shock(k: number): void {
    this.body.shock(k);
  }
  sigh(): void {
    this.body.sigh();
  }
  cost(): { draws: number; textureMB: number; textures: string[] } {
    const { pixelWidth: w, pixelHeight: h } = this.texture.source;
    return { draws: 2, textureMB: Math.round((w * h * 4 * 4) / 3 / 1048576), textures: [`${w}x${h}`] };
  }
  state(): Record<string, unknown> {
    return { realm: 'speck', seen: this.seen, ...this.cost() };
  }

  update(dt: number, s: Partial<InteriorState>): void {
    if (!this.ready) return;
    this.time += dt;
    this.seen += dt;
    const { body, time: t, batch: b, pics } = this;
    body.step(dt, { press: Math.max(0, Math.min(1, s.outerStrain ?? 0)), outer: 0, inner: 0, dice: () => this.rng.next() });
    const box = this.app.visible;
    const lungs = 0.5 - 0.5 * Math.cos((s.outerBreath ?? t / 5) * Math.PI * 2);
    const own = 0.5 - 0.5 * Math.cos((s.breath ?? t / 3) * Math.PI * 2);
    const { zoom } = this.camera;
    const mx = box.x + box.width / 2;
    const my = box.y + box.height / 2;
    const cx = mx - (this.camera.x - 960) * zoom;
    const cy = my - (this.camera.y - 540) * zoom;
    const wall = WALL * (1 + 0.02 * lungs - 0.1 * body.press + 0.05 * body.rise.value);
    this.room.update(box, { x: cx, y: cy,  wall: Math.min(0.96, wall * zoom), way: t * 0.32, strain: body.press, turn: t * 0.03, breath: lungs, flash: body.flash, time: t });

    const k = (Math.min(box.width / 1920, box.height / 1080) || 1) * zoom * 0.92;
    // On the floor, a little before the far wall.
    const foot = cy + Math.min(0.92, wall * zoom + 0.1) * box.height * 0.5;
    const jump = Math.max(0, 1 - Math.abs(body.since - 0.35) / 0.35) * 90;
    const shake = body.quake * 6 * Math.sin(t * 40);
    b.begin(cx, foot);
    // Its shadow, and a light that somebody has left on for it.
    glow(b, cx, foot - 110 * k, 330 * k, 250 * k, PAPER, 0.34 + 0.06 * lungs);
    const shadow: number[] = [];
    for (let i = 0; i < 18; i++) shadow.push(cx + Math.cos((i / 18) * 6.2832) * (190 - jump * 0.4) * k, foot + Math.sin((i / 18) * 6.2832) * 17 * k);
    b.area(shadow, INK, undefined, 0.42);
    const y = foot - jump * k;
    const sy = k * (1 + 0.018 * own - 0.05 * body.press);
    const sx = k * (1 - 0.01 * own + 0.03 * body.press);
    const rot = 0.012 * Math.sin(t * 1.7) + shake * 0.004;
    const at = (x: number, yy: number): { x: number; y: number } => ({ x: cx + x * sx - yy * sy * rot, y: y + yy * sy + x * sx * rot });
    b.pic(pics.back!, { x: cx, y, rot, sx, sy });
    // The one inside. First busy with nothing at all; then there you are.
    const up = Math.min(1, Math.max(0, (this.seen - 0.35) / 0.28));
    const ease = up * up * (3 - 2 * up);
    const over = up < 1 ? Math.sin(up * Math.PI) * 6 : 0;
    const head = at(-80, -112 - 6 * ease - over - 3 * own);
    b.pic(pics.head!, { x: head.x, y: head.y, rot: rot - 0.09 * ease + 0.03 * Math.sin(t * 1.3), sx: sx * 0.92, sy: sy * (0.92 + 0.03 * ease) });
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = this.rng.range(1.4, 3.4);
    const shut = this.blink < 0 ? 1 - Math.abs(this.blink + 0.07) / 0.075 : 0;
    const wide = body.since < 1.2 ? 1 : 0;
    for (const s2 of [-1, 1]) b.eye(head.x + s2 * 19 * sx, head.y - 56 * sy, 19 * sx, 20 * sy, {
      top: Math.max(shut, wide ? -0.4 : 0.36 - 0.42 * ease), low: Math.max(0, shut) * 0.5, lookX: 0.7 * (1 - ease) + 0.05 * Math.sin(t * 0.6), lookY: 0.35 * (1 - ease) - 0.5 * ease, pupil: 0.46 + 0.06 * ease, slant: -0.1, line: 4.5 * k,
      color: mix(mix(PAPER, SUNFLOWER, 0.36), TOMATO, 0.2), flip: s2 < 0,
    });
    b.pic(pics.front!, { x: cx, y, rot, sx, sy });
    // A wave of the hand, out of the window.
    const wave = Math.min(1, Math.max(0, (this.seen - 1.1) / 0.3)) * Math.min(1, Math.max(0, (3.4 - (this.seen % 6)) / 0.3));
    if (wave > 0) {
      const h = at(-30, -128 + 30 * (1 - wave));
      b.pic(pics.hand!, { x: h.x, y: h.y, rot: 0.34 * Math.sin(t * 13) * wave + 0.12, sx: sx * wave, sy: sy * wave });
    }
    // Its exhaust: one small puff at a time.
    const p = (t * 0.7) % 1;
    b.pic(pics.puff0!, { x: cx + (-186 - 46 * p) * sx, y: y + (-52 - 40 * p) * sy, rot: p * 2, sx: k * 0.75 * Math.sin(Math.PI * Math.min(1, p * 1.1 + 0.05)) }, 1 - p * 0.4);
    b.end(t);
  }

  destroy(): void {
    this.batch.destroy();
    this.room.destroy();
    this.view.destroy({ children: true });
    this.texture.destroy(true);
  }
}
