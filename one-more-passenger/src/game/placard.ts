import { css, INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { ell, poly, rrect, sheet, type Painter } from '../render/ink.ts';
import { paintTitle, TITLE } from './title.ts';

/** The street and the size of the picture are those of the game: when the paper opens, the real bus stands where this one stopped. */
const STREET = 968;
const STOP = 1330;
const PIXELS = 1.6;
const BUS = [-262, -350, 268, 14] as const;
const WHEELS = [-128, 146] as const;
const WHEEL = 40;
const PITCH = 27;
/** Seconds that the paper takes to open. */
const OPEN = 0.6;

interface Seen {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}

/**
 * The first thing on the stage, drawn with nothing but a flat canvas, while the pictures of the game are still being painted: the title,
 * the street, and a small bus that drives in as far as the work has got. Where WebGL is missing, it is also the last thing.
 */
export class Placard {
  private readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly bus: HTMLCanvasElement;
  private readonly wheel: HTMLCanvasElement;
  private back: HTMLCanvasElement | null = null;
  private seen: Seen = { x: 0, y: 0, width: 1920, height: 1080, scale: 1 };
  private way = 0;
  private roll = 0;
  private opened = -1;
  private words: readonly string[] = [];

  /** After the fonts are loaded. */
  constructor(private readonly parent: HTMLElement) {
    const { style } = this.canvas;
    Object.assign(style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2' });
    this.g = this.canvas.getContext('2d')!;
    const paint = (box: readonly [number, number, number, number], draw: (p: Painter) => void): HTMLCanvasElement => {
      const { canvas, p } = sheet(box[2] - box[0], box[3] - box[1], PIXELS, -box[0], -box[1]);
      draw(p);
      return canvas;
    };
    this.bus = paint(BUS, paintBus);
    this.wheel = paint([-WHEEL - 8, -WHEEL - 8, WHEEL + 8, WHEEL + 8], paintWheel);
    parent.appendChild(this.canvas);
  }

  /** One picture. `progress` 0..1; the bus follows it smoothly. */
  draw(progress: number, dt: number, t: number): void {
    const { canvas, g, parent } = this;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)];
    const scale = Math.min(w / 1920, h / 1080);
    this.seen = { x: 960 - w / scale / 2, y: 540 - h / scale / 2, width: w / scale, height: h / scale, scale: scale * dpr };
    if (canvas.width !== pw || canvas.height !== ph || !this.back) {
      canvas.width = pw;
      canvas.height = ph;
      this.back = this.scenery(pw, ph);
    }
    if (this.opened >= 0) return this.tear(dt);

    const was = this.way;
    this.way += (Math.min(1, progress) - this.way) * (1 - Math.pow(2, -dt / 0.12));
    const speed = (this.way - was) / Math.max(1e-3, dt);
    const size = 0.75 + 0.75 * this.way;
    const x = this.seen.x - 260 + (STOP - this.seen.x + 40) * this.way;
    this.roll += ((this.way - was) * (STOP + 260)) / (WHEEL * size);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.back, 0, 0);
    this.space();
    // Dust, as long as it drives.
    g.fillStyle = css(PAPER);
    g.strokeStyle = css(INK);
    g.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const u = (t * 1.6 + i / 5) % 1;
      const r = (9 + 26 * u) * (1 - u) * size * Math.min(1, speed * 3) * 1.6;
      if (r < 3) continue;
      g.beginPath();
      g.arc(x - (250 + 170 * u) * size, STREET - 18 - 40 * u, r, 0, Math.PI * 2);
      g.stroke();
      g.fill();
    }
    // A shadow in dots would cost more than it gives; a flat one will do.
    g.fillStyle = css(mix(PAPER, INK, 0.32));
    g.beginPath();
    g.ellipse(x, STREET + 6, 250 * size, 15 * size, 0, 0, Math.PI * 2);
    g.fill();
    const flat = this.words.length > 0;
    const hop = flat ? 0 : Math.abs(Math.sin(t * 13)) * 7 * Math.min(1, speed * 4) * size;
    const lean = flat ? 0.035 : -0.02 * Math.min(1, speed * 3) + 0.012 * Math.sin(t * 17) * Math.min(1, speed * 4);
    for (const at of WHEELS) this.put(this.wheel, x + at * size, STREET - WHEEL * size, this.roll, size, flat && at > 0 ? 0.72 : 1);
    this.put(this.bus, x, STREET - 24 * size - hop, lean, size);
    if (flat) this.write();
  }

  /** Instead of the game: words in the street, and the bus stands still. */
  message(lines: readonly string[]): void {
    this.words = lines;
    this.way = 1;
    this.draw(1, 0, 0);
    this.draw(1, 0, 0);
  }

  /** The paper opens in dots, from the bus outwards. */
  open(): void {
    this.opened = 0;
  }
  get gone(): boolean {
    return this.opened >= OPEN;
  }
  destroy(): void {
    this.canvas.remove();
  }

  // ------------------------------------------------------------------------------------------------------------------- drawing

  private space(): void {
    const { x, y, scale } = this.seen;
    this.g.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  }

  private put(pic: HTMLCanvasElement, x: number, y: number, turn: number, size: number, flat = 1): void {
    const { g } = this;
    const { scale, x: x0, y: y0 } = this.seen;
    const [c, s] = [Math.cos(turn) * size * scale, Math.sin(turn) * size * scale];
    g.setTransform(c, s * flat, -s, c * flat, (x - x0) * scale, (y - y0 + (1 - flat) * WHEEL * size) * scale);
    const own = pic === this.bus;
    g.drawImage(pic, own ? BUS[0] : -WHEEL - 8, own ? BUS[1] : -WHEEL - 8, pic.width / PIXELS, pic.height / PIXELS);
    this.space();
  }

  private write(): void {
    const { g } = this;
    this.words.forEach((line, i) => {
      g.font = i === 0 ? '400 58px "Tabela Display"' : '400 36px "Tabela Text"';
      g.textAlign = 'left';
      g.lineJoin = 'round';
      const y = 420 + (i === 0 ? 0 : 20 + 52 * i);
      if (i === 0) {
        g.strokeStyle = css(INK);
        g.lineWidth = 14;
        g.strokeText(line, 60, y);
      }
      g.fillStyle = css(i === 0 ? PAPER : INK);
      g.fillText(line, 60, y);
    });
  }

  private tear(dt: number): void {
    const { g, seen } = this;
    this.opened += dt;
    this.space();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    const [cx, cy] = [STOP - 60, STREET - 260];
    const far = Math.max(cx - seen.x, seen.x + seen.width - cx);
    const n = Math.ceil((far * 1.3) / PITCH);
    const [c, s] = [Math.cos(0.42) * PITCH, Math.sin(0.42) * PITCH];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const [x, y] = [cx + i * c - j * s, cy + i * s + j * c];
      if (x < seen.x - PITCH || x > seen.x + seen.width + PITCH || y < seen.y - PITCH || y > seen.y + seen.height + PITCH) continue;
      const k = (this.opened / OPEN - (0.62 * Math.hypot(x - cx, y - cy)) / far) / 0.34;
      if (k <= 0) continue;
      const r = PITCH * 0.76 * Math.min(1, k);
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, Math.PI * 2);
    }
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }

  /** Sky, rays, street and title: they do not move. */
  private scenery(width: number, height: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d')!;
    const { x, y, width: w, height: h, scale } = this.seen;
    g.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    g.fillStyle = css(SUNFLOWER);
    g.fillRect(x, y, w, h);
    g.fillStyle = css(mix(SUNFLOWER, PAPER, 0.42));
    const far = Math.hypot(w, h) + 400;
    for (let i = 0; i < 22; i++) {
      const a = Math.PI + (i / 22) * Math.PI + 0.03;
      g.beginPath();
      g.moveTo(960, 640);
      g.lineTo(960 + Math.cos(a) * far, 640 + Math.sin(a) * far);
      g.lineTo(960 + Math.cos(a + 0.062) * far, 640 + Math.sin(a + 0.062) * far);
      g.fill();
    }
    // Roofs far away, in dots.
    g.fillStyle = css(mix(SUNFLOWER, TOMATO, 0.32));
    g.beginPath();
    for (let j = 0; j < 26; j++) for (let i = 0; i <= w / 15 + 1; i++) {
      const [dx, dy] = [x + i * 15 + (j % 2) * 7.5, 936 - j * 13];
      const top = 180 + 70 * Math.sin(dx * 0.006) + 60 * Math.sin(dx * 0.017 + 2);
      const r = 7.6 * Math.max(0, 1 - (936 - dy) / Math.max(60, top)) ** 0.6;
      if (r < 0.8) continue;
      g.moveTo(dx + r, dy);
      g.arc(dx, dy, r, 0, Math.PI * 2);
    }
    g.fill();
    g.fillStyle = css(PAPER);
    g.fillRect(x, 932, w, 86);
    g.fillStyle = css(TURQUOISE);
    g.fillRect(x, 1018, w, Math.max(0, y + h - 1018));
    g.fillStyle = css(INK);
    g.fillRect(x, 929, w, 6);
    g.fillRect(x, 1014, w, 8);
    g.save();
    g.translate(TITLE.x, TITLE.y);
    g.rotate(TITLE.rot);
    const { canvas: title, p } = sheet(680, 250, PIXELS, 330, 116);
    paintTitle(p);
    g.drawImage(title, -330, -116, 680, 250);
    g.restore();
    return canvas;
  }
}

