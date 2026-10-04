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
  vec3 dryG = gr * vec3( 2.0, 1.5, 0.85 ) * ( 0.8 + 0.35 * nz3.g );
  float greenness = smoothstep( 0.55, 0.8, nz.g ) * 0.5;
  vec3 g = mix( dryG, gr * 1.05, greenness );
  wDirt = smoothstep( 0.55, 0.8, nz.r * 0.55 + nz2.r * 0.3 + nz3.r * 0.15 ) * 0.8;
  col = mix( g, dirt * vec3( 0.78, 0.74, 0.7 ), wDirt );
  // shrubs / dark clumps
  float shrub = smoothstep( 0.72, 0.8, nz3.b ) * ( 1.0 - wDirt );
  col = mix( col, gr * vec3( 0.55, 0.62, 0.45 ), shrub );
  col *= 0.85 + 0.3 * nz2.a;
  rough = 0.95;
}
`;

// LA-basin land use by world position (needs uNoise, uGrass, uDirt). r = distance from venue centre.
// Returns albedo + roughness. Zones: parking lots ring, dry fields/roads, suburban/industrial grid far out.
export const LANDUSE_GLSL = /* glsl */`
float lu_h( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float lu_line( float x, float w, float aa ) { return 1.0 - smoothstep( w - aa, w + aa, abs( x ) ); }
void landUse( vec3 wp, float r, out vec3 col, out float rough ) {
  float wd; terrainSample( wp, col, rough, wd );
  vec2 p = wp.xz;
  float aaP = max( fwidth( p.x ) + fwidth( p.y ), 1e-3 );
  vec4 nz = texture2D( uNoise, p * 0.00021 + 0.13 );
  // ---- urban grid beyond ~1.3 km (110 m blocks, 18 m streets), aligned with the venue axes
  float urb = smoothstep( 1250.0, 1700.0, r + ( nz.r - 0.5 ) * 500.0 );
  if ( urb > 0.0 ) {
    vec2 bsz = vec2( 128.0, 104.0 );
    vec2 cell = floor( p / bsz );
    vec2 lp = p - cell * bsz;
    float hb = lu_h( cell );
    float street = max( lu_line( lp.x - 9.0, 9.0, aaP ), lu_line( lp.y - 9.0, 9.0, aaP ) );
    // block content: houses (small roofs + trees), warehouses (big pale roofs), lots
    vec2 sub = floor( ( lp - 18.0 ) / vec2( 22.0, 17.0 ) );
    vec2 slp = ( lp - 18.0 ) - sub * vec2( 22.0, 17.0 );
    float hs = lu_h( cell * 7.0 + sub );
    vec3 roofCols[4];
    roofCols[0] = vec3( 0.20, 0.11, 0.08 ); roofCols[1] = vec3( 0.26, 0.25, 0.23 ); roofCols[2] = vec3( 0.13, 0.13, 0.13 ); roofCols[3] = vec3( 0.30, 0.19, 0.13 );
    vec3 roof = roofCols[ int( hs * 3.99 ) ];
    vec2 hj = vec2( lu_h( cell * 3.0 + sub ), lu_h( cell * 5.0 + sub ) ) * 3.0;
    float house = step( 2.0 + hj.x, slp.x ) * step( slp.x, 13.0 + hj.x ) * step( 2.5 + hj.y, slp.y ) * step( slp.y, 11.5 + hj.y ) * step( 0.12, hs );
    float tree = smoothstep( 0.5, 0.62, texture2D( uNoise, p * 0.017 ).b * 0.7 + texture2D( uNoise, p * 0.06 ).g * 0.3 );
    vec3 yard = col * vec3( 0.6, 0.85, 0.55 );
    vec3 c = mix( yard, roof, house );
    c = mix( c, vec3( 0.035, 0.05, 0.028 ), tree * ( 1.0 - house * 0.6 ) );
    // warehouses / industry in some blocks (Fontana)
    float ware = step( 0.72, hb );
    vec3 wcol = mix( vec3( 0.42, 0.42, 0.41 ), vec3( 0.3, 0.3, 0.29 ), step( 0.86, hb ) );
    float wroof = step( 22.0, lp.x ) * step( lp.x, 118.0 ) * step( 24.0, lp.y ) * step( lp.y, 92.0 );
    c = mix( c, mix( vec3( 0.16 ), wcol, wroof ), ware );
    c = mix( c, vec3( 0.075, 0.075, 0.08 ), street );
    // arterial roads every 8 blocks
    vec2 art = mod( p + vec2( 64.0, 52.0 ), bsz * 8.0 ) - bsz * 4.0;
    c = mix( c, vec3( 0.085 ), max( lu_line( art.x, 14.0, aaP ), lu_line( art.y, 14.0, aaP ) ) );
    col = mix( col, c, urb );
    rough = mix( rough, 0.9, urb );
  }
}
`;
