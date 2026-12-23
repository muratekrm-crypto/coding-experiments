/** The last step of every picture: from the light of the scene to colours on the screen, with the outline around what is marked. */
import { Camera, Scene, Vector2, Vector3, type IUniform, type Texture, type WebGLRenderer } from 'three';
import type { Look } from './look/look';
import { swapLook } from './look/swap';
import { inkColour } from './material/inks';
import { glass, glassShader } from './overlay/glass';
import { createScreen } from './screen';

/**
 * As a highlight, for the hands of the player: they cover the outline of what is behind them and get none along their own
 * edge. So far below zero that the softest edge of a hand counts as much as its middle.
 */
export const IN_HAND = -1000;

/** From the light of the scene to the light of the picture: one number for everybody who draws in colours of the picture. */
export const exposure: IUniform<number> = { value: 1 };

export interface FinishUniforms {
  uScene: IUniform<Texture | null>;
  uShapes: IUniform<Texture | null>;
  /** Pixels of the finished picture. */
  uSize: IUniform<Vector2>;
  uExposure: IUniform<number>;
  uTime: IUniform<number>;
  uOutline: IUniform<Vector3>;
  /** In pixels; 0 while nothing is marked, which saves its cost. */
  uOutlineWidth: IUniform<number>;
}

export interface Finish {
  readonly uniforms: FinishUniforms;
  setLook(look: Look): void;
  /** Onto the canvas. */
  draw(renderer: WebGLRenderer): void;
  dispose(): void;
}

const vertexShader = /* glsl */ `
precision highp float;
in vec2 position;
out vec2 vAt;
void main() {
  vAt = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShader = (look: string) => /* glsl */ `
precision highp float;
precision highp int;
in vec2 vAt;
layout(location = 0) out vec4 oColour;
uniform sampler2D uScene;
uniform sampler2D uShapes;
uniform vec2 uSize;
uniform float uExposure;
uniform float uTime;
uniform vec3 uOutline;
uniform float uOutlineWidth;

vec4 sceneAt(vec2 at) {
  return texture(uScene, at);
}

/** The same, softer with every level: 1 is half as sharp, 5 is a wash of light. Needs Look.softened. */
vec4 softAt(vec2 at, float level) {
  return textureLod(uScene, at, level);
}

/** What the look has written down about the surface there: see Look.shape. Needs Look.silhouettes. */
vec4 shapeAt(vec2 at) {
  return texture(uShapes, at);
}

${look}

${glassShader}

/** How much of a ring around this pixel lies on something marked. */
float markedAround(float radius) {
  float most = 0.0;
  vec2 unit = radius / uSize;
  for (int i = 0; i < 8; i++) {
    float turn = float(i) * 0.7853982;
    most = max(most, textureLod(uScene, vAt + vec2(cos(turn), sin(turn)) * unit, 0.0).a);
  }
  return min(most, 1.0);
}

void main() {
  vec3 colour = clamp(finish(vAt), 0.0, 1.0);
  if (uOutlineWidth > 0.0 && uGlass.x == 0.0) {
    // Below zero: a hand of the player, see IN_HAND.
    float free = 1.0 - min(abs(textureLod(uScene, vAt, 0.0).a), 1.0);
    // A dark hairline outside keeps the warm line readable on bright ground.
    colour = mix(colour, colour * 0.35, markedAround(uOutlineWidth + 1.25) * free * 0.75);
    colour = mix(colour, uOutline, markedAround(uOutlineWidth) * free);
  }
  if (uGlass.x > 0.0) colour = clamp(theatre(colour, vAt), 0.0, 1.0);
  vec3 shown = mix(colour * 12.92, 1.055 * pow(max(colour, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, colour));
  // Less than one step of the screen, so that skies show no bands.
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  oColour = vec4(shown + dither / 255.0, 1.0);
}
`;

export function createFinish(first: Look): Finish {
  const uniforms: FinishUniforms = {
    uScene: { value: null },
    uShapes: { value: null },
    uSize: { value: new Vector2(1, 1) },
    uExposure: exposure,
    uTime: { value: 0 },
    uOutline: { value: new Vector3(...inkColour('lamp')) },
    uOutlineWidth: { value: 0 },
  };
  const screen = createScreen('finish', { ...uniforms, ...glass });
  const { material, geometry } = screen;
  const scene = new Scene();
  scene.matrixWorldAutoUpdate = false;
  scene.add(screen);
  const camera = new Camera();
  material.vertexShader = vertexShader;

  let look: Look | null = null;

  function setLook(next: Look): void {
    swapLook(material, look, next);
    look = next;
    material.fragmentShader = fragmentShader(look.finish);
    material.needsUpdate = true;
  }
  setLook(first);

  return {
    uniforms,
    setLook,
    draw(renderer) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
