// GLSL snippets shared between the track surface, terrain and other ground materials.
// Requires the including shader to declare: sampler2D uGrass, uNoise.

export const GRASS_GLSL = /* glsl */`
// Mown infield turf in world space: two scales of blade texture, macro health variation and view-dependent
// mowing stripes (light/dark depending on whether the blades lean towards or away from the viewer).
void grassSample( vec3 wp, out vec3 col, out float rough ) {
  vec3 g1 = texture2D( uGrass, wp.xz / 2.5 ).rgb;
  vec3 g2 = texture2D( uGrass, wp.xz / 6.1 + 0.37 ).rgb;
  vec3 g = mix( g1, g2, 0.45 );
  vec4 nz = texture2D( uNoise, wp.xz * 0.0011 );
  vec4 nz2 = texture2D( uNoise, wp.xz * 0.0063 + 0.5 );
  float dry = smoothstep( 0.5, 0.85, nz.r * 0.65 + nz2.g * 0.35 );
  g = mix( g, g * vec3( 1.55, 1.2, 0.75 ), dry * 0.55 );
  g *= 0.82 + 0.32 * nz2.b;
  // stripes 7 m wide, parallel to the front stretch (x axis)
  float ph = wp.z / 7.0 * 3.14159265;
  float aa = max( fwidth( ph ), 1e-3 );
  float sgn = clamp( sin( ph ) / ( aa * 1.5 + 0.08 ), -1.0, 1.0 );
  vec2 vd = normalize( wp.xz - cameraPosition.xz + vec2( 1e-3 ) );
  float lean = vd.x * sgn;
  float dist = length( wp - cameraPosition );
  g *= 1.0 + 0.2 * lean * ( 0.5 + 0.5 * smoothstep( 30.0, 400.0, dist ) );
  col = g;
  rough = 0.93;
}
`;

// Natural surroundings: dry SoCal grass / dirt / scrub mix (world space).
export const TERRAIN_GLSL = /* glsl */`
void terrainSample( vec3 wp, out vec3 col, out float rough, out float wDirt ) {
  vec4 nz = texture2D( uNoise, wp.xz * 0.00045 );
  vec4 nz2 = texture2D( uNoise, wp.xz * 0.0031 + 0.21 );
  vec4 nz3 = texture2D( uNoise, wp.xz * 0.019 + 0.63 );
  vec3 gr = texture2D( uGrass, wp.xz / 3.1 ).rgb;
  vec3 dirt = texture2D( uDirt, wp.xz / 4.0 ).rgb;
  // dry golden grass
  vec3 dryG = gr * vec3( 2.1, 1.55, 0.9 );
  float greenness = smoothstep( 0.55, 0.8, nz.g ) * 0.6;
  vec3 g = mix( dryG, gr * 1.1, greenness );
  wDirt = smoothstep( 0.45, 0.7, nz.r * 0.55 + nz2.r * 0.3 + nz3.r * 0.15 );
  col = mix( g, dirt, wDirt );
  // shrubs / dark clumps
  float shrub = smoothstep( 0.72, 0.8, nz3.b ) * ( 1.0 - wDirt );
  col = mix( col, gr * vec3( 0.55, 0.62, 0.45 ), shrub );
  col *= 0.85 + 0.3 * nz2.a;
  rough = 0.95;
}
`;
