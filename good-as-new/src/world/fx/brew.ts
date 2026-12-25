/**
 * What tea does to light. The liquids of the set are puddles: they have a colour and hide what is
 * under them. A glass of tea is a body with light behind it. So this one asks for every point how
 * long the look runs through the liquid, bent on its way in and out, and takes from the light of the
 * room what that much tea swallows: blue at once, green soon, red last.
 */
import { Matrix4, Vector2 } from 'three';
import type { Materials, SceneMaterial } from '../render/materials.ts';

/** Share that is left of red, green and blue after a centimetre of strong tea. */
const LEFT = [0.6, 0.235, 0.05] as const;

const glsl = (walls: number): string => /* glsl */ `
uniform mat4 uGlass;               // from the world into the glass
uniform vec2 uWall[${walls}];      // radius and height of its inside, from the bottom up
uniform float uFull;               // height of the tea
const vec3 SWALLOWS = vec3(${LEFT.map((left) => (-Math.log(left) * 100).toFixed(2)).join(', ')});  // per metre

float wall(float y) {
  float r = uWall[0].x;
  for (int i = 1; i < ${walls}; i++) r = mix(r, uWall[i].x, clamp((y - uWall[i - 1].y) / (uWall[i].y - uWall[i - 1].y), 0.0, 1.0));
  return r;
}

/** Metres of tea on the way from p, and in out where it leaves the glass. */
float brew(vec3 p, vec3 d, out vec3 end) {
  const float STEP = 0.0028;
  float sum = 0.0;
  for (int i = 0; i < 26; i++) {
    vec3 q = p + d * STEP * (float(i) + 0.5);
    float room = min(wall(q.y) - length(q.xz), q.y - uWall[0].y + 0.001);
    // Waves stand higher than the tea does at rest: only what goes up can leave it there.
    if (d.y > 0.0) room = min(room, uFull - q.y);
    float much = clamp(room / STEP + 0.5, 0.0, 1.0);
    sum += much * STEP;
    if (much <= 0.0 && i > 1) break;
  }
  end = p + d * sum;
  return sum;
}

void main() {
  vec3 eye = normalize(cameraPosition - vPos);
  vec3 plain = plainNormal();
  bool top = vMask.x > 0.5;
  mat3 turn = mat3(uGlass);
  vec3 p = (uGlass * vec4(vPos, 1.0)).xyz;
  vec3 d = refract(-eye, plain, 0.75);
  vec3 end;
  vec3 local = turn * d;
  float way = brew(p, local, end);
  vec3 left = exp(-SWALLOWS * way);
  // Out again through the far wall. A round glass of something turns the room upside down.
  vec3 rim = normalize(vec3(end.x, 0.0, end.z) + vec3(1e-5, 0.0, 0.0));
  rim = normalize(mix(rim, vec3(0.0, -1.0, 0.0), smoothstep(0.007, 0.001, end.y - uWall[0].y)));
  // Seen too flat, the wall is a mirror from inside. It becomes one little by little.
  float straight = max(dot(local, rim), 0.0), bent = 1.0 - 1.77 * (1.0 - straight * straight);
  vec3 leaves = 1.33 * local + (sqrt(max(bent, 0.0)) - 1.33 * straight) * rim;
  leaves = normalize(mix(reflect(local, rim), normalize(leaves), smoothstep(0.0, 0.3, bent)) * turn);

  // The picture of the room doesn't know how light it is just here.
  vec3 around = fromVolume(leaves);
  float here = clamp(lum(around) / max(lum(surroundings(vPos, leaves, 1.0, vNormalIn.w)), 1e-4), 0.05, 1.6);
  vec3 behind = mix(surroundings(vPos, leaves, 0.32, vNormalIn.w) * here, around, 0.18);
  vec3 light = behind;
  // What stands behind the glass and shines comes through as well, and a little goes astray in it.
  light += uSunColour * sunlit(vPos, uSunTo, vNormalIn.w) * (0.06 + 1.6 * pow(max(dot(leaves, uSunTo), 0.0), 10.0));
  vec3 to;
  float distance;
  vec3 lamp = lampLight(vPos, to, distance);
  light += lamp * (0.07 + 1.6 * pow(max(dot(leaves, to), 0.0), 10.0));
  light *= left;
  light += (around + lamp * 0.3) * vec3(0.05, 0.008, 0.001) * (1.0 - left.g);

  // Its skin. On the sides that is where it touches the glass, which has its own.
  float f = top ? 0.02 + 0.98 * fresnel(max(dot(plain, eye), 0.0)) : 0.0;
  if (top) {
    light = light * (1.0 - f) + surroundings(vPos, reflect(-eye, plain), 0.03, vNormalIn.w) * f * min(1.0, here);
    light += PI * f * (uSunColour * sunlit(vPos, plain, vNormalIn.w) * highlight(plain, uSunTo, eye, plain, 0.12, 0.0)
      + lamp * highlight(plain, to, eye, plain, 0.12, 0.0));
  }
  oColour = vec4(squeezed(light), 1.0);
  writeShape(plain, 251.0);
}
`;

export interface Brew {
  /** For its two meshes: `mask.x` is 1 on the skin and 0 on the sides. */
  material: SceneMaterial;
  /** Where the glass is. */
  glass: Matrix4;
  full: { value: number };
}

/** A liquid of the set with its last word taken from it. `walls`: radius and height of the inside, from the bottom up. */
export function brew(materials: Materials, walls: readonly (readonly [number, number])[]): Brew {
  const material = materials.liquid();
  const [glass, full] = [new Matrix4(), { value: 0 }];
  const own = { uGlass: { value: glass }, uWall: { value: walls.map(([r, y]) => new Vector2(r, y)) }, uFull: full };
  Object.assign(material.uniforms, own);
  const code = glsl(walls.length);
  // Every change of quality writes the shader anew, so this has to come after each of them.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.slice(0, shader.fragmentShader.lastIndexOf('void main() {')) + code;
  };
  material.customProgramCacheKey = () => `brew ${walls.length}`;
  // Nothing sharp is seen through it, so it can stand in the way like anything solid.
  material.transparent = false;
  material.depthWrite = true;
  return { material, glass, full };
}

/**
 * The glass round it. A pane of the set gives back light for its front and its back at once, but
 * this one has both of them as walls, and with tea behind it the inner one hardly gives any.
 */
export function washed(materials: Materials): SceneMaterial {
  const material = materials.glass({ tint: 0.03, clean: 1 });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('f * 1.9', 'f * 0.7');
  };
  material.customProgramCacheKey = () => 'washed glass';
  return material;
}
