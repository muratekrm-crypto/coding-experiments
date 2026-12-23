import { defaultFilterVert, Filter, GlProgram, Rectangle, type Container } from 'pixi.js';
import { DOT_ANGLE, noiseTexture } from '../ink.ts';
import { INK, PAPER, rgb } from '../palette.ts';

const v3 = (c: number): string => `vec3(${rgb(c).map((v) => v.toFixed(4)).join(', ')})`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform sampler2D uGrain;
uniform vec4 uInputSize;    // of the texture: size, 1 / size
uniform vec4 uInputClamp;
uniform vec4 uPage;         // design units: left, top, width, height
uniform vec4 uHow;          // design units per logical pixel, strength, slip, vignette
const vec3 LUMA = vec3(0.30, 0.59, 0.11);
void main() {
  vec4 src = texture(uTexture, vTextureCoord);
  vec2 here = uPage.xy + vTextureCoord * uInputSize.xy * uHow.x;
  vec3 paper = texture(uGrain, here / 256.0).rgb;
  float k = uHow.y;
  float l = dot(src.rgb, LUMA);

  // The colour plates lie a hair beside the ink. Only colour slips, the light and dark of the line stays: text keeps its edge.
  vec2 slip = uHow.z * uInputSize.zw / uHow.x * (1.0 + 0.6 * (paper.gb - 0.5));
  vec3 off = texture(uTexture, clamp(vTextureCoord - slip, uInputClamp.xy, uInputClamp.zw)).rgb;
  vec3 c = src.rgb + (off - dot(off, LUMA) - src.rgb + l) * 0.7 * k * smoothstep(0.02, 0.2, l);

  // Paper: fine grain everywhere, broad unevenness of the ink, and dry ink in the darkest parts.
  c *= 1.0 + (paper.r - 0.5) * 0.085 * k + (texture(uGrain, here / 1450.0).g - 0.5) * 0.035 * k;
  float dark = 1.0 - smoothstep(0.09, 0.24, l);
  c += ${v3(PAPER)} * dark * max(0.0, paper.r - 0.56) * 0.2 * k * src.a;

  // Dots of ink, as a screen printer cannot help having: faint between ink and mid-tones, and gathering in the corners.
  vec2 g = mat2(${Math.cos(DOT_ANGLE).toFixed(4)}, ${(-Math.sin(DOT_ANGLE)).toFixed(4)}, ${Math.sin(DOT_ANGLE).toFixed(4)}, ${Math.cos(DOT_ANGLE).toFixed(4)}) * here / 6.0;
  float d = length(fract(g) - 0.5);
  float aa = max(fwidth(g.x) + fwidth(g.y), 0.001) * 0.6;
  float shade = smoothstep(0.13, 0.19, l) * (1.0 - smoothstep(0.24, 0.32, l));
  c = mix(c, ${v3(INK)} * src.a, smoothstep(0.33 + aa, 0.33 - aa, d) * shade * 0.14 * k);
  vec2 q = abs((here - uPage.xy) / uPage.zw - 0.5) * 2.0;
  float corner = smoothstep(1.08, 1.5, length(q * q)) * uHow.w;
  float r = 0.6 * sqrt(corner * 0.3);
  c = mix(c, ${v3(INK)} * src.a, smoothstep(r + aa, r - aa, d) * step(0.01, corner) * 0.42);
  // Where nothing is painted the page's own colour stays.
  finalColor = vec4(min(c, src.a), src.a);
}
`;

/**
 * The whole picture as a print (design §8): a hair of misregistration, grain, dry ink, a breath of halftone. One pass, four
 * texture reads.
 *
 *   const print = new PrintFilter();
 *   print.attach(app.stage, app.visible);                              // scene and HUD
 *   app.clock.onFrame(() => print.update(app.visible, app.scale));     // follows the window
 */
export class PrintFilter extends Filter {
  private readonly page = new Float32Array(4);
  private readonly how = new Float32Array([1, 1, 1.5, 1]);
  private readonly area = new Rectangle();

  constructor() {
    super({
      glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment: FRAGMENT, name: 'print' }),
      resources: {
        uGrain: noiseTexture(),
        printUniforms: { uPage: { value: new Float32Array(4), type: 'vec4<f32>' }, uHow: { value: new Float32Array(4), type: 'vec4<f32>' } },
      },
      resolution: 'inherit',
      antialias: 'inherit',
    });
  }

  /** 0..1. 0 also skips the pass. */
  set strength(x: number) {
    this.how[1] = x;
    this.how[2] = 1.5;
    this.how[3] = x;
    this.enabled = x > 0;
  }
  get strength(): number {
    return this.enabled ? this.how[1]! : 0;
  }

  attach(c: Container, visible: { x: number; y: number; width: number; height: number }): void {
    this.area.copyFrom(visible as Rectangle);
    c.filterArea = this.area; // Told, not measured: Pixi would otherwise walk through the whole scene.
    c.filters = [this];
  }

  /** `scale` = CSS pixels per design unit. */
  update(visible: { x: number; y: number; width: number; height: number }, scale: number): void {
    this.area.copyFrom(visible as Rectangle);
    this.page.set([visible.x, visible.y, visible.width, visible.height]);
    this.how[0] = 1 / scale;
    const u = this.resources.printUniforms.uniforms;
    u.uPage = this.page;
    u.uHow = this.how;
  }
}
