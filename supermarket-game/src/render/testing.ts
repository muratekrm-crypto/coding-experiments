/**
 * What scripts can do with the picture: `__sc.camera(…)`, `__sc.look(…)`, `__sc.quality(…)`,
 * `__sc.settled()`, `__sc.perf()`, `__sc.pixels()`, and `__sc.view`.
 */
import type { Ctx } from '../app';
import type { Tripod } from './camera';
import type { Engine } from './engine';
import type { Level } from './quality';
import type { View } from './view';

/** What a picture costs, and how it is drawn. */
export interface Perf {
  calls: number;
  triangles: number;
  textures: number;
  textureMB: number;
  geometries: number;
  programs: number;
  level: Level;
  /** Pixels of the scene, before it is stretched to the canvas. */
  width: number;
  height: number;
  /** Milliseconds of script for the last picture, without the graphics card. */
  script: number;
}

declare module '../test/api' {
  interface TestApi {
    /** The same as `ctx.view`. */
    view: View;
    /** Puts the camera on a tripod and takes a picture; null goes back to the eyes of the player. */
    camera(place: Tripod | null): void;
    /** Changes the look: an id from src/render/look/list.ts. Resolves when a picture with all its textures is drawn. */
    look(id: string): Promise<void>;
    /** Draws on this level from now on. Without it, tests and pictures get the best one. */
    quality(level: Level): Promise<void>;
    /** Waits for textures that are being loaded, for example after a lost context, and draws a picture with them. */
    settled(): Promise<void>;
    /** Costs of the last picture. */
    perf(): Perf;
    /**
     * Draws the present picture once more and returns its colours: red, green, blue and alpha of every pixel from the top
     * left. The canvas itself is empty as soon as the browser has shown it, often already after `await advance(0)`.
     */
    pixels(): Uint8ClampedArray;
  }
}

export interface Shown {
  level(): Level;
  use(level: Level): void;
  /** Milliseconds of script for the last picture. */
  script(): number;
  /** The present picture once more, at once. */
  draw(): void;
  /** Waits until the light in the rooms is worked out. True if it was not. */
  settle(): Promise<boolean>;
}

export function addTestFunctions(ctx: Ctx, engine: Engine, { level, use, script, draw, settle }: Shown): void {
  const { test } = ctx;
  if (!test) return;
  // Light comes from another thread, in its own time. A script that has let time pass gets the picture with all of it.
  const { advance } = test;
  test.advance = async (seconds, options) => {
    await advance(seconds, options);
    if (!(await settle())) return;
    engine.environment.forget();
    await advance(0);
  };
  const settled = async () => {
    await engine.settled();
    await test.advance(0);
  };
  Object.assign(test, {
    view: ctx.view,
    camera(place) {
      ctx.view.camera.tripod = place;
      void test.advance(0);
    },
    settled,
    look(id) {
      ctx.view.useLook(id);
      return settled();
    },
    quality(next) {
      use(next);
      return settled();
    },
    perf() {
      const { size, scale, renderer: { info: { render, memory, programs } } } = engine;
      return {
        calls: render.calls, triangles: render.triangles, textures: memory.textures, geometries: memory.geometries,
        textureMB: Math.round(engine.textureBytes() / 1e5) / 10, programs: programs?.length ?? 0, level: level(),
        width: Math.round(size.width * scale), height: Math.round(size.height * scale), script: Math.round(script() * 100) / 100,
      };
    },
    pixels() {
      const { size: { width, height }, renderer: { domElement: canvas } } = engine;
      const pen = new OffscreenCanvas(width, height).getContext('2d');
      if (!pen) throw new Error('This browser draws nothing in two dimensions');
      draw();
      pen.drawImage(canvas, 0, 0);
      return pen.getImageData(0, 0, width, height).data;
    },
  } satisfies Partial<typeof test>);
}
