// The ONE shared building material: MeshStandardMaterial + onBeforeCompile.
//
// Everything is procedural from the compact per-vertex data written by buildingMesh.js:
//  * flat shading (normals from derivatives) → roof vs wall is decided per fragment;
//  * walls: windows from "window cells" (integer per wall, so no window straddles a corner) and
//    storeys counted DOWN from the roof line (windows line up with the cornice even where SF's
//    hills expose extra wall at the bottom); styles: Victorian row houses, apartments, stone
//    offices, glass curtain walls (reflective, uses scene.environment), ribbon windows, industrial;
//  * box-filtered window masks and distance-averaged lighting → no moiré / sparkle far away;
//  * night: per-window lit pattern (warm/cool, dark floors, offices emptying late), shopfronts,
//    a faint street-light glow on the lowest storeys;
//  * small buildings "grow out of the ground" over the LOD fade band instead of popping.
import * as THREE from 'three';
import { stylesGLSL, STYLE } from './styles.js';
import { FLAG_SMALL, FLAG_BOX, FLAG_SHOP, H_SCALE, H_OFFSET, POS_SCALE } from './buildingMesh.js';

const VERT_PARS = /* glsl */ `
attribute vec4 aPos;    // quantised xyz (also bound as 'position'), w = window cells
attribute vec2 aCell;   // (height above street + offset) * scale, depth below roof * scale
attribute vec4 aStyle;  // style, palette, flags, variant
attribute vec4 aRoof;   // roof sRGB (normalized), seed byte
uniform vec4 uSmallFade; // start, end (m), enabled, unused
varying vec3 vFac;
flat varying vec4 vSty;
flat varying vec4 vRoofC;
flat varying float vSeed;
`;

const VERT_BEGIN = /* glsl */ `
vec3 transformed = vec3( position );
vFac = vec3( aPos.w, aCell.x * ${(1 / H_SCALE).toFixed(6)} - ${H_OFFSET.toFixed(1)}, aCell.y * ${(1 / H_SCALE).toFixed(6)} );
vSty = aStyle;
vRoofC = aRoof;
vSeed = aStyle.w * 256.0 + floor( aRoof.a * 255.0 + 0.5 );
if ( mod( aStyle.z + 0.5, 2.0 ) >= 1.0 && uSmallFade.z > 0.5 ) {
  // small building: collapse to street level across the LOD fade band (grows back as you approach).
  // 3D distance, so from high above the small-building disc shrinks with altitude.
  vec4 cityWp = modelMatrix * vec4( position, 1.0 );
  float cityD = distance( cityWp.xyz, cameraPosition );
  float cityF = 1.0 - smoothstep( uSmallFade.x, uSmallFade.y, cityD );
  transformed.y -= vFac.y * ${POS_SCALE.toFixed(1)} * ( 1.0 - cityF );
}
`;

const FRAG_PARS = /* glsl */ `
varying vec3 vFac;
flat varying vec4 vSty;
flat varying vec4 vRoofC;
flat varying float vSeed;
uniform float uNight;   // 0 day .. 1 night
uniform vec4 uLit;      // residential lit fraction, office lit fraction, window intensity, shop fraction

float cityH12( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}
// ∫0^x of a period-1 pulse that is 1 on [a, b]
float cityPulseInt( float x, float a, float b ) {
  return floor( x ) * ( b - a ) + clamp( fract( x ), a, b ) - a;
}
// box-filtered pulse over a footprint of width w (in pulse periods): exact average, no aliasing
float cityPulse( float x, float a, float b, float w ) {
  w = max( w, 1e-4 );
  return ( cityPulseInt( x + 0.5 * w, a, b ) - cityPulseInt( x - 0.5 * w, a, b ) ) / w;
}
// box-filtered step (0 below e, 1 above) over footprint w
float cityStep( float e, float x, float w ) {
  return clamp( ( x - e ) / max( w, 1e-4 ) + 0.5, 0.0, 1.0 );
}
`;

