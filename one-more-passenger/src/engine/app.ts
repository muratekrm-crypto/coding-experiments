import 'pixi.js/unsafe-eval'; // Pixi builds uniform code with eval; this swaps in a version that a strict CSP allows.
import { autoDetectRenderer, Color, Container, loadTextures, RenderTexture, Sprite, type Renderer } from 'pixi.js';
import { Bus } from './bus.ts';
import { browserClock, type Clock } from './clock.ts';
import { Input } from './input.ts';
import { finest, pixelsFor, type Step } from './quality.ts';
import { stripsFor } from './strips.ts';

/** Design space: always fully on screen. Put everything the player must see inside it. */
export const DESIGN_W = 1920;
export const DESIGN_H = 1080;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AppEvents {
  /** The visible part of the design space changed. */
  resize: Rect;
  /** The GPU came back empty: draw your render textures again. Pixi restores ordinary textures and shaders itself. */
  restored: void;
}

export interface AppOpts {
  parent: HTMLElement;
  background: number;
}

/** Makes one picture of the world and of what lies before it: `PrintFilter`. */
export interface Press {
  /** Covers the canvas, whatever its size. */
  readonly view: Container;
  /** The two sheets it prints from. */
  feed(world: RenderTexture, glass: RenderTexture): void;
}

const CLEAR = [0, 0, 0, 0];
/** Up to so many pixels the glass has smooth edges as well. */
const SMALL = 4.2e6;

/** This sheet in another size; or a new one, if it was of another kind: then whoever asks throws the old one away, once nobody draws with it any more. */
function sheet(old: RenderTexture | null | undefined, w: number, h: number, resolution: number, smooth: boolean): RenderTexture {
  if (old?.source.antialias === smooth) {
    old.resize(w, h, resolution);
    return old;
  }
  return RenderTexture.create({ width: w, height: h, resolution, antialias: smooth, dynamic: true });
}

/**
 * One canvas for everything. `stage` is the design space: 1920x1080, centred and scaled to fit the window. A wide or tall
 * window shows more around it, never black bars: paint scenery to the edges of `visible`.
 *
 * A frame is drawn on two sheets, and the press makes one picture of them: the world, with as many pixels as the graphics card can
 * manage (`setStep`), and before it the glass with signs, words and the hand, with all pixels of the screen, so that letters stay
 * sharp whatever the world has to do without. Without a press, as in the labs, there is one sheet, and it goes to the screen as it is.
 */
export class GameApp {
  readonly events = new Bus<AppEvents>();
  /** Everything there is. */
  readonly stage = new Container({ label: 'stage' });
  /** The world. Off for Pixi's own pointer events, which would search it on every move; use `input` with it. */
  readonly scene = new Container({ label: 'scene', interactiveChildren: false });
  readonly hud = new Container({ label: 'hud' });
  /** What the window shows, in design units. Contains (0, 0, 1920, 1080). Live object: do not keep copies. */
  readonly visible: Rect = { x: 0, y: 0, width: DESIGN_W, height: DESIGN_H };
  /** CSS pixels per design unit. */
  scale = 1;
  /** Frames drawn; frames that fell into a lost context are not counted. */
  drawn = 0;
  readonly clock: Clock;
  readonly input: Input;

  /** Both in CSS pixels, with the design space in them. */
  private readonly worldRoot = new Container({ label: 'world' });
  private readonly glassRoot = new Container({ label: 'glass' });
  private world!: RenderTexture;
  private glass: RenderTexture | null = null;
  private press: Press | null = null;
  private plain: Sprite | null = null;
  private step: Step = finest;
  private readonly ground: number[];
  private lost = false;
  /** The size of everything, as it was laid out the last time. */
  private laid = '';

