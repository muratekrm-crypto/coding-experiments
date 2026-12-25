import 'pixi.js/unsafe-eval'; // Pixi builds uniform code with eval; this swaps in a version that a strict CSP allows.
import { autoDetectRenderer, Container, loadTextures, type Renderer } from 'pixi.js';
import { Bus } from './bus.ts';
import { browserClock, type Clock } from './clock.ts';
import { Input } from './input.ts';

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

/**
 * One canvas for everything. `stage` is the design space: 1920x1080, centred and scaled to fit the window. A wide or tall
 * window shows more around it, never black bars: paint scenery to the edges of `visible`.
 */
export class GameApp {
  readonly events = new Bus<AppEvents>();
  /** Design-space root. Children in order: `scene`, then `hud`. Filters on it cover both. */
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

  private readonly root = new Container({ label: 'root' });
  private resolutionCap = 2;
  private lost = false;

  private constructor(
    readonly renderer: Renderer,
    private readonly parent: HTMLElement,
  ) {
    this.stage.addChild(this.scene, this.hud);
    this.root.addChild(this.stage);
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
      antialias: true,
      autoDensity: true,
      resolution: 1,
      background: opts.background,
      powerPreference: 'high-performance',
      // Tab belongs to the game; Pixi would answer it with an overlay of DOM buttons.
      accessibilityOptions: { activateOnTab: false },
    });
    return new GameApp(renderer, opts.parent);
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.canvas as HTMLCanvasElement;
  }

  /** Highest number of canvas pixels per CSS pixel. The quality steps lower it; it may be below 1. */
  setResolutionCap(cap: number): void {
    this.resolutionCap = cap;
    this.layout();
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
    this.renderer.render(this.root);
    this.drawn++;
  }

  private layout(): void {
    const w = Math.max(1, this.parent.clientWidth);
    const h = Math.max(1, this.parent.clientHeight);
    const res = Math.min(window.devicePixelRatio || 1, this.resolutionCap);
    const r = this.renderer;
    if (r.width === Math.round(w * res) && r.height === Math.round(h * res) && r.resolution === res) return;
    r.resize(w, h, res);
    this.scale = Math.min(w / DESIGN_W, h / DESIGN_H);
    const v = this.visible;
    v.width = w / this.scale;
    v.height = h / this.scale;
    v.x = (DESIGN_W - v.width) / 2;
    v.y = (DESIGN_H - v.height) / 2;
    this.root.scale.set(this.scale);
    this.root.position.set(-v.x * this.scale, -v.y * this.scale);
    this.input.refresh();
    this.events.emit('resize', v);
    // Resizing empties the canvas. Fill it now, so that it does not flash; and first let everything find its place in the new window.
    if (!this.clock.still()) this.render();
  }
}