const FRAG_COLOR = /* glsl */ `
// NOTE: every derivative is taken here, before any branching (derivatives are undefined in
// non-uniform control flow).
vec3 cityNV = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );
vec3 cityNW = normalize( ( vec4( cityNV, 0.0 ) * viewMatrix ).xyz );
int citySid = int( vSty.x + 0.5 );
float cityFlags = vSty.z + 0.5;
bool cityBox = mod( floor( cityFlags / ${FLAG_BOX.toFixed(1)} ), 2.0 ) >= 1.0;
bool cityShop = mod( floor( cityFlags / ${FLAG_SHOP.toFixed(1)} ), 2.0 ) >= 1.0;
float cityVar = vSty.w / 255.0;
vec3 cityRoofCol = pow( vRoofC.rgb, vec3( 2.2 ) );
float cU = vFac.x;
float cHb = vFac.y;
float cHt = vFac.z;
float cFloorH = STYLE_FLOOR[ citySid ];
float cParapet = citySid == ${STYLE.GLASS} ? 1.4 : citySid == ${STYLE.VICTORIAN} ? 0.75 : 1.0;
float cFy = ( cHt - cParapet ) / cFloorH;
float cFwU = max( fwidth( cU ), 1e-4 );
float cFwY = max( fwidth( cFy ), 1e-4 );
float cFwH = max( fwidth( cHt ), 1e-4 );
float cFwB = max( fwidth( cHb ), 1e-4 );
vec3 cityAlb;
float cityRough = 0.9;
float cityMetal = 0.0;
vec3 cityEmit = vec3( 0.0 );

if ( cityNW.y > 0.55 ) {
  // ---- roof: satellite colour, slightly lifted (imagery roofs read darker than lit roofs)
  cityAlb = cityRoofCol * ( 0.95 + 0.2 * fract( vSeed * 0.0137 ) );
  cityAlb = mix( cityAlb, vec3( dot( cityAlb, vec3( 0.333 ) ) ), 0.15 );
  cityRough = 0.92;
} else if ( cityBox || citySid == ${STYLE.PLAIN} ) {
  // ---- rooftop boxes / sheds: plain
  cityAlb = ( cityBox ? cityRoofCol : CITY_PALETTE[ int( vSty.y + 0.5 ) ] ) * ( 0.85 + 0.1 * cityVar );
  cityRough = 0.8;
} else {
  // ---- facades
  vec3 wall = CITY_PALETTE[ int( vSty.y + 0.5 ) ] * ( 0.9 + 0.18 * cityVar );
  vec4 wr = STYLE_WIN[ citySid ];
  float below = cityStep( 0.0, cFy, cFwY ); // 0 on the cParapet band
  float wx = cityPulse( cU, wr.x, wr.y, cFwU );
  float wy = cityPulse( cFy, wr.z, wr.w, cFwY );
  float winM = wx * wy * below;
  float ci = floor( cU );
  float fi = floor( cFy );
  float rW = cityH12( vec2( ci * 1.37 + vSeed * 0.0171, fi * 2.11 + vSeed * 0.0053 ) );
  float rF = cityH12( vec2( fi * 3.7 + 11.0, vSeed * 0.0213 + 5.3 ) );
  // detail fades (0 = sharp, 1 = sub-pixel)
  float aCell = smoothstep( 0.3, 0.9, cFwU );
  float aFloor = smoothstep( 0.3, 0.9, cFwY );

  vec3 glass;
  float gRough;
  float gMetal;
  bool office = citySid == ${STYLE.OFFICE} || citySid == ${STYLE.GLASS} || citySid == ${STYLE.BANDED};
  if ( citySid == ${STYLE.GLASS} ) {
    // coated curtain wall: mostly a (tinted) mirror of the sky — metal workflow gives F0 ≈ albedo
    vec3 tint = GLASS_TINT[ int( mod( vSty.w, 6.0 ) ) ];
    glass = mix( tint, vec3( dot( tint, vec3( 0.333 ) ) ), 0.3 ) * 1.9 + 0.08;
    glass *= 0.9 + 0.2 * mix( rF, 0.5, aFloor );
    gRough = 0.06 + 0.08 * cityVar;
    gMetal = 0.85;
  } else if ( citySid == ${STYLE.BANDED} ) {
    glass = vec3( 0.13, 0.15, 0.17 );
    gRough = 0.1;
    gMetal = 0.85;
  } else {
    // punched windows: dark glass, some with blinds/curtains
    // window glass: reflects the sky/street (F0 ≈ 0.1) over a dim interior; some blinds/curtains
    float blinds = step( 0.78, rW ) * ( 1.0 - aCell );
    glass = mix( vec3( 0.2, 0.215, 0.23 ) * ( 0.8 + 0.4 * rW ), vec3( 0.42, 0.38, 0.32 ), blinds * 0.6 + 0.1 * aCell );
    gRough = mix( 0.12, 0.5, blinds );
    gMetal = 0.5 * ( 1.0 - blinds );
  }

  if ( citySid == ${STYLE.VICTORIAN} ) {
    // white frames round the windows + cornice band under the cParapet
    float fx = cityPulse( cU, wr.x - 0.07, wr.y + 0.07, cFwU );
    float fz = cityPulse( cFy, wr.z - 0.06, wr.w + 0.07, cFwY );
    float frame = clamp( fx * fz * below - winM, 0.0, 1.0 );
    wall = mix( wall, vec3( 0.86, 0.85, 0.82 ), frame * 0.85 );
    float cornice = ( 1.0 - cityStep( 0.55, cHt, cFwH ) ) * cityStep( 0.15, cHt, cFwH );
    wall = mix( wall, vec3( 0.88, 0.87, 0.84 ), cornice * 0.8 );
  } else if ( citySid != ${STYLE.GLASS} ) {
    float cap = 1.0 - cityStep( 0.25, cHt, cFwH );
    wall *= 1.0 - 0.25 * cap;
  }

  // shopfronts on the ground floor
  float shop = 0.0;
  if ( cityShop ) {
    float g = ( 1.0 - cityStep( 3.3, cHb, cFwB ) ) * cityStep( 0.35, cHb, cFwB );
    shop = g * cityPulse( cU, 0.05, 0.95, cFwU );
    float sign = ( 1.0 - cityStep( 4.1, cHb, cFwB ) ) * cityStep( 3.35, cHb, cFwB );
    vec3 signCol = vec3( 0.25 + 0.6 * cityH12( vec2( ci, 7.0 ) ), 0.2 + 0.5 * cityH12( vec2( ci, 9.0 ) ), 0.2 + 0.4 * cityH12( vec2( ci, 3.0 ) ) );
    wall = mix( wall, signCol * signCol, sign * 0.7 * ( 1.0 - aCell ) );
    winM = mix( winM, 0.0, g );
  }
  // industrial roll-up doors
  if ( citySid == ${STYLE.INDUSTRIAL} ) {
    float door = step( cityH12( vec2( ci, vSeed ) ), 0.28 ) * ( 1.0 - cityStep( 4.2, cHb, cFwB ) ) * cityPulse( cU, 0.18, 0.82, cFwU );
    float ribs = 0.9 + 0.1 * cityPulse( cHb * 3.0, 0.0, 0.5, cFwB * 3.0 );
    wall = mix( wall, vec3( 0.42, 0.43, 0.44 ) * ribs, door * ( 1.0 - aCell ) );
  }
  // grime towards the street, slightly brighter upper storeys
  wall *= 0.88 + 0.12 * smoothstep( 0.0, 8.0, cHb );

  float glassM = max( winM, shop );
  cityAlb = mix( wall, glass, glassM );
  cityRough = mix( 0.86, gRough, glassM );
  cityMetal = mix( 0.0, gMetal, glassM );

  // ---- night windows
  if ( uNight > 0.001 ) {
    // per-building occupancy: some towers mostly dark, some blazing
    float bld = 0.35 + 1.3 * cityH12( vec2( vSeed * 0.731, 17.0 ) );
    float litCell;
    float litAvg;
    float pOffice = clamp( uLit.y * bld, 0.0, 1.0 );
    float pRes = clamp( uLit.x * bld, 0.0, 0.95 );
    // floor pattern box-filtered over the pixel footprint (2 taps) so lit/dark storeys survive
    // to ~1 storey per pixel instead of collapsing into a uniform grey
    float y0 = cFy - 0.5 * cFwY;
    float f0 = floor( y0 );
    float f1 = floor( cFy + 0.5 * cFwY );
    float t0 = f1 > f0 ? clamp( ( f1 - y0 ) / cFwY, 0.0, 1.0 ) : 1.0;
    float rF0 = cityH12( vec2( f0 * 3.7 + 11.0, vSeed * 0.0213 + 5.3 ) );
    float rF1 = cityH12( vec2( f1 * 3.7 + 11.0, vSeed * 0.0213 + 5.3 ) );
    float litFloor;
    if ( office ) {
      float on0 = step( rF0, pOffice );
      float on1 = step( rF1, pOffice );
      float onF = step( rF, pOffice );
      // lit floors are patchy: clusters of lit bays along the floor, not a uniform band
      float cluster = cityH12( vec2( floor( ci / 5.0 ) * 1.3 + fi * 0.7, vSeed * 0.013 ) );
      litCell = onF * step( rW, 0.25 + 0.7 * cluster ) + ( 1.0 - onF ) * step( rW, 0.05 ) * 0.35;
      litFloor = mix( on1, on0, t0 ) * 0.6 + 0.02;
      litAvg = pOffice * 0.6 + 0.02;
    } else {
      float p = min( pRes / 0.86, 1.0 );
      litCell = step( 0.14, rF ) * step( rW, p );
      litFloor = mix( step( 0.14, rF1 ), step( 0.14, rF0 ), t0 ) * p;
      litAvg = 0.86 * p;
    }
    float lit = mix( mix( litCell, litFloor, aCell ), litAvg, smoothstep( 0.9, 2.5, cFwY ) );
    float rC = cityH12( vec2( ci * 0.73 + 3.1, fi * 1.91 + vSeed * 0.011 ) );
    vec3 warm = vec3( 1.0, 0.64, 0.32 );
    vec3 cool = vec3( 0.74, 0.84, 1.0 );
    vec3 lc = mix( warm, cool, office ? step( 0.35, rC ) : step( 0.82, rC ) );
    lc = mix( lc, office ? vec3( 0.95, 0.86, 0.68 ) : vec3( 1.0, 0.7, 0.42 ), aCell );
    float inten = uLit.z * mix( 0.45 + 0.9 * rC, 0.85, aCell ) * ( office ? 0.8 : 0.75 );
    if ( citySid == ${STYLE.GLASS} || citySid == ${STYLE.BANDED} ) {
      // interiors seen through curtain walls: bright ceiling strip, dimmer below
      float band = mix( 0.35 + 0.65 * ( 1.0 - smoothstep( 0.0, 0.45, fract( cFy ) - wr.z ) ), 0.55, aFloor );
      inten *= 0.8 * band;
    }
    // unresolved windows glow a little less than the sum of their parts (reads as glitter, not haze)
    inten *= mix( 1.0, 0.7, aCell );
    // interiors: brighter towards the ceiling, curtains/furniture break up some panes (near only)
    float wyIn = clamp( ( fract( cFy ) - wr.z ) / max( wr.w - wr.z, 0.01 ), 0.0, 1.0 ); // 0 top … 1 sill
    float interior = mix( 1.0, 0.55 + 0.45 * ( 1.0 - wyIn ) * ( 0.6 + 0.4 * rC ), ( 1.0 - aCell ) * ( 1.0 - aFloor ) );
    inten *= interior;
    cityEmit += lc * lit * winM * inten;
    // shops: mostly lit in the evening
    cityEmit += vec3( 1.0, 0.74, 0.46 ) * shop * step( rW, uLit.w ) * uLit.z * 0.55;
    // street-light glow on the lowest storeys
    cityEmit += wall * vec3( 1.0, 0.62, 0.3 ) * 0.045 * ( 1.0 - smoothstep( 2.0, 12.0, cHb ) );
    cityEmit *= uNight;
  }
}
diffuseColor.rgb = cityAlb;
`;

/**
 * Creates the shared facade material.
 * @returns {{ material: THREE.MeshStandardMaterial, uniforms: object }}
 */
export function createFacadeMaterial() {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
    envMapIntensity: 1.0,
  });
  material.name = 'city-facade';
  const uniforms = {
    uNight: { value: 0 },
    uLit: { value: new THREE.Vector4(0.35, 0.3, 2.0, 0.6) },
    uSmallFade: { value: new THREE.Vector4(2500, 3200, 1, 0) },
  };
  const glslTables = stylesGLSL();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', VERT_BEGIN);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${glslTables}\n${FRAG_PARS}`)
      .replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cityRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cityMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cityEmit;');
  };
  material.customProgramCacheKey = () => 'city-facade-v2';
  return { material, uniforms };
}

export { FLAG_SMALL };
