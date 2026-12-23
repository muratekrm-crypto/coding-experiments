import * as THREE from '../../vendor/three.min.js';
import { U } from '../render/uniforms.js';
import { fsMaterial, runPass } from '../render/pass.js';
import { load } from '../core/net.js';

// What the ground is made of, from the map (tools/build_land.py): r paved, g mown grass, b sand,
// a wild scrub and wood. The file is grey, two steps of sixteen in each pixel, r and g above b and a.
export async function loadLand(renderer, base, small, aniso) {
  const bmp = await createImageBitmap(await (await load(base + (small ? 'land_s.webp' : 'land.webp'))).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), n = bmp.width;
  const src = new THREE.Texture(bmp); src.format = THREE.RedFormat; src.internalFormat = 'R8'; src.flipY = false; src.generateMipmaps = false; src.minFilter = src.magFilter = THREE.NearestFilter; src.unpackAlignment = 1; src.needsUpdate = true;
  const t = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedShort4444Type, format: THREE.RGBAFormat, internalFormat: 'RGBA4', depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso });
  const m = fsMaterial(`uniform sampler2D t; out vec4 o; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int a=int(texelFetch(t,p,0).r*255.+.5),b=int(texelFetch(t,p+ivec2(0,${n}),0).r*255.+.5); o=vec4(ivec4(a>>4,a&15,b>>4,b&15))/15.; }`, { t: { value: src } });
  runPass(renderer, m, t); renderer.setRenderTarget(null); m.dispose(); src.dispose(); bmp.close(); U.tLand.value = t.texture; U.uLand.value = 1; return t;
}
