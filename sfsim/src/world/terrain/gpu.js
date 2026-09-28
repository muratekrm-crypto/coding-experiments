// GPU texture-array helpers for the terrain caches (owner: T).
// Textures are allocated by three.js (so its uniform binding keeps working) but filled with raw WebGL
// uploads that go through renderer.state (three's binding/pixel-store caches stay coherent).
// Mip levels of a layer are produced on the GPU by LINEAR blits from level k-1 to level k.
import * as THREE from 'three';

let _fbRead = null, _fbDraw = null;

export class LayerArray {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {{width:number,height:number,layers:number,format:number,type:number,colorSpace?:string,
   *          mipmaps?:boolean,filter?:number,anisotropy?:number,name?:string}} o
   */
  constructor(renderer, o) {
    this.renderer = renderer;
    this.gl = renderer.getContext();
    this.width = o.width; this.height = o.height; this.layers = o.layers;
    this.mipmaps = !!o.mipmaps;
    this.levels = this.mipmaps ? Math.floor(Math.log2(Math.max(o.width, o.height))) + 1 : 1;
    const t = new THREE.DataArrayTexture(null, o.width, o.height, o.layers);
    t.name = o.name || 'T-array';
    t.format = o.format; t.type = o.type;
    t.colorSpace = o.colorSpace || THREE.NoColorSpace;
    t.generateMipmaps = false;
    t.flipY = false; t.unpackAlignment = 4;
    const f = o.filter ?? THREE.LinearFilter;
    t.magFilter = f === THREE.NearestFilter ? THREE.NearestFilter : THREE.LinearFilter;
    t.minFilter = this.mipmaps ? THREE.LinearMipmapLinearFilter : f;
    t.anisotropy = o.anisotropy || 1;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (this.mipmaps) t.mipmaps = new Array(this.levels).fill(null).map(() => ({}));  // storage levels only
    t.source.dataReady = false;   // allocate storage, upload nothing
    t.needsUpdate = true;
    renderer.initTexture(t);
    this.texture = t;
    this.glTexture = renderer.properties.get(t).__webglTexture;
    const gl = this.gl;
    this.glFormat = { [THREE.RedFormat]: gl.RED, [THREE.RGFormat]: gl.RG, [THREE.RGBAFormat]: gl.RGBA }[o.format];
    this.glType = o.type === THREE.FloatType ? gl.FLOAT : o.type === THREE.HalfFloatType ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    if (!_fbRead) { _fbRead = gl.createFramebuffer(); _fbDraw = gl.createFramebuffer(); }
    this.bytesPerLayer = o.width * o.height * (o.format === THREE.RedFormat ? 1 : o.format === THREE.RGFormat ? 2 : 4) *
      (o.type === THREE.FloatType ? 4 : o.type === THREE.HalfFloatType ? 2 : 1) * (this.mipmaps ? 4 / 3 : 1);
  }

  _prepUnpack() {
    const gl = this.gl, st = this.renderer.state;
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    st.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    st.bindTexture(gl.TEXTURE_2D_ARRAY, this.glTexture);
  }

  /** Upload level 0 of `layer` from a typed array (width*height*channels) or a TexImageSource. */
  upload(layer, src, w = this.width, h = this.height) {
    const gl = this.gl;
    this._prepUnpack();
    if (ArrayBuffer.isView(src)) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, w, h, 1, this.glFormat, this.glType, src);
    else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, w, h, 1, this.glFormat, this.glType, src);
    if (this.mipmaps) this.buildMips(layer);
  }

  /** Downsample level k-1 -> k for one layer with LINEAR blits (sRGB-correct on SRGB8_ALPHA8). */
  buildMips(layer) {
    const gl = this.gl, st = this.renderer.state;
    const prevR = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), prevD = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    st.setScissorTest(false);
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, _fbRead);
    st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, _fbDraw);
    let w = this.width, h = this.height;
    for (let k = 1; k < this.levels; k++) {
      const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1);
      gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.glTexture, k - 1, layer);
      gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.glTexture, k, layer);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w2, h2, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      w = w2; h = h2;
    }
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, null, 0, 0);
    gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, null, 0, 0);
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, prevR);
    st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, prevD);
  }

  dispose() { this.texture.dispose(); }
}

/** Max array layers supported by the context. */
export function maxArrayLayers(renderer) {
  const gl = renderer.getContext();
  return gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) || 256;
}
