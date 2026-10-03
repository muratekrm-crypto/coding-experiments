// Aerial perspective for every fogged material (global ShaderChunk patch) + the venue-wide static sun-shadow
// map that our own materials sample beyond the range of the dynamic (player-following) shadow map.
//
// Fog model: exponential height fog (LA-basin haze). Optical depth is integrated analytically along the view ray;
// in-scatter colour = fitted horizon sky radiance (base + Henyey-Greenstein sun lobe), so distant geometry fades
// exactly into the sky at the horizon. Extinction is slightly wavelength dependent (distance turns bluish).
// Constants are baked into the chunk text when the world is created (the sun does not move during a race).
import * as THREE from 'three';

let _installed = null;

export function aerialGLSL(a, sunDir) {
  const v = (x) => `vec3(${x.x.toFixed(6)}, ${x.y.toFixed(6)}, ${x.z.toFixed(6)})`;
  return /* glsl */`
#ifndef LAIS_AERIAL
#define LAIS_AERIAL
const vec3 AER_BASE = ${v(a.color)};
const vec3 AER_SUN = ${v(a.sunColor)};
const vec3 AER_SUNDIR = ${v(sunDir)};
const float AER_G = ${a.g.toFixed(4)};
const float AER_SIGMA = ${a.sigma.toExponential(4)};
const float AER_H = ${a.height.toFixed(1)};
vec3 aerialInscatter( vec3 dirW ) {
  float mu = dot( dirW, AER_SUNDIR );
  float g2 = AER_G * AER_G;
  float hg = ( 1.0 - g2 ) / pow( 1.0 + g2 - 2.0 * AER_G * mu, 1.5 ) * ( pow( 1.0 + g2 - 2.0 * AER_G, 1.5 ) / ( 1.0 - g2 ) );
  return AER_BASE + AER_SUN * hg;
}
// rayW: world-space vector camera -> point (metres), camY: camera height. returns transmittance in .rgb
vec3 aerialTransmittance( vec3 rayW, float camY, float sigmaScale ) {
  float dist = length( rayW );
  float dy = rayW.y;
  float k = 1.0 / AER_H;
  float a = exp( -max( camY, 0.0 ) * k );
  float x = dy * k;
  float f = abs( x ) > 1e-3 ? ( 1.0 - exp( -x ) ) / x : 1.0 - 0.5 * x;
  float od = AER_SIGMA * sigmaScale * a * dist * f;
  return exp( -od * vec3( 0.82, 1.0, 1.25 ) );
}
vec3 applyAerial( vec3 col, vec3 rayW, float camY ) {
  vec3 T = aerialTransmittance( rayW, camY, 1.0 );
  vec3 dirW = rayW / max( length( rayW ), 1e-3 );
  return col * T + aerialInscatter( dirW ) * ( 1.0 - T );
}
#endif
`;
}

// Patch the global fog chunks. `scene.fog` must be a THREE.FogExp2 (any density): only USE_FOG matters.
export function installAerialFog(a, sunDir) {
  const glsl = aerialGLSL(a, sunDir);
  if (!_installed) {
    _installed = {
      fog_pars_vertex: THREE.ShaderChunk.fog_pars_vertex,
      fog_vertex: THREE.ShaderChunk.fog_vertex,
      fog_pars_fragment: THREE.ShaderChunk.fog_pars_fragment,
      fog_fragment: THREE.ShaderChunk.fog_fragment,
      tonemapping_fragment: THREE.ShaderChunk.tonemapping_fragment,
    };
  }
  const origTonemap = _installed.tonemapping_fragment;
  THREE.ShaderChunk.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogPosV;
#endif
`;
  THREE.ShaderChunk.fog_vertex = /* glsl */`
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogPosV = mvPosition.xyz;
#endif
`;
  THREE.ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogPosV;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${glsl}
#endif
`;
  // three applies fog_fragment AFTER tone mapping + colour-space conversion; aerial perspective must act on
  // linear scene radiance, so it runs at the start of tonemapping_fragment instead and fog_fragment is empty.
  THREE.ShaderChunk.fog_fragment = '';
  THREE.ShaderChunk.tonemapping_fragment = /* glsl */`
#ifdef USE_FOG
  {
    // view-space -> world-space ray (rigid view matrix: inverse rotation = transpose)
    vec3 rayW = ( vec4( vFogPosV, 0.0 ) * viewMatrix ).xyz;
    gl_FragColor.rgb = applyAerial( gl_FragColor.rgb, rayW, cameraPosition.y );
  }
#endif
` + origTonemap;
}

export function uninstallAerialFog() {
  if (!_installed) return;
  Object.assign(THREE.ShaderChunk, _installed);
  _installed = null;
}

