// The light, in GLSL. Coordinates are stage pixels; `day` is what a lamp makes of a white cloth.

const lamplight = `
uniform mat3 uToStage;
uniform vec4 uFromStage; // the way back, for directions only
uniform vec4 uLamp;      // x, y, reach, strength
uniform vec4 uStreet;    // x, y, reach, strength of the light that comes through the door
uniform vec3 uHeart;
uniform vec3 uMiddle;
uniform vec3 uRim;
uniform vec3 uFar;
uniform vec3 uOutside;
uniform vec4 uRing;      // x, y, radius, strength of the wave that runs through the cloth
uniform float uHouse;    // where the stage ends and the house begins

vec2 fromStage(vec2 way) { return uFromStage.xy * way.x + uFromStage.zw * way.y; }

vec3 day(float d) {
  vec3 c = mix(uHeart, uMiddle, smoothstep(.17, .52, d));
  c = mix(c, uRim, smoothstep(.45, .86, d));
  c = mix(c, uFar, smoothstep(.78, 1.16, d));
  return c * (1. - .8 * smoothstep(1.05, 2., d));
}

vec3 light(vec2 p) {
  float strength = uLamp.w;
  vec2 from = (p - uLamp.xy) * vec2(1., 1.16);
  // A lamp that sinks loses its white heart first, then its reach.
  float d = length(from) / (uLamp.z * (.42 + .58 * min(strength, 1.6))) + max(0., 1. - strength) * .24;
  vec3 lamp = day(d) * smoothstep(0., .55, strength);
  float flare = max(0., strength - 1.);
  lamp += (uHeart - lamp) * min(.92, flare * smoothstep(1.5, 0., d));
  float s = length((p - uStreet.xy) * vec2(1.25, .8)) / uStreet.z;
  vec3 street = uOutside * uStreet.w * exp(-s * s * 2.4);
  return 1. - (1. - lamp) * (1. - min(street, 1.));
}
`

const noise = `
float hash(vec2 p) {
  p = fract(p * vec2(.1031, .11369));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
`

/** The lit picture, small, and only its bright places: what will bleed and shine through the dust. */
export const brightSource = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputClamp;
${lamplight}
void main() {
  vec2 p = (uToStage * vec3(vTextureCoord, 1.)).xy;
  vec4 hide = texture(uTexture, clamp(vTextureCoord, uInputClamp.xy, uInputClamp.zw));
  vec3 lit = light(p) * (hide.rgb + 1. - hide.a) * step(p.y, uHouse);
  float bright = max(lit.r, max(lit.g, lit.b));
  finalColor = vec4(lit * smoothstep(.3, 1., bright), 1.);
}
`

/** One direction of a soft blur. */
export const blurSource = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputClamp;
uniform vec4 uInputSize;
uniform vec2 uWay;
vec3 at(float k) { return texture(uTexture, clamp(vTextureCoord + uWay * uInputSize.zw * k, uInputClamp.xy, uInputClamp.zw)).rgb; }
void main() {
  vec3 c = at(0.) * .196;
  c += (at(1.4) + at(-1.4)) * .175;
  c += (at(3.3) + at(-3.3)) * .121;
  c += (at(5.2) + at(-5.2)) * .066;
  c += (at(7.1) + at(-7.1)) * .04;
  finalColor = vec4(c, 1.);
}
`

