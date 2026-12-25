import { Buffer, BufferUsage, Geometry, Shader, type RenderTexture } from 'pixi.js';
import type { GameApp, Press } from '../../engine/app.ts';
import { DOT_ANGLE, noiseTexture, PrintMesh } from '../ink.ts';
import { INK, PAPER, rgb } from '../palette.ts';

const v3 = (c: number): string => `vec3(${rgb(c).map((v) => v.toFixed(4)).join(', ')})`;

const VERTEX = /* glsl */ `#version 300 es
in vec2 aPos;   // 0 .. 1 from the upper left corner of the window
out vec2 vAt;
void main() {
  vAt = aPos;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vAt;
out vec4 finalColor;
uniform sampler2D uWorld;
uniform sampler2D uGlass;   // before it: signs, words, the hand
uniform sampler2D uGrain;
uniform vec4 uPage;         // design units: left, top, width, height
uniform vec4 uHow;          // -, strength, slip, vignette
uniform vec4 uFine;         // pixels of the world: across, down; 1 = fewer than those of the screen
const vec3 LUMA = vec3(0.30, 0.59, 0.11);

// Between the pixels of a smaller sheet: Catmull-Rom in five looks, so that lines keep their edge when they are enlarged.
vec3 enlarged(vec2 at) {
  vec2 p = at * uFine.xy, c = floor(p - 0.5) + 0.5, f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w = w1 + w2, a = (c - 1.0) / uFine.xy, b = (c + w2 / w) / uFine.xy, d = (c + 2.0) / uFine.xy;
  vec4 sum = vec4(texture(uWorld, b).rgb, 1.0) * w.x * w.y;
  sum += vec4(texture(uWorld, vec2(b.x, a.y)).rgb, 1.0) * w.x * w0.y + vec4(texture(uWorld, vec2(a.x, b.y)).rgb, 1.0) * w0.x * w.y;
  sum += vec4(texture(uWorld, vec2(d.x, b.y)).rgb, 1.0) * w3.x * w.y + vec4(texture(uWorld, vec2(b.x, d.y)).rgb, 1.0) * w.x * w3.y;
  return clamp(sum.rgb / sum.a, 0.0, 1.0);
}

void main() {
  vec4 front = texture(uGlass, vAt);
  vec3 src = front.rgb;
  if (front.a < 0.999) src += (uFine.z > 0.5 ? enlarged(vAt) : texture(uWorld, vAt).rgb) * (1.0 - front.a);
  vec2 here = uPage.xy + vAt * uPage.zw;
  vec3 paper = texture(uGrain, here / 256.0).rgb;
  float k = uHow.y;
  float l = dot(src, LUMA);

  // The colour plates lie a hair beside the ink. Only colour slips, the light and dark of the line stays: text keeps its edge.
  vec2 aside = vAt - uHow.z / uPage.zw * (1.0 + 0.6 * (paper.gb - 0.5));
  vec4 over = texture(uGlass, aside);
  vec3 off = over.rgb + texture(uWorld, aside).rgb * (1.0 - over.a);
  vec3 c = src + (off - dot(off, LUMA) - src + l) * 0.7 * k * smoothstep(0.02, 0.2, l);

  // Paper: fine grain everywhere, broad unevenness of the ink, and dry ink in the darkest parts.
  c *= 1.0 + (paper.r - 0.5) * 0.085 * k + (texture(uGrain, here / 1450.0).g - 0.5) * 0.035 * k;
  float dark = 1.0 - smoothstep(0.09, 0.24, l);
  c += ${v3(PAPER)} * dark * max(0.0, paper.r - 0.56) * 0.2 * k;

  // Dots of ink, as a screen printer cannot help having: faint between ink and mid-tones, and gathering in the corners.
  vec2 g = mat2(${Math.cos(DOT_ANGLE).toFixed(4)}, ${(-Math.sin(DOT_ANGLE)).toFixed(4)}, ${Math.sin(DOT_ANGLE).toFixed(4)}, ${Math.cos(DOT_ANGLE).toFixed(4)}) * here / 6.0;
  float d = length(fract(g) - 0.5);
  float aa = max(fwidth(g.x) + fwidth(g.y), 0.001) * 0.6;
  float shade = smoothstep(0.13, 0.19, l) * (1.0 - smoothstep(0.24, 0.32, l));
  c = mix(c, ${v3(INK)}, smoothstep(0.33 + aa, 0.33 - aa, d) * shade * 0.14 * k);
  vec2 q = abs(vAt - 0.5) * 2.0;
  float corner = smoothstep(1.08, 1.5, length(q * q)) * uHow.w;
  float r = 0.6 * sqrt(corner * 0.3);
  c = mix(c, ${v3(INK)}, smoothstep(r + aa, r - aa, d) * step(0.01, corner) * 0.42);
  finalColor = vec4(min(c, 1.0), 1.0);
}
`;

/**
 * The whole picture as a print (design §8): a hair of misregistration, grain, dry ink, a breath of halftone. It is also what puts the world
 * and the glass before it together, each with pixels of its own size (`engine/app.ts`), in one pass with six looks at textures; ten where the
 * world has to be enlarged.
 *
 *   const print = new PrintFilter();
 *   print.attach(app);                                                 // from now on the app draws through it
 *   app.clock.onFrame(() => print.update(app.visible));                // follows the window
 */
export class PrintFilter implements Press {
  readonly view: PrintMesh;
  private readonly page = new Float32Array(4);
  private readonly how = new Float32Array([1, 1, 1.5, 1]);
  private readonly fine = new Float32Array([1, 1, 0, 0]);
  private readonly resources: Record<string, unknown> & { printUniforms: { uniforms: Record<string, Float32Array> } };

  constructor() {
    const corners = new Buffer({ data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), usage: BufferUsage.VERTEX, label: 'press' });
    const shader = Shader.from({
      gl: { vertex: VERTEX, fragment: FRAGMENT, name: 'print' },
      resources: {
        uWorld: noiseTexture(),
        uGlass: noiseTexture(),
        uGrain: noiseTexture(),
        printUniforms: { uPage: { value: this.page, type: 'vec4<f32>' }, uHow: { value: this.how, type: 'vec4<f32>' }, uFine: { value: this.fine, type: 'vec4<f32>' } },
      },
    });
    this.resources = shader.resources as never;
    this.view = new PrintMesh({ geometry: new Geometry({ attributes: { aPos: { buffer: corners, format: 'float32x2' } }, topology: 'triangle-strip' }), shader, label: 'print' });
    this.view.blendMode = 'none';
    this.view.area.set(-1e6, -1e6, 1e6, 1e6);
  }

  /** 0..1. */
  set strength(x: number) {
    this.how[1] = x;
    this.how[2] = 1.5 * Math.min(1, x * 1e6);
    this.how[3] = x;
  }
  get strength(): number {
    return this.how[1]!;
  }

  attach(app: GameApp): void {
    this.update(app.visible);
    app.setPress(this);
  }

  feed(world: RenderTexture, glass: RenderTexture): void {
    this.resources['uWorld'] = world.source;
    this.resources['uGlass'] = glass.source;
    this.fine[0] = world.source.pixelWidth;
    this.fine[1] = world.source.pixelHeight;
    this.fine[2] = world.source.pixelWidth < glass.source.pixelWidth ? 1 : 0;
  }

  update(visible: { x: number; y: number; width: number; height: number }): void {
    this.page.set([visible.x, visible.y, visible.width, visible.height]);
    const u = this.resources.printUniforms.uniforms;
    u['uPage'] = this.page;
    u['uHow'] = this.how;
    u['uFine'] = this.fine;
  }
}