// ------------------------------------------------------------------------------------------------
// Static venue shadow map (rendered once from the sun over the whole venue) blended with the dynamic map.
export class StaticShadow {
  constructor(renderer, sunDir, bounds, size) {
    this.renderer = renderer;
    this.size = size;
    this.sunDir = sunDir.clone();
    const depthTex = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    depthTex.compareFunction = THREE.LessEqualCompare;
    depthTex.minFilter = depthTex.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: true, depthTexture: depthTex, format: THREE.RedFormat, type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false,
    });
    // ortho camera looking along -sunDir covering the bounds (box centre + radius)
    const c = new THREE.Vector3((bounds.min.x + bounds.max.x) / 2, (bounds.min.y + bounds.max.y) / 2, (bounds.min.z + bounds.max.z) / 2);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1);
    const dist = 3000;
    cam.position.copy(c).addScaledVector(this.sunDir, dist);
    cam.up.set(0, 1, 0);
    if (Math.abs(this.sunDir.y) > 0.99) cam.up.set(0, 0, 1);
    cam.lookAt(c);
    cam.updateMatrixWorld(true);
    // fit to the 8 corners of the bounds in light space
    const inv = cam.matrixWorldInverse;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    const p = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).applyMatrix4(inv);
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    cam.left = minX; cam.right = maxX; cam.bottom = minY; cam.top = maxY;
    cam.near = -maxZ - 50; cam.far = -minZ + 50;
    cam.updateProjectionMatrix();
    this.camera = cam;
    this.texelWorld = Math.max(maxX - minX, maxY - minY) / size;
    this.matrix = new THREE.Matrix4()
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    this.uniforms = {
      uStaticShadowMap: { value: depthTex },
      uStaticShadowMatrix: { value: this.matrix },
      uStaticShadowTexel: { value: new THREE.Vector2(1 / size, this.texelWorld) },
      uStaticShadowOn: { value: 1 },
    };
    this.depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  }

  render(scene) {
    const r = this.renderer;
    const prevRT = r.getRenderTarget();
    const prevOverride = scene.overrideMaterial;
    const prevAuto = r.shadowMap.autoUpdate;
    const prevBg = scene.background;
    const hidden = [];
    scene.traverse((o) => {
      if ((o.isMesh || o.isInstancedMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !o.userData.staticShadowCaster) {
        if (!o.castShadow || o.userData.noStaticShadow) { o.visible = false; hidden.push(o); }
      }
    });
    scene.overrideMaterial = this.depthMat;
    scene.background = null;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt);
    r.clear(true, true, true);
    r.render(scene, this.camera);
    r.setRenderTarget(prevRT);
    r.shadowMap.autoUpdate = prevAuto;
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;
    for (const o of hidden) o.visible = true;
  }

  dispose() { this.rt.depthTexture.dispose(); this.rt.dispose(); this.depthMat.dispose(); }
}

// GLSL injected into our lit materials: blends the dynamic shadow (near the focus) with the static venue map.
const STATIC_PARS = /* glsl */`
uniform sampler2DShadow uStaticShadowMap;
uniform mat4 uStaticShadowMatrix;
uniform vec2 uStaticShadowTexel;
uniform float uStaticShadowOn;
float laisStaticShadow( vec3 worldPos, vec3 worldNormal ) {
  if ( uStaticShadowOn < 0.5 ) return 1.0;
  vec4 sc = uStaticShadowMatrix * vec4( worldPos + worldNormal * uStaticShadowTexel.y * 1.5, 1.0 );
  sc.xyz /= sc.w;
  if ( sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0 ) return 1.0;
  float z = sc.z - 0.0004;
  vec2 t = uStaticShadowTexel.xx;
  float s = texture( uStaticShadowMap, vec3( sc.xy + vec2( -0.5, -0.5 ) * t, z ) )
          + texture( uStaticShadowMap, vec3( sc.xy + vec2( 0.5, -0.5 ) * t, z ) )
          + texture( uStaticShadowMap, vec3( sc.xy + vec2( -0.5, 0.5 ) * t, z ) )
          + texture( uStaticShadowMap, vec3( sc.xy + vec2( 0.5, 0.5 ) * t, z ) );
  return s * 0.25;
}
`;

// Patch a MeshStandard/Physical/Lambert material so the first directional light (the sun) uses
//   mix(static, dynamic, wDyn) with wDyn = 1 inside the dynamic frustum (soft fade at its edges).
export function patchSunShadow(material, staticShadow, extra) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, staticShadow.uniforms);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\n' + STATIC_PARS);
    let chunk = THREE.ShaderChunk.lights_fragment_begin;
    const dynLine = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
    if (!chunk.includes(dynLine)) console.warn('[world] lights_fragment_begin changed; static shadow patch skipped');
    const repl = /* glsl */`
		#if UNROLLED_LOOP_INDEX == 0
		{
			vec3 lwPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
			vec3 lwNor = ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz;
			float stSh = laisStaticShadow( lwPos, lwNor );
			vec3 dc = vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w;
			float edge = min( min( dc.x, 1.0 - dc.x ), min( dc.y, 1.0 - dc.y ) );
			float wDyn = smoothstep( 0.0, 0.12, edge );
			float dySh = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
			directLight.color *= ( directLight.visible && receiveShadow ) ? mix( stSh, dySh, wDyn ) : 1.0;
		}
		#else
		${dynLine}
		#endif`;
    chunk = chunk.replace(dynLine, repl);
    // no dynamic shadow maps at all (renderer.shadowMap disabled): static only
    chunk = chunk.replace(
      'getDirectionalLightInfo( directionalLight, directLight );',
      `getDirectionalLightInfo( directionalLight, directLight );
		#if !defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX == 0
		{
			vec3 lwPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
			vec3 lwNor = ( vec4( geometryNormal, 0.0 ) * viewMatrix ).xyz;
			directLight.color *= receiveShadow ? laisStaticShadow( lwPos, lwNor ) : 1.0;
		}
		#endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', chunk);
    if (prev) prev(shader, renderer);
    if (extra) extra(shader, renderer);
  };
  // materials sharing the same patch (same `extra`) must share userData.cacheKey so programs are reused
  material.customProgramCacheKey = () => 'lais-sun|' + (material.userData.cacheKey || (extra ? material.uuid : ''));
  return material;
}