/** Light drawn out away from the lamp: beams in the dust, broken by everything that stands before it. */
export const beamSource = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputClamp;
${lamplight}
${noise}
void main() {
  vec2 p = (uToStage * vec3(vTextureCoord, 1.)).xy;
  vec2 way = fromStage(uLamp.xy - p) * .62;
  float start = hash(gl_FragCoord.xy) * .08;
  vec3 sum = vec3(0.);
  float weight = 0.;
  for (int i = 0; i < 12; i++) {
    float t = (float(i) + start * 12.) / 12.;
    float w = 1. - .65 * t;
    sum += texture(uTexture, clamp(vTextureCoord + way * t, uInputClamp.xy, uInputClamp.zw)).rgb * w;
    weight += w;
  }
  finalColor = vec4(sum / weight, 1.);
}
`

/** Cloth, lamp, hide, bleeding light, beams and the dark house in one go. */
export const showSource = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform sampler2D uGlow;
uniform sampler2D uBeams;
uniform vec4 uInputClamp;
uniform vec4 uSmall;     // from our coordinates to those of the two small pictures, and their last point
uniform vec4 uWeave;     // width of a thread, its strength, time, alpha
uniform vec4 uBleed;     // glow, beams, vignette, shine of holes
uniform vec3 uHall;
uniform vec4 uCounter;    // x, y, reach, strength of the small lamp over the counter; it only falls on hide
${lamplight}
${noise}

float weave(vec2 p) {
  vec2 q = p / uWeave.x;
  vec2 thread = floor(q);
  vec2 f = fract(q) - .5;
  float over = mod(thread.x + thread.y, 2.);
  float bump = mix(f.x * f.x, f.y * f.y, over) * 4.;
  // No thread of linen is as thick as the next.
  float slub = cloud(vec2(p.x * .022, thread.y * 7.7)) + cloud(vec2(thread.x * 5.3, p.y * .03)) - 1.;
  return (bump - .33) * .8 + slub * 1.1;
}

void main() {
  vec2 p = (uToStage * vec3(vTextureCoord, 1.)).xy;
  vec2 uv = vTextureCoord;

  float swell = 0.;
  if (uRing.w > .001) {
    vec2 out_ = p - uRing.xy;
    float r = length(out_) + .001;
    float x = (r - uRing.z) / 62.;
    float band = exp(-x * x) * uRing.w * step(p.y, uHouse);
    swell = -x * band;
    uv += fromStage(out_ / r) * band * -13.;
    p += (out_ / r) * band * -13.;
  }
  uv = clamp(uv, uInputClamp.xy, uInputClamp.zw);

  vec4 hide = texture(uTexture, uv);
  vec3 cloth = light(p);
  float glare = min(cloth.r, min(cloth.g, cloth.b));
  float folds = cloud(vec2(p.x * .011 + p.y * .002, p.y * .0032 + uWeave.z * .03)) - .5;
  cloth *= 1. + weave(p) * uWeave.y * (1. - .62 * glare * glare) + folds * .07 + swell * .34;

  // Dyed hide keeps more of its own colour than a pure filter would: a red coat stays red on a green day.
  vec3 through = mix(cloth, vec3(dot(cloth, vec3(.36, .5, .14))) * vec3(1.05, 1., .94), .42 * hide.a);
  vec2 near = (p - uCounter.xy) / uCounter.z;
  through = 1. - (1. - min(through, 1.)) * (1. - vec3(1., .8, .5) * uCounter.w * exp(-dot(near, near)));
  vec3 lit = through * hide.rgb + cloth * (1. - hide.a);
  // Nothing is between us and the lamp where the hide is pierced.
  float hole = smoothstep(.8, .97, min(hide.r, min(hide.g, hide.b))) * smoothstep(.9, 1., hide.a);
  lit += hole * uBleed.w * (cloth * .5 + uMiddle * .16 * min(1., uLamp.w + uStreet.w * .4));

  vec2 small = min(uv * uSmall.xy, uSmall.zw);
  vec3 glow = texture(uGlow, small).rgb;
  vec3 beams = texture(uBeams, small).rgb;
  lit = 1. - (1. - min(lit, 1.)) * (1. - glow * uBleed.x) * (1. - beams * uBleed.y);

  vec2 corner = (p - vec2(640., 226.)) / vec2(760., 330.);
  lit *= 1. - uBleed.z * smoothstep(.55, 1.5, dot(corner, corner));

  float below = (p.y - uHouse) / (720. - uHouse);
  // The hall: what falls off the stage, and the dust in it. Lighter further down, or nobody would see the heads.
  float aisle = (p.x - 640.) / 760.;
  vec3 hall = uHall * mix(.62, 1.5, smoothstep(.25, 1., below)) * (1. - .35 * aisle * aisle) + beams * mix(.32, .12, smoothstep(0., .8, below)) * (1. - uHall);
  vec3 c = mix(lit, hall, smoothstep(uHouse - .7, uHouse + .7, p.y));
  c += (hash(gl_FragCoord.xy) - .5) / 160.;
  finalColor = vec4(c, 1.) * uWeave.w;
}
`

/** A puppet on its way to the cloth: far from it, it is large, soft and grey; pressed against it, sharp and coloured. */
export const focusSource = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputClamp;
uniform vec4 uInputSize;
uniform vec4 uSoft;      // blur in pixels, greyness, alpha, ghost
uniform vec3 uShade;
void main() {
  vec4 sum = vec4(0.);
  float weight = 0.;
  for (int i = 0; i < 20; i++) {
    float r = sqrt((float(i) + .5) / 20.);
    float a = float(i) * 2.39996;
    float w = 1. - .55 * r;
    vec2 at = vTextureCoord + vec2(cos(a), sin(a)) * r * uSoft.x * uInputSize.zw;
    sum += texture(uTexture, clamp(at, uInputClamp.xy, uInputClamp.zw)) * w;
    weight += w;
  }
  vec4 c = sum / weight;
  c.rgb = mix(c.rgb, uShade * c.a, uSoft.y);
  if (uSoft.w > 0.) {
    // Only ink and holes are left of a ghost.
    vec3 plain = c.rgb / max(c.a, .001);
    float bright = max(plain.r, max(plain.g, plain.b));
    float mark = max(smoothstep(.36, .2, bright), smoothstep(.86, .97, min(plain.r, min(plain.g, plain.b))));
    c = mix(c, vec4(uShade, 1.) * c.a * mix(.16, .85, mark), uSoft.w);
  }
  finalColor = c * uSoft.z;
}
`
