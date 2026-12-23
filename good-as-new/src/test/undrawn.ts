/**
 * Frames nobody looks at. Nearly all the time of a frame without a graphics card goes into the
 * pixels of the picture itself, and a play script looks at a few frames out of thousands.
 *
 * While `off`, everything runs as always, including three.js with its matrices and counters. Only
 * the calls that would fill a surface as large as the canvas do nothing. Shadow maps, reflections
 * and other targets of their own size are still drawn, because some of them are drawn only once.
 */
type Gl = WebGL2RenderingContext;

const DRAWS = [
  'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi',
  'drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced', 'drawRangeElements',
];

export class Undrawn {
  off = false;

  /** Changes the prototype, so it covers every context made from now on. */
  watch(proto: Gl = WebGL2RenderingContext.prototype): void {
    const methods = proto as unknown as Record<string, (...args: number[]) => void>;
    const viewports = new WeakMap<Gl, readonly [number, number]>();
    const original = (name: string) => {
      const method = methods[name];
      if (method === undefined) throw new Error(`WebGL 2 has no ${name}`);
      return method;
    };

    const viewport = original('viewport');
    methods.viewport = function (this: Gl, ...args: number[]) {
      viewports.set(this, [args[2] ?? 0, args[3] ?? 0]);
      viewport.apply(this, args);
    };
    const undrawn = this;
    for (const name of DRAWS) {
      const draw = original(name);
      methods[name] = function (this: Gl, ...args: number[]) {
        if (undrawn.off) {
          const [width, height] = viewports.get(this) ?? [this.drawingBufferWidth, this.drawingBufferHeight];
          if (width === this.drawingBufferWidth && height === this.drawingBufferHeight) return;
        }
        draw.apply(this, args);
      };
    }
  }
}