function paintWheel(p: Painter): void {
  p.solid(ell(0, 0, WHEEL - 3), mix(INK, PINK, 0.22), 6, { shade: 0.3, slip: 0.3 });
  p.solid(ell(0, 0, WHEEL * 0.52), PAPER, 4.5, { shade: 0.3, slip: 0.4 });
  const star: number[] = [];
  for (let i = 0; i < 10; i++) {
    const [a, r] = [(i / 10) * Math.PI * 2 - Math.PI / 2, WHEEL * (i % 2 ? 0.17 : 0.42)];
    star.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  p.blot(poly(...star), TOMATO);
}

/** The bus as a toy: origin in the middle, on the axles. */
function paintBus(p: Painter): void {
  const shine = mix(TOMATO, PAPER, 0.75);
  // The belly, already a little too full.
  p.solid([-246, -52, -254, -130, -236, -214, -176, -262, -60, -276, 34, -250, 62, -190, 62, -52, 62, -52, -100, -40], TOMATO, 8, { shade: 0.6 });
  p.fill([-228, -84, -234, -140, -216, -202, -164, -238, -60, -248, 20, -226, 42, -180, 42, -84, 42, -84], mix(TURQUOISE, INK, 0.58), { slip: 0.3, under: null });
  const head = (x: number, y: number, r: number, skin: number, hat: number, look: number): void => {
    p.solid(ell(x, y, r, r * 1.08), skin, 5, { shade: 0.5 });
    p.solid([x - r * 1.05, y - r * 0.42, x - r * 0.8, y - r * 1.16, x, y - r * 1.36, x + r * 0.8, y - r * 1.12, x + r * 1.05, y - r * 0.4, x, y - r * 0.62], hat, 5, { shade: 0.4 });
    for (const s of [-1, 1]) {
      p.solid(ell(x + s * r * 0.36, y - r * 0.12, r * 0.3, r * 0.34), PAPER, 3.4, { shade: 0, slip: 0 });
      p.blot(ell(x + s * r * 0.36 + look * r * 0.12, y - r * 0.1, r * 0.12));
    }
    p.solid(ell(x + look * 3, y + r * 0.22, r * 0.17, r * 0.24), mix(skin, TOMATO, 0.28), 3.4, { shade: 0 });
    p.line([x - r * 0.36, y + r * 0.6, x, y + r * 0.7, x + r * 0.38, y + r * 0.56], 4.4, { ends: [0.5, 0.5] });
  };
  head(-176, -122, 42, mix(PAPER, TOMATO, 0.26), TURQUOISE, 1);
  head(-20, -120, 42, mix(mix(SUNFLOWER, TOMATO, 0.4), INK, 0.36), PINK, -1);
  head(-98, -160, 46, mix(mix(SUNFLOWER, PAPER, 0.4), TOMATO, 0.3), SUNFLOWER, 1);
  p.solid([-248, -88, -100, -80, 62, -88, 62, -88, 62, -46, 62, -46, -100, -34, -240, -46], TOMATO, 7, { shade: 0.5 });
  p.text('ONE MORE', -96, -52, 30, SUNFLOWER, { outline: 4, slip: 0.3 });
  p.line([-222, -236, -160, -272, -60, -286, 30, -262], 9, { color: PAPER, ends: [0.4, 0.4] });
  // The cab: tiny, proud, with a face.
  p.solid([58, -46, 58, -46, 56, -236, 66, -250, 146, -248, 146, -248, 178, -156, 178, -156, 236, -144, 250, -120, 250, -52, 250, -52], TOMATO, 8, { shade: 0.55 });
  p.solid(poly(78, -226, 132, -226, 160, -156, 78, -156), mix(TURQUOISE, PAPER, 0.45), 6, { shade: 0.3 });
  p.line([92, -214, 116, -166], 6, { color: PAPER, ends: [0.3, 0.3] });
  p.fill(rrect(62, -134, 118, 20, 3), PAPER, { slip: 0.3, under: null });
  p.solid(rrect(72, -290, 116, 34, 8), PAPER, 6, { shade: 0.2 }).text('DOLMUŞ', 130, -264, 25, TOMATO, {});
  p.solid([186, -138, 214, -146, 246, -136, 254, -96, 252, -62, 196, -60, 184, -96], SUNFLOWER, 6.5, { shade: 0.5 });
  for (const x of [204, 238]) {
    p.solid(ell(x, -118, 19, 23), PAPER, 5.5, { shade: 0.1, slip: 0.2 });
    p.blot(ell(x + 6, -116, 7, 9)).blot(ell(x + 8.5, -120, 2.4), PAPER);
  }
  p.solid(ell(222, -92, 8, 9), TOMATO, 4, { shade: 0.2 });
  p.line([200, -80, 220, -72, 244, -80], 6, { ends: [0.6, 0.6] });
  p.solid(rrect(176, -56, 90, 18, 9), shine, 6, { shade: 0.4 });
  p.solid(ell(118, -92, 13, 15), PAPER, 4.5, { shade: 0.2 }).blot(ell(118, -92, 5));
}
