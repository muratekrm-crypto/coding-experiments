import { Buffer, BufferUsage, Geometry, Shader } from 'pixi.js';
import { noiseTexture, PrintMesh } from '../ink.ts';
import { rgb } from '../palette.ts';
import type { Rect } from '../street/types.ts';

const VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vP;
void main() {
  vP = aPosition;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}
`;

/** A colour for a shader. */
export const v3 = (c: number): string => `vec3(${rgb(c).map((v) => v.toFixed(4)).join(', ')})`;
/** A number for a shader. */
export const f1 = (x: number): string => x.toFixed(4);

/** Small tools that all planes share. Goes after GLSL_PRINT. */
export const GLSL_CLOTH = /* glsl */ `
float line(float d, float w, float aa) { return smoothstep(w * 0.5 + aa, w * 0.5 - aa, abs(d)); }
float box(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// Thread: dashes of length on along s, every pitch units; d = distance from the seam.
float stitch(float s, float d, float pitch, float on, float w, float aa) {
  float t = abs(fract(s / pitch) - 0.5) * pitch - on * 0.5 + w * 0.5;
  return smoothstep(aa, -aa, length(vec2(max(t, 0.0), d)) - w * 0.5);
}
`;

/** One rectangle with a shader on it: covers any window, costs no texture. */
export class Plane<U extends string> {
  readonly view: PrintMesh;
  protected readonly values = {} as Record<U, Float32Array>;
  private readonly data = new Float32Array(8);
  private readonly buffer: Buffer;
  private readonly shader: Shader;

  /** `uniforms`: name and how many vec4 it has. */
  constructor(name: string, fragment: string, uniforms: Record<U, number>) {
    this.buffer = new Buffer({ data: this.data, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: name });
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: this.buffer, format: 'float32x2', stride: 8, offset: 0 } },
      indexBuffer: new Uint32Array([0, 1, 2, 1, 3, 2]),
    });
    const spec: Record<string, { value: Float32Array; type: 'vec4<f32>'; size?: number }> = {};
    for (const k in uniforms) {
      const n = uniforms[k];
      const value = (this.values[k] = new Float32Array(4 * n));
      spec[k] = n > 1 ? { value, type: 'vec4<f32>', size: n } : { value, type: 'vec4<f32>' };
    }
    this.shader = Shader.from({ gl: { vertex: VERTEX, fragment, name }, resources: { uNoise: noiseTexture(), planeUniforms: spec } });
    this.view = new PrintMesh({ geometry, shader: this.shader, label: name });
  }

  protected cover(r: Rect): void {
    const { data } = this;
    const [x0, y0, x1, y1] = [r.x - 4, r.y - 4, r.x + r.width + 4, r.y + r.height + 4];
    if (data[0] !== x0 || data[1] !== y0 || data[6] !== x1 || data[7] !== y1) {
      data.set([x0, y0, x1, y0, x0, y1, x1, y1]);
      this.buffer.update();
      this.view.area.set(x0, y0, x1, y1);
    }
    const group = this.shader.resources.planeUniforms;
    for (const k in this.values) group.uniforms[k] = this.values[k];
    group.update();
  }

  destroy(): void {
    const { geometry } = this.view;
    this.view.destroy();
    geometry.destroy(true);
    this.shader.destroy();
  }
}
