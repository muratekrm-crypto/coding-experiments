import * as THREE from '../../vendor/three.min.js';
import { fsMaterial, runPass } from '../render/pass.js';
import { load } from '../core/net.js';

// Pictures of real tree models (tools/bake/trees.py): 16 columns = 8 kinds x 2, 4 rows = seen from
// 5, 28, 52 and 80 degrees above. Two textures: colour with cover, and tilt of the leaves with the
// light that reaches them.
export const KINDS = { broad: 0, fir: 1, cypress: 2, euca: 3, street: 4, oak: 5, palm: 6, pine: 7 };
export const HALF = [.74, .56, .74, .56, .56, .56, .56, .56];   // half the side of a picture, in heights of the tree
export const ELEV = [5, 28, 52, 80].map(a => a * Math.PI / 180);
const H = 1024;
export async function treeAtlas(renderer, base, half, aniso, name = 'tree', W = 4096) {
  const get = async (f, grey) => { const b = await createImageBitmap(await (await load(base + f)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(b); if (grey) { t.format = THREE.RedFormat; t.internalFormat = 'R8'; t.unpackAlignment = 1; } t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const [c, g] = await Promise.all([get(name + '_c.webp'), get(name + '_g.webp', true)]), k = half ? 2 : 1;
  const target = srgb => new THREE.WebGLRenderTarget(W / k, H / k, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, internalFormat: srgb ? 'SRGB8_ALPHA8' : 'RGBA8', depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso });
  const A = target(true), B = target(false), P = `const int K=${k}; vec4 av(sampler2D t,ivec2 o){ vec4 s=vec4(0.); for(int i=0;i<K*K;i++) s+=texelFetch(t,o+ivec2(int(gl_FragCoord.x),${H / k - 1}-int(gl_FragCoord.y))*K+ivec2(i%K,i/K),0); return s/float(K*K); }`, u = { c: { value: c }, g: { value: g } };
  const pass = (t, f) => { const m = fsMaterial('uniform sampler2D c,g; out vec4 o; ' + P + f, u); runPass(renderer, m, t); m.dispose(); };
  pass(A, `void main(){ vec3 q=av(c,ivec2(0)).rgb; q=mix(q/12.92,pow((q+.055)/1.055,vec3(2.4)),step(.04045,q)); o=vec4(q,av(g,ivec2(0)).r); }`);
  pass(B, `void main(){ o=vec4(av(g,ivec2(0,${H})).r,av(g,ivec2(0,${2 * H})).r,av(g,ivec2(0,${3 * H})).r,1.); }`);
  renderer.setRenderTarget(null); for (const t of [c, g]) { t.image.close(); t.dispose(); } return [A.texture, B.texture];
}
