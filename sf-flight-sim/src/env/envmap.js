// scene.environment: a small PMREM of the current sky (+ ground/sea below the horizon) so every
// MeshStandardMaterial gets image-based ambient light and sky reflections (aircraft metal & glass,
// airport glazing…). Rendered as a 256x128 equirect from the shared sky LUT, then prefiltered with
// PMREMGenerator into a reused cube-UV target. Only regenerated when the sky changes noticeably.
import * as THREE from 'three';
import { SKY_LOOKUP_GLSL } from './sky.js';

const FRAG = /* glsl */ `
${SKY_LOOKUP_GLSL}
uniform vec3 sunDir;
uniform vec3 sunGlow;
uniform vec3 overcast;
uniform float overcastAmt;
uniform vec3 groundColor;
uniform vec3 cityGlow;
varying vec2 vUv;
void main() {
	// three.js equirect convention: u = atan(z, x) / 2PI + 0.5, v = asin(y) / PI + 0.5
	float phi = ( vUv.x - 0.5 ) * 6.2831853;
	float theta = ( vUv.y - 0.5 ) * 3.1415927;
	vec3 d = vec3( cos( theta ) * cos( phi ), sin( theta ), cos( theta ) * sin( phi ) );
	vec3 col = skyLookup( d );
	col = mix( col, overcast * ( 0.75 + 0.35 * clamp( d.y, 0.0, 1.0 ) ), overcastAmt );
	float c = max( dot( d, sunDir ), 0.0 );
	col += sunGlow * ( pow( c, 64.0 ) * 2.0 + pow( c, 8.0 ) * 0.3 ) * ( 1.0 - overcastAmt );
	// below the horizon: haze band fading into the ground / sea, city glow at night
	float below = smoothstep( 0.0, -0.18, d.y );
	col = mix( col, groundColor, below );
	col += cityGlow * exp( -abs( d.y ) * 7.0 );
	gl_FragColor = vec4( col, 1.0 );
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}
`;

export function createEnvMap(renderer, lutTexture) {
  const rt = new THREE.WebGLRenderTarget(256, 128, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  rt.texture.name = 'env:skyEquirect';
  const uniforms = {
    skyLut: { value: lutTexture },
    skySunH: { value: new THREE.Vector2(1, 0) },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunGlow: { value: new THREE.Color(0, 0, 0) },
    overcast: { value: new THREE.Color(0.5, 0.5, 0.5) },
    overcastAmt: { value: 0 },
    groundColor: { value: new THREE.Color(0.05, 0.05, 0.05) },
    cityGlow: { value: new THREE.Color(0, 0, 0) },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'env:envmapSky',
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const qScene = new THREE.Scene();
  qScene.add(quad);
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let cubeRT = null;
  let lastKey = null;
  let cooldown = 0;

  return {
    uniforms,
    get texture() {
      return cubeRT?.texture ?? null;
    },
    /**
     * Regenerate when `key` (numbers describing the sky state) changed more than `tol`, at most 4x/s.
     * @returns {boolean} whether it regenerated
     */
    update(dt, key, tol, force = false) {
      cooldown -= dt;
      let changed = !lastKey;
      if (lastKey) for (let i = 0; i < key.length; i++) if (Math.abs(key[i] - lastKey[i]) > tol[i]) changed = true;
      if (!force && (!changed || cooldown > 0)) return false;
      cooldown = 0.25;
      lastKey = key.slice();
      const prevTarget = renderer.getRenderTarget();
      const prevAutoClear = renderer.autoClear;
      renderer.autoClear = true;
      renderer.setRenderTarget(rt);
      renderer.render(qScene, qCam);
      renderer.setRenderTarget(prevTarget);
      renderer.autoClear = prevAutoClear;
      cubeRT = pmrem.fromEquirectangular(rt.texture, cubeRT);
      return true;
    },
    dispose() {
      rt.dispose();
      cubeRT?.dispose();
      pmrem.dispose();
      quad.geometry.dispose();
      mat.dispose();
    },
  };
}
