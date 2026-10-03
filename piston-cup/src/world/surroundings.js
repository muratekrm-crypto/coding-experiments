// Terrain (infield + outside ground following the track's berm), parking lots, roads/freeway, palms, light
// towers, power lines, blimp.
import * as THREE from 'three';
import { GRASS_GLSL, TERRAIN_GLSL } from './shaderlib.js';

export function buildSurroundings(ctx) {
  buildTerrain(ctx);
}

// ------------------------------------------------------------------------------------------- terrain
export function buildTerrain(ctx) {
  const { track, mats, scene } = ctx;
  const T = mats.T;
  const L = track.length;
  const nIn = ctx.surface.nInnerEnd;
  const P = {};

  // infield: fan from the centre to the inner edge of the track ribbon (shared boundary positions)
  const S = Math.round(L / track.ds);
  {
    const pos = [], idx = [];
    pos.push(0, 0, 0);
    for (let i = 0; i <= S; i++) { track.worldFromTrack((i / S) * L, nIn, P); pos.push(P.x, P.y, P.z); }
    for (let i = 0; i < S; i++) idx.push(0, i + 2, i + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    fixUp(g);
    const m = new THREE.Mesh(g, infieldMaterial(ctx));
    m.name = 'infield-ground'; m.receiveShadow = true;
    scene.add(m);
  }
  // outside: (s, n) grid from the wall outwards, height from the track's berm model then flat
  {
    const ns = [-0.6, -1.5, -3, -5, -7.5, -10.5, -14, -18, -24, -32, -45, -65, -95, -140, -200, -290, -420, -600, -850, -1200, -1650];
    const step = 2; // every 2nd track sample (4 m)
    const SS = Math.floor(S / step);
    const pos = [], idx = [];
    for (let i = 0; i <= SS; i++) {
      const s = (i / SS) * L;
      for (let j = 0; j < ns.length; j++) {
        const n = track.outerN + ns[j];
        track.worldFromTrack(s, n, P);
        pos.push(P.x, Math.max(0, P.y) - (j === 0 ? 0.02 : 0), P.z);
      }
    }
    const W = ns.length;
    for (let i = 0; i < SS; i++) for (let j = 0; j < W - 1; j++) {
      const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    fixUp(g);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, outsideMaterial(ctx));
    m.name = 'outside-ground'; m.receiveShadow = true;
    scene.add(m);
    ctx.outerGroundN = track.outerN + ns[ns.length - 1];
  }
}

// make all triangles face up; set flat normals
function fixUp(g) {
  const p = g.attributes.position.array, ix = g.index.array;
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
    const ux = p[b] - p[a], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vz = p[c + 2] - p[a + 2];
    const ny = uz * vx - ux * vz;
    if (ny < 0) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
  }
  if (!g.attributes.normal) {
    const n = new Float32Array(p.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  }
  g.computeBoundingSphere();
}

function groundMaterial(ctx, name, body) {
  const T = ctx.mats.T;
  const mat = new THREE.MeshStandardMaterial({ name, roughness: 0.95, metalness: 0, normalMap: T.grass.normal, normalScale: new THREE.Vector2(0.8, 0.8) });
  const uniforms = { uGrass: { value: T.grass.map }, uDirt: { value: T.dirt.map }, uNoise: { value: T.noise }, uDirtN: { value: T.dirt.normal } };
  const extra = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
      // world-space uv for the normal map
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_NORMALMAP\nvNormalMapUv = ( modelMatrix * vec4( position, 1.0 ) ).xz / 2.5;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform sampler2D uGrass, uDirt, uNoise, uDirtN;\n' + GRASS_GLSL + TERRAIN_GLSL)
      .replace('#include <map_fragment>', body)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;');
  };
  return ctx.mats.lit(mat, extra, name);
}

function infieldMaterial(ctx) {
  return groundMaterial(ctx, 'infield-ground', /* glsl */`
    vec3 gc; float gRough;
    grassSample( vWPos, gc, gRough );
    diffuseColor.rgb *= gc;
  `);
}

function outsideMaterial(ctx) {
  return groundMaterial(ctx, 'outside-ground', /* glsl */`
    vec3 gc; float gRough; float wd;
    terrainSample( vWPos, gc, gRough, wd );
    // near the stadium: irrigated lawn
    float r = length( vWPos.xz * vec2( 0.75, 1.0 ) );
    vec3 lawn; float lr;
    grassSample( vWPos, lawn, lr );
    float wl = 1.0 - smoothstep( 820.0, 900.0, r );
    gc = mix( gc, lawn * 0.95, wl * 0.0 );
    diffuseColor.rgb *= gc;
  `);
}