  private constructor(
    readonly renderer: Renderer,
    private readonly parent: HTMLElement,
    background: number,
  ) {
    this.ground = new Color(background).toArray();
    this.worldRoot.addChild(this.scene);
    this.glassRoot.addChild(this.hud);
    this.stage.addChild(this.worldRoot, this.glassRoot);
    const canvas = this.canvas;
    canvas.tabIndex = 0;
    parent.appendChild(canvas);

    this.clock = browserClock();
    this.clock.onRender(() => this.render());
    this.input = new Input({
      element: canvas,
      window,
      document,
      toDesign: (x, y) => this.toDesign(x, y),
    });

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); // Without this the browser never gives it back.
      this.lost = true;
      this.clock.hold('context');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.events.emit('restored');
      this.clock.release('context');
      if (this.clock.manual) this.render();
    });

    this.layout();
    window.addEventListener('resize', () => this.layout());
    new ResizeObserver(() => this.layout()).observe(parent);
  }

  static async create(opts: AppOpts): Promise<GameApp> {
    // No workers and no fetch for pictures: the page's CSP may refuse both, also for data: URIs.
    if (loadTextures.config) {
      loadTextures.config.preferWorkers = false;
      loadTextures.config.preferCreateImageBitmap = false;
    }
    const renderer = await autoDetectRenderer({
      // In a list, because a single word is only a wish: without WebGL Pixi would then draw on a flat canvas, and none of our ink works there.
      preference: ['webgl'],
      preferWebGLVersion: 2,
      width: 16,
      height: 16,
      // Nothing is drawn on the canvas but one picture of its size: edges are smoothed on the sheet of the world.
      antialias: false,
      autoDensity: true,
      resolution: 1,
      background: opts.background,
      powerPreference: 'high-performance',
      // Tab belongs to the game; Pixi would answer it with an overlay of DOM buttons.
      accessibilityOptions: { activateOnTab: false },
    });
    stripsFor(renderer);
    return new GameApp(renderer, opts.parent, opts.background);
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.canvas as HTMLCanvasElement;
  }

  /** From now on this makes the picture. */
  setPress(press: Press): void {
    this.press = press;
    this.layout(true);
  }

  /** How much care the picture may take: see `quality.ts`. */
  setStep(step: Step): void {
    if (step === this.step) return;
    this.step = step;
    this.layout(true);
  }
  /** Pixels of the world and of the canvas, for each CSS pixel. */
  get sharp(): { world: number; canvas: number } {
    return { world: this.world.source.resolution, canvas: this.renderer.resolution };
  }

  /** Client (CSS) pixels to design space. */
  toDesign(clientX: number, clientY: number): { x: number; y: number } {
    const box = this.canvas.getBoundingClientRect();
    return { x: this.visible.x + (clientX - box.left) / this.scale, y: this.visible.y + (clientY - box.top) / this.scale };
  }

  /** Design space to client (CSS) pixels. */
  toClient(x: number, y: number): { x: number; y: number } {
    const box = this.canvas.getBoundingClientRect();
    return { x: box.left + (x - this.visible.x) * this.scale, y: box.top + (y - this.visible.y) * this.scale };
  }

  /** Draw now. The clock calls this; call it yourself only to read pixels straight afterwards. */
  render(): void {
    if (this.lost) return;
    const { renderer, press, world, glass } = this;
    const alone = !press || !glass;
    renderer.render({ container: alone ? this.stage : this.worldRoot, target: world, clear: true, clearColor: this.ground as never });
    if (world.source.antialias) this.forget();
    if (!alone) {
      renderer.render({ container: this.glassRoot, target: glass, clear: true, clearColor: CLEAR as never });
      if (glass.source.antialias) this.forget();
    }
    renderer.render({ container: alone ? (this.plain ??= new Sprite(world)) : press.view, clear: false });
    this.drawn++;
  }
  /** The four samples of each pixel and the masks have done their work. Many a card would carry them to memory and back for nothing, if it is not told. */
  private forget(): void {
    const { gl } = this.renderer as unknown as { gl?: WebGL2RenderingContext };
    if (!gl?.invalidateFramebuffer) return;
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]);
  }

  private layout(sheets = false): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    const { step, renderer: r } = this;
    const res = pixelsFor(step, w, h, window.devicePixelRatio || 1);
    const same = !!this.world && this.laid === `${w}x${h}@${res.canvas}`;
    if (same && !sheets) return;
    this.laid = `${w}x${h}@${res.canvas}`;
    if (!same) r.resize(w, h, res.canvas);
    const old = [this.world, this.press ? this.glass : null];
    this.world = sheet(this.world, w, h, res.world, step.smooth);
    if (this.plain) this.plain.texture = this.world;
    if (this.press) {
      // Where pixels are small nobody sees a step in an edge, and there four samples of each would be a quarter of a gigabyte.
      this.glass = sheet(this.glass, w, h, res.canvas, step.smooth && w * h * res.canvas ** 2 < SMALL);
      this.press.feed(this.world, this.glass);
    }
    for (const x of old) if (x && x !== this.world && x !== this.glass) x.destroy(true);
    if (same) return void (this.clock.running || this.clock.frames === 0 || this.render());
    this.scale = Math.min(w / DESIGN_W, h / DESIGN_H);
    const v = this.visible;
    v.width = w / this.scale;
    v.height = h / this.scale;
    v.x = (DESIGN_W - v.width) / 2;
    v.y = (DESIGN_H - v.height) / 2;
    for (const root of [this.worldRoot, this.glassRoot]) {
      root.scale.set(this.scale);
      root.position.set(-v.x * this.scale, -v.y * this.scale);
    }
    this.input.refresh();
    this.events.emit('resize', v);
    // Resizing empties the canvas. Fill it now, so that it does not flash; and first let everything find its place in the new window.
    // But never before the first frame: the sheets are still being painted then, and whatever goes to the graphics card half painted stays so.
    if (!this.clock.still() && this.clock.frames > 0) this.render();
  }
}
